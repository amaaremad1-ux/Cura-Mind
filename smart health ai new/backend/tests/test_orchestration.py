"""Backend OMNI execution, integration, isolation, and provenance tests."""

import json
from uuid import uuid4

import pytest

from app.db.session import SessionLocal
from app.models import AuditLog, OmniExecution, RegistryEntry, User, WorkflowTask
from app.orchestration_service import OrchestrationError, run_execution
from app.registry_service import seed_many


def _register(client, role="researcher"):
    suffix = uuid4().hex[:12]
    email = f"omni-{suffix}@example.test"
    password = "correct-horse-battery-staple"
    response = client.post(
        "/api/v1/auth/register",
        json={
            "username": f"omni-{suffix}",
            "email": email,
            "password": password,
            "role": role,
        },
    )
    assert response.status_code == 200, response.text
    with SessionLocal() as db:
        user = db.query(User).filter(User.email == email).one()
        if role == "clinician":
            user.role = "clinician"
            db.commit()
        user_id = str(user.id)
    login = client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": password},
    )
    assert login.status_code == 200, login.text
    return {"Authorization": f"Bearer {login.json()['access_token']}"}, user_id


def _write_state(client, headers, data):
    response = client.put(
        "/api/v1/app-state",
        headers={**headers, "If-Match": '"0"'},
        json={"schema_version": 1, "data": data},
    )
    assert response.status_code == 201, response.text
    return response.json()


def _queue(client, headers, workflow_key, parameters, key=None):
    response = client.post(
        "/api/v1/orchestration/executions",
        headers=headers,
        json={
            "workflow_key": workflow_key,
            "parameters": parameters,
            "idempotency_key": key or uuid4().hex,
        },
    )
    assert response.status_code == 202, response.text
    return response.json()


def _run(client, headers, execution):
    response = client.post(
        f"/api/v1/orchestration/executions/{execution['execution_id']}/run",
        headers=headers,
    )
    assert response.status_code == 200, response.text
    return response.json()


def _workspace(client, headers):
    response = client.get("/api/v1/app-state", headers=headers)
    assert response.status_code == 200, response.text
    return response.json()["data"]["researchWorkspace"]


def test_patient_records_to_report(client):
    headers, _ = _register(client)
    _write_state(
        client,
        headers,
        {
            "profiles": [{"id": "profile-a"}],
            "medicalRecords": [
                {
                    "id": "doc-1",
                    "subjectId": "profile-a",
                    "imported": True,
                    "validationStatus": "human-review-complete",
                }
            ],
            "profileRecords": {
                "profile-a": {
                    "labs": [
                        {
                            "id": "lab-approved",
                            "name": "Sensitive test value",
                            "value": 999,
                            "validationStatus": "human-approved",
                            "date": "2025-02-01",
                            "extractionMethod": "rule-based-explicit-label",
                            "provenance": {
                                "sourceDocumentId": "doc-1",
                                "page": 2,
                                "line": 7,
                                "sourceText": "Sensitive test value: 999",
                            },
                        },
                        {"id": "lab-pending", "validationStatus": "pending-human-review"},
                    ],
                    "diagnoses": [],
                    "vitals": [],
                    "biomarkers": [],
                    "meds": [],
                    "genes": [],
                    "notes": [],
                }
            },
        },
    )

    queued = _queue(client, headers, "patient_timeline_report", {"profile_id": "profile-a"})
    assert [step["tool_id"] for step in queued["plan"]] == [
        "patient.timeline",
        "evidence.capture",
        "report.compose",
    ]
    result = _run(client, headers, queued)
    assert result["status"] == "completed"
    assert [step["status"] for step in result["trace"]] == ["completed"] * 3
    assert result["trace"][0]["output"] == {"record_count": 1, "missing_date_count": 0}

    workspace = _workspace(client, headers)
    report = workspace["reports"][-1]
    assert report["reportEnvelope"]["outputStatus"] == "needs_human_review"
    assert report["reportEnvelope"]["humanReview"]["status"] == "required_before_use"
    assert report["evidenceSourceIds"] == [workspace["evidenceSources"][-1]["sourceId"]]
    assert workspace["evidenceClaims"][-1]["verificationStatus"] == "pending_review"
    assert workspace["evidenceClaims"][-1]["evidenceGrade"] == "unassessed"
    assert workspace["evidenceSources"][-1]["provenance"]["sourceDocumentReferenceVerified"] is True
    assert workspace["evidenceSources"][-1]["provenance"]["sourceProvenance"] == {
        "sourceDocumentId": "doc-1",
        "page": 2,
        "line": 7,
    }
    trace_text = json.dumps(result)
    assert "lab-approved" not in trace_text
    assert "lab-pending" not in trace_text
    assert "Sensitive test value" not in trace_text
    assert "Sensitive test value: 999" not in json.dumps(workspace["evidenceSources"][-1])


def test_research_evidence_report(client, monkeypatch):
    headers, _ = _register(client)
    _write_state(
        client,
        headers,
        {
            "researchWorkspace": {
                "graphNodes": [{"id": "study-existing", "type": "study"}],
                "graphEdges": [],
                "cohortAnalyses": [
                    {
                        "id": "cohort-existing",
                        "status": "completed",
                        "matchingCount": 17,
                        "criteria": {"age": {"operator": "gte", "value": 18}},
                        "datasetProvenance": {"dataset": "local-test-cohort"},
                    }
                ],
            }
        },
    )

    def fake_search(query, *, limit=6):
        assert query == "diabetes readmission"
        return [
            {
                "id": "PMC123",
                "title": "Bibliographic record from controlled test response",
                "authors": "Example Author",
                "journal": "Example Journal",
                "year": "2025",
                "pmid": "123",
                "doi": None,
                "url": "https://pubmed.ncbi.nlm.nih.gov/123/",
                "source": "Europe PMC (PubMed/MEDLINE index)",
            }
        ]

    monkeypatch.setattr("app.orchestration_service.fetch_europe_pmc", fake_search)
    queued = _queue(
        client,
        headers,
        "research_evidence_report",
        {"question": "diabetes readmission", "cohort_analysis_id": "cohort-existing"},
    )
    result = _run(client, headers, queued)
    assert result["status"] == "completed"
    workspace = _workspace(client, headers)
    report = workspace["reports"][-1]["reportEnvelope"]
    assert "saved cohort feasibility analysis" in " ".join(
        finding["text"] for finding in report["findings"]
    ).lower()
    assert report["evidenceReferences"]
    assert any(node["type"] == "citation" for node in workspace["graphNodes"])
    assert workspace["graphEdges"] == []
    assert all(claim["evidenceGrade"] == "unassessed" for claim in workspace["evidenceClaims"])
    assert not any("disease" in str(edge).lower() for edge in workspace["graphEdges"])


def test_unavailable_literature_service_fails_honestly(client, monkeypatch):
    headers, _ = _register(client)
    _write_state(client, headers, {"researchWorkspace": {"reports": []}})

    def unavailable(*_args, **_kwargs):
        raise OrchestrationError(
            "literature_service_unavailable",
            "Europe PMC could not be reached or returned invalid data; no literature results were recorded.",
        )

    monkeypatch.setattr("app.orchestration_service.fetch_europe_pmc", unavailable)
    queued = _queue(
        client,
        headers,
        "research_evidence_report",
        {"question": "diabetes research"},
    )
    result = _run(client, headers, queued)
    assert result["status"] == "failed"
    assert result["trace"][0]["error_code"] == "literature_service_unavailable"
    assert _workspace(client, headers).get("reports", []) == []


def test_failure_after_successful_steps_is_partially_completed(client, monkeypatch):
    headers, _ = _register(client)
    _write_state(
        client,
        headers,
        {
            "profiles": [{"id": "profile-partial"}],
            "profileRecords": {
                "profile-partial": {
                    "labs": [{"id": "lab-partial", "validationStatus": "human-approved"}],
                }
            },
            "researchWorkspace": {},
        },
    )
    from app import orchestration_service

    original_execute = orchestration_service._execute_tool

    def fail_report(tool_id, context):
        if tool_id == "report.compose":
            raise OrchestrationError("report_write_failed", "The report could not be persisted.")
        return original_execute(tool_id, context)

    monkeypatch.setattr(orchestration_service, "_execute_tool", fail_report)
    queued = _queue(
        client,
        headers,
        "patient_timeline_report",
        {"profile_id": "profile-partial"},
    )
    result = _run(client, headers, queued)
    assert result["status"] == "partially_completed"
    assert [step["status"] for step in result["trace"]] == ["completed", "completed", "failed"]
    assert _workspace(client, headers).get("reports", []) == []
    assert _workspace(client, headers)["evidenceSources"]


def _register_model():
    with SessionLocal() as db:
        seed_many(
            db,
            [
                {
                    "artifact_id": "omni-test-model",
                    "name": "OMNI governance test model",
                    "version": "1.0",
                    "status": "research_benchmark",
                    "clinical_use": "prohibited",
                    "intended_use": "Research evaluation only",
                    "governance": {"approval_status": "research-only"},
                    "limitations": ["Test-only registry entry."],
                }
            ],
        )


def _evaluation_parameters(version="1.0"):
    return {
        "artifact_id": "omni-test-model",
        "version": version,
        "dataset_name": "controlled evaluation fixture",
        "dataset_version": "v1",
        "label_definition": "binary test label",
        "y_true": [1, 0, 1, 0],
        "y_predicted": [1, 1, 0, 0],
    }


def test_model_evaluation_and_governance(client):
    _register_model()
    headers, _ = _register(client)
    _write_state(client, headers, {"researchWorkspace": {}})
    queued = _queue(client, headers, "model_evaluation_review", _evaluation_parameters())
    result = _run(client, headers, queued)
    assert result["status"] == "completed"
    evaluation_step = next(step for step in result["trace"] if step["tool_id"] == "model.evaluate")
    assert evaluation_step["output"]["metrics"]["confusion_matrix"] == {
        "true_positive": 1,
        "true_negative": 1,
        "false_positive": 1,
        "false_negative": 1,
    }
    assert evaluation_step["output"]["metrics"]["auroc"]["status"] == "not_computed"
    assert any(step["tool_id"] == "registry.authorize" for step in result["trace"])
    assert result["workflow_id"]

    workspace = _workspace(client, headers)
    evaluation = workspace["modelEvaluations"][-1]
    assert evaluation["validationStatus"] == "not_independently_validated"
    assert evaluation["limitations"]
    report = workspace["reports"][-1]["reportEnvelope"]
    assert report["modelId"] == "omni-test-model"
    assert report["modelVersion"] == "1.0"
    assert report["outputStatus"] == "needs_human_review"
    with SessionLocal() as db:
        assert db.query(WorkflowTask).filter(WorkflowTask.workflow_id == result["workflow_id"]).count() == 1
        assert db.query(AuditLog).filter(
            AuditLog.resource_type == "omni_execution",
            AuditLog.resource_id == result["execution_id"],
            AuditLog.action == "omni.step_authorized",
        ).count() >= len(result["trace"])


def test_stale_model_version_is_blocked(client):
    _register_model()
    headers, _ = _register(client)
    _write_state(client, headers, {"researchWorkspace": {}})
    queued = _queue(client, headers, "model_evaluation_review", _evaluation_parameters("0.9"))
    result = _run(client, headers, queued)
    assert result["status"] == "blocked"
    assert result["trace"][0]["status"] == "blocked"
    assert result["trace"][0]["authorization"]["allowed"] is False
    assert _workspace(client, headers).get("modelEvaluations", []) == []


def test_workflow_task_to_report_and_review_task(client):
    headers, user_id = _register(client)
    _write_state(
        client,
        headers,
        {
            "researchWorkspace": {
                "evidenceSources": [
                    {
                        "id": "source-task",
                        "sourceId": "source-task",
                        "sourceType": "research",
                        "title": "Task-linked source",
                        "origin": "Test fixture",
                    }
                ],
                "evidenceClaims": [],
                "reports": [],
            }
        },
    )
    created = client.post(
        "/api/v1/workflows",
        headers=headers,
        json={"template_id": "research-evidence-review", "title": "OMNI task integration"},
    )
    assert created.status_code == 201, created.text
    workflow = created.json()
    task_response = client.post(
        f"/api/v1/workflows/{workflow['id']}/tasks",
        headers=headers,
        json={
            "expected_revision": workflow["revision"],
            "title": "Run server report",
            "task_type": "research",
            "related_refs": [{"kind": "evidence_source", "id": "source-task"}],
        },
    )
    assert task_response.status_code == 201, task_response.text
    task = task_response.json()

    queued = _queue(
        client,
        headers,
        "workflow_task_report",
        {"workflow_id": workflow["id"], "task_id": task["id"]},
    )
    result = _run(client, headers, queued)
    assert result["status"] == "completed"
    workspace = _workspace(client, headers)
    report = workspace["reports"][-1]
    assert "source-task" in report["evidenceSourceIds"]
    assert report["reportEnvelope"]["evidenceReferences"]

    read_back = client.get(f"/api/v1/workflows/{workflow['id']}", headers=headers)
    assert read_back.status_code == 200
    review_task = next(
        item
        for item in read_back.json()["tasks"]
        if item["title"] == "Review OMNI execution report"
    )
    assert review_task["related_refs"] == [{"kind": "report", "id": report["reportId"]}]
    with SessionLocal() as db:
        assert db.query(AuditLog).filter(
            AuditLog.actor_id == user_id,
            AuditLog.action == "workflow.omni_review_task_created",
        ).count() == 1


def test_queue_idempotency_cancellation_validation_and_owner_isolation(client):
    owner, _ = _register(client)
    other, _ = _register(client)
    _write_state(client, owner, {"profiles": [{"id": "profile-owned"}], "profileRecords": {"profile-owned": {}}})
    parameters = {"profile_id": "profile-owned"}
    key = f"request-{uuid4().hex}"
    first = _queue(client, owner, "patient_timeline_report", parameters, key)
    assert "parameters" not in first

    repeated = client.post(
        "/api/v1/orchestration/executions",
        headers=owner,
        json={"workflow_key": "patient_timeline_report", "parameters": parameters, "idempotency_key": key},
    )
    assert repeated.status_code == 200
    assert repeated.json()["created"] is False
    assert repeated.json()["execution_id"] == first["execution_id"]

    conflicting = client.post(
        "/api/v1/orchestration/executions",
        headers=owner,
        json={
            "workflow_key": "patient_timeline_report",
            "parameters": {"profile_id": "other"},
            "idempotency_key": key,
        },
    )
    assert conflicting.status_code == 409

    invalid = client.post(
        "/api/v1/orchestration/executions",
        headers=owner,
        json={
            "workflow_key": "patient_timeline_report",
            "parameters": {"profile_id": "profile-owned", "sql": "ignored"},
            "idempotency_key": uuid4().hex,
        },
    )
    assert invalid.status_code == 422
    private = client.get(
        f"/api/v1/orchestration/executions/{first['execution_id']}",
        headers=other,
    )
    assert private.status_code == 404

    cancelled = client.post(
        f"/api/v1/orchestration/executions/{first['execution_id']}/cancel",
        headers=owner,
    )
    assert cancelled.status_code == 200
    assert cancelled.json()["status"] == "cancelled"
    assert _run(client, owner, first)["status"] == "cancelled"


def test_cross_profile_isolation_and_identifier_query_rejection(client, monkeypatch):
    headers, _ = _register(client)
    _write_state(
        client,
        headers,
        {
            "profiles": [{"id": "profile-one"}],
            "profileRecords": {"profile-one": {"labs": []}},
        },
    )
    unknown_profile = client.post(
        "/api/v1/orchestration/executions",
        headers=headers,
        json={
            "workflow_key": "patient_timeline_report",
            "parameters": {"profile_id": "profile-two"},
            "idempotency_key": uuid4().hex,
        },
    )
    assert unknown_profile.status_code == 202
    result = _run(client, headers, unknown_profile.json())
    assert result["status"] == "failed"
    assert result["trace"][0]["error_code"] == "profile_not_found"

    called = []
    monkeypatch.setattr("app.orchestration_service.fetch_europe_pmc", lambda *args, **kwargs: called.append(args))
    unsafe = client.post(
        "/api/v1/orchestration/executions",
        headers=headers,
        json={
            "workflow_key": "research_evidence_report",
            "parameters": {"question": "contact person@example.test about diabetes"},
            "idempotency_key": uuid4().hex,
        },
    )
    assert unsafe.status_code == 422
    assert called == []


def test_running_execution_honors_cancellation_between_steps(client, monkeypatch):
    headers, _ = _register(client)
    _write_state(
        client,
        headers,
        {
            "profiles": [{"id": "profile-cancel"}],
            "profileRecords": {"profile-cancel": {"labs": []}},
            "researchWorkspace": {},
        },
    )
    from app import orchestration_service

    original_execute = orchestration_service._execute_tool

    def request_cancel_after_first_step(tool_id, context):
        output = original_execute(tool_id, context)
        if tool_id == "patient.timeline":
            execution = context["execution"]
            execution.cancel_requested = True
            context["db"].add(execution)
            context["db"].commit()
        return output

    monkeypatch.setattr(orchestration_service, "_execute_tool", request_cancel_after_first_step)
    queued = _queue(
        client,
        headers,
        "patient_timeline_report",
        {"profile_id": "profile-cancel"},
    )
    result = _run(client, headers, queued)
    assert result["status"] == "partially_completed"
    assert len(result["trace"]) == 1
    assert result["trace"][0]["tool_id"] == "patient.timeline"
    assert _workspace(client, headers).get("reports", []) == []


def test_unauthorized_role_and_cross_owner_workflow_execution_are_blocked(client):
    owner_headers, _ = _register(client)
    other_headers, _ = _register(client)
    patient_headers, _ = _register(client, role="patient")

    forbidden_catalog = client.get("/api/v1/orchestration/tools", headers=patient_headers)
    assert forbidden_catalog.status_code == 403

    created = client.post(
        "/api/v1/workflows",
        headers=owner_headers,
        json={"template_id": "research-evidence-review", "title": "Private workflow"},
    )
    assert created.status_code == 201, created.text
    workflow = created.json()
    task = workflow["tasks"][0]
    queued = _queue(
        client,
        other_headers,
        "workflow_task_report",
        {"workflow_id": workflow["id"], "task_id": task["id"]},
    )
    result = _run(client, other_headers, queued)
    assert result["status"] == "failed"
    assert result["trace"][0]["error_code"] == "workflow_not_found"
    assert "Private workflow" not in json.dumps(result)


def test_europe_pmc_timeout_is_bounded_and_reported(client, monkeypatch):
    from app.orchestration_service import fetch_europe_pmc

    observed = {}

    def timeout(_request, *, timeout):
        observed["timeout"] = timeout
        raise TimeoutError("test timeout")

    monkeypatch.setattr("app.orchestration_service.urllib.request.urlopen", timeout)
    with pytest.raises(OrchestrationError) as error:
        fetch_europe_pmc("public biomedical topic")
    assert observed["timeout"] == 5
    assert error.value.code == "literature_service_unavailable"


def test_task_reference_tampering_blocks_report(client):
    headers, _ = _register(client)
    _write_state(
        client,
        headers,
        {
            "researchWorkspace": {
                "evidenceSources": [{"id": "tamper-source", "sourceId": "tamper-source", "title": "Source"}],
                "evidenceClaims": [],
                "reports": [],
            }
        },
    )
    created = client.post(
        "/api/v1/workflows",
        headers=headers,
        json={"template_id": "research-evidence-review", "title": "Tamper reference check"},
    )
    workflow = created.json()
    task_response = client.post(
        f"/api/v1/workflows/{workflow['id']}/tasks",
        headers=headers,
        json={
            "expected_revision": workflow["revision"],
            "title": "Reference must remain",
            "task_type": "research",
            "related_refs": [{"kind": "evidence_source", "id": "tamper-source"}],
        },
    )
    task = task_response.json()
    state = client.get("/api/v1/app-state", headers=headers).json()
    altered_data = dict(state["data"])
    altered_workspace = dict(altered_data["researchWorkspace"])
    altered_workspace["evidenceSources"] = []
    altered_data["researchWorkspace"] = altered_workspace
    replaced = client.put(
        "/api/v1/app-state",
        headers={**headers, "If-Match": f'"{state["revision"]}"'},
        json={"schema_version": 1, "data": altered_data},
    )
    assert replaced.status_code == 200, replaced.text

    queued = _queue(
        client,
        headers,
        "workflow_task_report",
        {"workflow_id": workflow["id"], "task_id": task["id"]},
    )
    result = _run(client, headers, queued)
    assert result["status"] == "failed"
    assert result["trace"][0]["error_code"] == "provenance_reference_missing"


def test_integration_registry_and_tool_catalog_are_complete_and_explicit(client):
    headers, _ = _register(client)
    integrations = client.get("/api/v1/orchestration/integrations", headers=headers)
    assert integrations.status_code == 200
    systems = integrations.json()["systems"]
    assert len(systems) == 8
    assert {item["system_id"] for item in systems} == {
        "unified-medical-intelligence",
        "evidence-claim-verification",
        "medical-research-intelligence",
        "multimodal-medical-intelligence",
        "longitudinal-patient-intelligence",
        "model-governance-reliability",
        "clinical-workflow-intelligence",
        "cura-mind-orchestration",
    }
    assert all(
        {"backend_services", "frontend_entries", "registered_tools", "input_output_schemas", "authorization", "persistence", "provenance", "tests", "limitations"}
        <= set(item)
        for item in systems
    )
    multimodal = next(item for item in systems if item["system_id"] == "multimodal-medical-intelligence")
    assert multimodal["status"] == "local_only"
    assert any("OCR" in note for note in multimodal["limitations"])
    research = next(item for item in systems if item["system_id"] == "medical-research-intelligence")
    assert any("not fully validated" in note for note in research["limitations"])

    tools = client.get("/api/v1/orchestration/tools", headers=headers)
    assert tools.status_code == 200
    assert len(tools.json()["plans"]) == 4
    assert {
        plan["workflow_key"] for plan in tools.json()["plans"]
    } == {
        "patient_timeline_report",
        "research_evidence_report",
        "model_evaluation_review",
        "workflow_task_report",
    }
    assert "partially_completed" in tools.json()["execution_states"]


def test_stale_concurrent_runner_cannot_claim_an_execution_twice(client, monkeypatch):
    headers, user_id = _register(client)
    queued = _queue(client, headers, "research_evidence_report", {"question": "test query"})

    with SessionLocal() as db:
        user = db.query(User).filter(User.id == user_id).one()
        execution = (
            db.query(OmniExecution)
            .filter(OmniExecution.id == queued["execution_id"])
            .one()
        )

        # Simulate another request winning the conditional UPDATE after this
        # request loaded the still-queued ORM object.
        class LostClaim:
            rowcount = 0

        monkeypatch.setattr(db, "execute", lambda _statement: LostClaim())
        monkeypatch.setattr(db, "rollback", lambda: None)

        def refresh_as_running(instance):
            instance.status = "running"

        monkeypatch.setattr(db, "refresh", refresh_as_running)

        with pytest.raises(OrchestrationError) as error:
            run_execution(db, user, execution)

        assert error.value.code == "execution_already_running"
        assert execution.status == "running"
