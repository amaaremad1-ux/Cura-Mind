"""Workflow lifecycle, ownership, provenance, and OMNI trace tests."""

from uuid import uuid4

from app.db.session import SessionLocal
from app.models import AuditLog, User, UserRole


def _register(client, role="researcher"):
    suffix = uuid4().hex[:12]
    email = f"workflow-{suffix}@example.test"
    password = "correct-horse-battery-staple"
    response = client.post(
        "/api/v1/auth/register",
        json={
            "username": f"workflow-{suffix}",
            "email": email,
            "password": password,
            "role": role if role in {"patient", "researcher"} else "researcher",
        },
    )
    assert response.status_code == 200, response.text
    with SessionLocal() as db:
        user = db.query(User).filter(User.email == email).one()
        user_id = str(user.id)
        if role == "clinician":
            user.role = UserRole.clinician
            db.commit()
    login = client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": password},
    )
    assert login.status_code == 200, login.text
    return {"Authorization": f"Bearer {login.json()['access_token']}"}, user_id


def _create_research_workflow(client, headers, **overrides):
    payload = {
        "template_id": "research-evidence-review",
        "title": f"Review {uuid4().hex[:8]}",
        "priority": "normal",
        **overrides,
    }
    response = client.post("/api/v1/workflows", headers=headers, json=payload)
    assert response.status_code == 201, response.text
    return response.json()


def _write_workspace(client, headers, report_id="report-1"):
    response = client.put(
        "/api/v1/app-state",
        headers={**headers, "If-Match": '"0"'},
        json={
            "schema_version": 1,
            "data": {
                "researchWorkspace": {
                    "evidenceSources": [
                        {"id": "source-1", "sourceId": "source-1", "title": "Source"}
                    ],
                    "evidenceClaims": [
                        {"id": "claim-1", "claimId": "claim-1", "claimText": "Claim"}
                    ],
                    "reports": [{"id": report_id, "reportId": report_id, "title": "Report"}],
                }
            },
        },
    )
    assert response.status_code == 201, response.text


def test_workflow_template_authorization_lifecycle_and_revision_conflicts(client):
    researcher, _ = _register(client)
    context = client.get("/api/v1/workflows/context", headers=researcher)
    assert context.status_code == 200, context.text
    templates = {item["id"]: item for item in context.json()["templates"]}
    assert templates["research-evidence-review"]["allowed"] is True
    assert templates["clinical-review-request"]["allowed"] is False

    forbidden_template = client.post(
        "/api/v1/workflows",
        headers=researcher,
        json={"template_id": "clinical-review-request"},
    )
    assert forbidden_template.status_code == 403

    workflow = _create_research_workflow(client, researcher)
    first, second = workflow["tasks"]
    started = client.patch(
        f"/api/v1/workflows/{workflow['id']}/tasks/{first['id']}",
        headers=researcher,
        json={"expected_revision": first["revision"], "status": "in_progress"},
    )
    assert started.status_code == 200, started.text
    first_revision = next(task["revision"] for task in started.json()["tasks"] if task["id"] == first["id"])
    stale = client.patch(
        f"/api/v1/workflows/{workflow['id']}/tasks/{first['id']}",
        headers=researcher,
        json={"expected_revision": first["revision"], "status": "submitted"},
    )
    assert stale.status_code == 409, stale.text

    submitted_first = client.patch(
        f"/api/v1/workflows/{workflow['id']}/tasks/{first['id']}",
        headers=researcher,
        json={"expected_revision": first_revision, "status": "submitted"},
    )
    assert submitted_first.status_code == 200, submitted_first.text
    second_started = client.patch(
        f"/api/v1/workflows/{workflow['id']}/tasks/{second['id']}",
        headers=researcher,
        json={"expected_revision": second["revision"], "status": "in_progress"},
    )
    second_revision = next(task["revision"] for task in second_started.json()["tasks"] if task["id"] == second["id"])
    second_submitted = client.patch(
        f"/api/v1/workflows/{workflow['id']}/tasks/{second['id']}",
        headers=researcher,
        json={"expected_revision": second_revision, "status": "submitted"},
    )
    assert second_submitted.json()["status"] == "in_review"

    first_now = next(task for task in second_submitted.json()["tasks"] if task["id"] == first["id"])
    reviewed = client.patch(
        f"/api/v1/workflows/{workflow['id']}/tasks/{first['id']}",
        headers=researcher,
        json={"expected_revision": first_now["revision"], "status": "approved"},
    )
    second_now = next(task for task in reviewed.json()["tasks"] if task["id"] == second["id"])
    completed = client.patch(
        f"/api/v1/workflows/{workflow['id']}/tasks/{second['id']}",
        headers=researcher,
        json={"expected_revision": second_now["revision"], "status": "approved"},
    )
    assert completed.status_code == 200, completed.text
    assert completed.json()["status"] == "completed"
    history = client.get(f"/api/v1/workflows/{workflow['id']}/history", headers=researcher)
    assert history.status_code == 200
    assert any(event["action"] == "workflow.task_updated" for event in history.json()["history"])


def test_clinical_review_approval_requires_clinician_and_assignment(client):
    clinician, _ = _register(client, role="clinician")
    patient, _ = _register(client, role="patient")
    created = client.post(
        "/api/v1/workflows",
        headers=clinician,
        json={"template_id": "clinical-review-request"},
    )
    assert created.status_code == 201, created.text
    workflow = created.json()
    task = workflow["tasks"][0]

    forbidden = client.patch(
        f"/api/v1/workflows/{workflow['id']}/tasks/{task['id']}",
        headers=patient,
        json={"expected_revision": task["revision"], "status": "in_progress"},
    )
    assert forbidden.status_code == 403

    started = client.patch(
        f"/api/v1/workflows/{workflow['id']}/tasks/{task['id']}",
        headers=clinician,
        json={"expected_revision": task["revision"], "status": "in_progress"},
    )
    task_revision = started.json()["tasks"][0]["revision"]
    submitted = client.patch(
        f"/api/v1/workflows/{workflow['id']}/tasks/{task['id']}",
        headers=clinician,
        json={"expected_revision": task_revision, "status": "submitted"},
    )
    review_revision = submitted.json()["tasks"][0]["revision"]
    approved = client.patch(
        f"/api/v1/workflows/{workflow['id']}/tasks/{task['id']}",
        headers=clinician,
        json={"expected_revision": review_revision, "status": "approved"},
    )
    assert approved.status_code == 200, approved.text
    assert approved.json()["status"] == "completed"

    denied_api = client.get("/api/v1/workflows", headers=patient)
    assert denied_api.status_code == 403


def test_workflow_owner_can_create_typed_prioritized_task(client):
    researcher, _ = _register(client)
    workflow = _create_research_workflow(client, researcher)
    created = client.post(
        f"/api/v1/workflows/{workflow['id']}/tasks",
        headers=researcher,
        json={
            "expected_revision": workflow["revision"],
            "title": "Check the cohort source",
            "description": "Confirm the dataset lineage.",
            "task_type": "research",
            "priority": "high",
            "due_at": "2026-03-01T10:00:00Z",
            "related_refs": [],
        },
    )
    assert created.status_code == 201, created.text
    assert created.json()["status"] == "open"
    assert created.json()["priority"] == "high"
    assert created.json()["assignee_user_id"] == workflow["owner_user_id"]

    stale_create = client.post(
        f"/api/v1/workflows/{workflow['id']}/tasks",
        headers=researcher,
        json={
            "expected_revision": workflow["revision"],
            "title": "Concurrent task",
            "task_type": "research",
        },
    )
    assert stale_create.status_code == 409

    mismatched_type = client.post(
        f"/api/v1/workflows/{workflow['id']}/tasks",
        headers=researcher,
        json={
            "expected_revision": workflow["revision"] + 1,
            "title": "Out-of-scope task",
            "task_type": "clinical_review",
        },
    )
    assert mismatched_type.status_code == 422


def test_cancelling_workflow_closes_open_child_tasks_and_records_history(client):
    researcher, _ = _register(client)
    workflow = _create_research_workflow(client, researcher)
    cancelled = client.post(
        f"/api/v1/workflows/{workflow['id']}/transition",
        headers=researcher,
        json={"expected_revision": workflow["revision"], "status": "cancelled"},
    )
    assert cancelled.status_code == 200, cancelled.text
    assert cancelled.json()["status"] == "cancelled"
    assert {task["status"] for task in cancelled.json()["tasks"]} == {"cancelled"}
    history = client.get(
        f"/api/v1/workflows/{workflow['id']}/history",
        headers=researcher,
    )
    assert any(event["action"] == "workflow.task_cancelled" for event in history.json()["history"])


def test_related_records_and_omni_traces_are_user_scoped_and_registry_rechecked(client):
    owner, owner_id = _register(client)
    other, _ = _register(client)
    _write_workspace(client, owner)

    workflow = _create_research_workflow(
        client,
        owner,
        related_refs=[
            {"kind": "evidence_claim", "id": "claim-1"},
            {"kind": "evidence_source", "id": "source-1"},
            {"kind": "report", "id": "report-1"},
        ],
    )
    assert {item["kind"] for item in workflow["related_refs"]} == {
        "evidence_claim",
        "evidence_source",
        "report",
    }
    hidden = client.get(f"/api/v1/workflows/{workflow['id']}", headers=other)
    assert hidden.status_code == 404

    invalid_reference = client.post(
        "/api/v1/workflows",
        headers=other,
        json={
            "template_id": "research-evidence-review",
            "related_refs": [{"kind": "evidence_claim", "id": "claim-1"}],
        },
    )
    assert invalid_reference.status_code == 422

    registry = client.get("/api/v1/registry", headers=owner)
    assert registry.status_code == 200, registry.text
    artifact = next(
        item
        for item in registry.json()["entries"]
        if item["artifact_id"] == "uci-readmission-hist-gradient-boosting"
    )
    payload = {
        "run_id": f"omni-{uuid4().hex}",
        "status": "completed",
        "started_at": "2026-01-01T00:00:00Z",
        "completed_at": "2026-01-01T00:00:01Z",
        "system_ids": ["medical-research-intelligence", "cura-mind-orchestration"],
        "steps": [
            {
                "tool_id": "literature.search",
                "status": "ok",
                "duration_ms": 10,
                "system_ids": ["medical-research-intelligence"],
            }
        ],
        "authorization_decisions": [
            {
                "artifact_id": artifact["artifact_id"],
                "use": "report",
                "version": artifact["version"],
                "allowed": True,
            }
        ],
        "evidence_refs": [
            {"kind": "evidence_claim", "id": "claim-1"},
            {"kind": "evidence_source", "id": "source-1"},
        ],
        "report_id": "report-1",
    }
    recorded = client.post("/api/v1/workflows/omni-executions", headers=owner, json=payload)
    assert recorded.status_code == 201, recorded.text
    decision = recorded.json()["authorization_decisions"][0]
    assert decision["server_allowed_at_recording"] is True
    assert decision["version_consistent"] is True
    assert decision["registered_version"] == artifact["version"]

    duplicate = client.post("/api/v1/workflows/omni-executions", headers=owner, json=payload)
    assert duplicate.status_code == 409
    other_history = client.get("/api/v1/workflows/omni-executions", headers=other)
    assert other_history.status_code == 200
    assert not other_history.json()["executions"]

    changed_version_payload = {
        **payload,
        "run_id": f"omni-{uuid4().hex}",
        "authorization_decisions": [
            {
                **payload["authorization_decisions"][0],
                "version": "unregistered-version",
            }
        ],
    }
    changed = client.post(
        "/api/v1/workflows/omni-executions",
        headers=owner,
        json=changed_version_payload,
    )
    assert changed.status_code == 201, changed.text
    changed_decision = changed.json()["authorization_decisions"][0]
    assert changed_decision["server_allowed_at_recording"] is False
    assert changed_decision["version_consistent"] is False

    with SessionLocal() as db:
        own_events = (
            db.query(AuditLog)
            .filter(
                AuditLog.actor_id == owner_id,
                AuditLog.resource_type == "omni_execution",
            )
            .all()
        )
        assert len(own_events) == 2
        assert all(event.details["prompt_persisted"] is False for event in own_events)
        assert all(event.details["patient_values_persisted"] is False for event in own_events)
