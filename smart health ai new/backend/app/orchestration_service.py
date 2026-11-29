"""Server-owned OMNI plans, allowlisted tools, and shared workspace writes."""

from __future__ import annotations

from copy import deepcopy
from datetime import datetime, timezone
from hashlib import sha256
import json
import re
import urllib.error
import urllib.parse
import urllib.request
import uuid
from typing import Any

from sqlalchemy import update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models import (
    AppState,
    AuditLog,
    OmniExecution,
    User,
    WorkflowInstance,
    WorkflowTask,
)
from app.registry_service import authorize_use
from app.workflow_service import normalize_role

EXECUTABLE_PLANS = {
    "patient_timeline_report": (
        "patient.timeline",
        "evidence.capture",
        "report.compose",
    ),
    "research_evidence_report": (
        "literature.search",
        "research.context",
        "cohort.context",
        "evidence.capture",
        "report.compose",
    ),
    "model_evaluation_review": (
        "model.evaluate",
        "registry.authorize",
        "research.workflow",
        "report.compose",
    ),
    "workflow_task_report": (
        "workflow.task",
        "evidence.capture",
        "report.compose",
        "workflow.review_task",
    ),
}

TOOL_CATALOG = {
    "patient.timeline": {
        "systems": ["unified-medical-intelligence", "longitudinal-patient-intelligence"],
        "input_schema": {"profile_id": "string"},
        "idempotent": True,
    },
    "literature.search": {
        "systems": ["medical-research-intelligence", "evidence-claim-verification"],
        "input_schema": {"question": "non-identifying string, max 300 characters"},
        "idempotent": True,
    },
    "research.context": {
        "systems": ["medical-research-intelligence"],
        "input_schema": {"question": "non-identifying string, max 300 characters"},
        "idempotent": True,
    },
    "cohort.context": {
        "systems": ["medical-research-intelligence"],
        "input_schema": {"cohort_analysis_id": "optional saved analysis id"},
        "idempotent": True,
    },
    "model.evaluate": {
        "systems": ["model-governance-reliability"],
        "input_schema": {
            "artifact_id": "registered artifact id",
            "version": "registered version",
            "dataset_name": "string",
            "dataset_version": "string",
            "label_definition": "string",
            "y_true": "binary labels, 1..5000 rows",
            "y_predicted": "binary predictions matching y_true",
        },
        "idempotent": True,
    },
    "registry.authorize": {
        "systems": ["model-governance-reliability"],
        "input_schema": {"artifact_id": "registered artifact id", "version": "registered version"},
        "idempotent": True,
    },
    "research.workflow": {
        "systems": ["clinical-workflow-intelligence", "model-governance-reliability"],
        "input_schema": {"execution_id": "server-owned execution id"},
        "idempotent": True,
    },
    "workflow.task": {
        "systems": ["clinical-workflow-intelligence"],
        "input_schema": {"workflow_id": "owned workflow id", "task_id": "owned task id"},
        "idempotent": True,
    },
    "evidence.capture": {
        "systems": ["evidence-claim-verification"],
        "input_schema": {"server-generated evidence records"},
        "idempotent": True,
    },
    "report.compose": {
        "systems": ["cura-mind-orchestration", "evidence-claim-verification"],
        "input_schema": {"server-generated findings and evidence references"},
        "idempotent": True,
    },
    "workflow.review_task": {
        "systems": ["clinical-workflow-intelligence"],
        "input_schema": {"workflow_id": "owned workflow id", "report_id": "server-generated report id"},
        "idempotent": True,
    },
}

_EMAIL = re.compile(r"\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b", re.IGNORECASE)
_PHONE = re.compile(r"(?<!\d)(?:\+?\d[\s().-]*){9,15}(?!\d)")
_SSN = re.compile(r"\b\d{3}-\d{2}-\d{4}\b")
_DATE_OF_BIRTH = re.compile(r"\b(?:dob|date of birth)\s*[:=]?\s*\d", re.IGNORECASE)


class OrchestrationError(Exception):
    def __init__(self, code: str, message: str, *, blocked: bool = False):
        super().__init__(message)
        self.code = code
        self.message = message
        self.blocked = blocked


def _json_digest(value: Any) -> str:
    encoded = json.dumps(value, sort_keys=True, separators=(",", ":"), ensure_ascii=False)
    return sha256(encoded.encode("utf-8")).hexdigest()


def _screen_question(question: Any) -> str:
    if not isinstance(question, str) or not question.strip() or len(question) > 300:
        raise OrchestrationError("invalid_question", "Research question must be 1-300 characters.")
    normalized = question.strip()
    if _EMAIL.search(normalized) or _PHONE.search(normalized) or _SSN.search(normalized) or _DATE_OF_BIRTH.search(normalized):
        raise OrchestrationError(
            "identifier_in_query",
            "The research question appears to contain a personal identifier; no external request was made.",
        )
    return normalized


def validate_parameters(workflow_key: str, parameters: Any) -> dict[str, Any]:
    if not isinstance(parameters, dict):
        raise OrchestrationError("invalid_parameters", "Plan parameters must be an object.")
    values = deepcopy(parameters)
    if workflow_key == "patient_timeline_report":
        if set(values) != {"profile_id"} or not isinstance(values["profile_id"], str) or not values["profile_id"]:
            raise OrchestrationError("invalid_parameters", "patient_timeline_report requires only profile_id.")
    elif workflow_key == "research_evidence_report":
        unknown = set(values) - {"question", "cohort_analysis_id"}
        if unknown:
            raise OrchestrationError("invalid_parameters", "Research plan contains unsupported fields.")
        values["question"] = _screen_question(values.get("question"))
        cohort_id = values.get("cohort_analysis_id")
        if cohort_id is not None and (not isinstance(cohort_id, str) or not cohort_id):
            raise OrchestrationError("invalid_parameters", "cohort_analysis_id must be a non-empty string.")
    elif workflow_key == "model_evaluation_review":
        required = {
            "artifact_id",
            "version",
            "dataset_name",
            "dataset_version",
            "label_definition",
            "y_true",
            "y_predicted",
        }
        if set(values) != required:
            raise OrchestrationError("invalid_parameters", "Model evaluation parameters do not match the supported schema.")
        for field in ("artifact_id", "version", "dataset_name", "dataset_version", "label_definition"):
            if not isinstance(values[field], str) or not values[field].strip() or len(values[field]) > 200:
                raise OrchestrationError("invalid_parameters", f"{field} must be a non-empty string of at most 200 characters.")
        true_values = values["y_true"]
        predicted_values = values["y_predicted"]
        if (
            not isinstance(true_values, list)
            or not isinstance(predicted_values, list)
            or not 1 <= len(true_values) <= 5000
            or len(true_values) != len(predicted_values)
            or any(type(value) is not int or value not in (0, 1) for value in true_values + predicted_values)
        ):
            raise OrchestrationError("invalid_evaluation_rows", "y_true and y_predicted must be equal-length binary arrays with 1-5000 rows.")
    elif workflow_key == "workflow_task_report":
        if set(values) != {"workflow_id", "task_id"} or any(
            not isinstance(values.get(field), str) or not values[field]
            for field in ("workflow_id", "task_id")
        ):
            raise OrchestrationError("invalid_parameters", "workflow_task_report requires workflow_id and task_id.")
    else:
        raise OrchestrationError("unknown_plan", "No server execution plan is registered for this workflow key.")
    return values


def create_plan(workflow_key: str) -> list[dict[str, Any]]:
    tool_ids = EXECUTABLE_PLANS.get(workflow_key)
    if tool_ids is None:
        raise OrchestrationError("unknown_plan", "No server execution plan is registered for this workflow key.")
    return [
        {
            "step_id": f"{index + 1}:{tool_id}",
            "tool_id": tool_id,
            "systems": list(TOOL_CATALOG[tool_id]["systems"]),
            "status": "queued",
        }
        for index, tool_id in enumerate(tool_ids)
    ]


def _audit(
    db: Session,
    user: User,
    *,
    action: str,
    execution: OmniExecution,
    details: dict[str, Any],
) -> None:
    db.add(
        AuditLog(
            actor_id=str(user.id),
            actor_type="user",
            action=action,
            resource_type="omni_execution",
            resource_id=execution.id,
            details=details,
        )
    )


def _upsert(records: list[dict[str, Any]], new_record: dict[str, Any]) -> list[dict[str, Any]]:
    record_id = str(new_record["id"])
    for index, current in enumerate(records):
        if isinstance(current, dict) and str(current.get("id") or current.get("sourceId") or current.get("claimId") or current.get("reportId")) == record_id:
            records[index] = {**current, **new_record}
            return records
    records.append(new_record)
    return records


def persist_workspace_records(
    db: Session,
    user_id: str,
    collections: dict[str, list[dict[str, Any]]],
) -> None:
    allowed = {"evidenceSources", "evidenceClaims", "reports", "graphNodes", "modelEvaluations"}
    if set(collections) - allowed:
        raise OrchestrationError("invalid_workspace_collection", "The execution attempted to write an unsupported workspace collection.")
    state = db.query(AppState).filter(AppState.user_id == user_id).first()
    payload = deepcopy(state.payload) if state and isinstance(state.payload, dict) else {}
    workspace = payload.get("researchWorkspace")
    if not isinstance(workspace, dict):
        workspace = {}
    for collection in allowed:
        if not isinstance(workspace.get(collection), list):
            workspace[collection] = []
    for collection, entries in collections.items():
        for entry in entries:
            if not isinstance(entry, dict) or not entry.get("id"):
                raise OrchestrationError("invalid_workspace_record", "A workspace item was missing its stable id.")
            _upsert(workspace[collection], entry)
    payload["researchWorkspace"] = workspace
    encoded = json.dumps(payload, ensure_ascii=False, sort_keys=True, separators=(",", ":"))
    now = datetime.now(timezone.utc)
    if state is None:
        db.add(
            AppState(
                user_id=user_id,
                schema_version=1,
                revision=1,
                payload=payload,
                payload_sha256=sha256(encoded.encode("utf-8")).hexdigest(),
                payload_bytes=len(encoded.encode("utf-8")),
                created_at=now,
                updated_at=now,
            )
        )
        try:
            db.commit()
        except IntegrityError as exc:
            db.rollback()
            raise OrchestrationError("workspace_conflict", "Workspace changed concurrently; reload and retry.") from exc
        return
    result = db.execute(
        update(AppState)
        .where(AppState.id == state.id, AppState.revision == state.revision)
        .values(
            revision=state.revision + 1,
            payload=payload,
            payload_sha256=sha256(encoded.encode("utf-8")).hexdigest(),
            payload_bytes=len(encoded.encode("utf-8")),
            updated_at=now,
        )
    )
    if result.rowcount != 1:
        db.rollback()
        raise OrchestrationError("workspace_conflict", "Workspace changed concurrently; reload and retry.")
    db.commit()


def _app_payload(db: Session, user_id: str) -> dict[str, Any]:
    state = db.query(AppState).filter(AppState.user_id == user_id).first()
    return state.payload if state and isinstance(state.payload, dict) else {}


def fetch_europe_pmc(question: str, *, limit: int = 6) -> list[dict[str, Any]]:
    query = urllib.parse.urlencode(
        {"query": question, "format": "json", "pageSize": min(max(limit, 1), 10), "resultType": "lite"}
    )
    request = urllib.request.Request(
        f"https://www.ebi.ac.uk/europepmc/webservices/rest/search?{query}",
        headers={"Accept": "application/json", "User-Agent": "CURA-MIND-research-workspace/1.0"},
    )
    try:
        with urllib.request.urlopen(request, timeout=5) as response:
            document = json.loads(response.read().decode("utf-8"))
    except (urllib.error.HTTPError, urllib.error.URLError, TimeoutError, json.JSONDecodeError, UnicodeDecodeError) as exc:
        raise OrchestrationError(
            "literature_service_unavailable",
            "Europe PMC could not be reached or returned invalid data; no literature results were recorded.",
        ) from exc
    results = document.get("resultList", {}).get("result", [])
    if not isinstance(results, list):
        raise OrchestrationError("literature_response_invalid", "Europe PMC returned an unsupported response shape.")
    citations = []
    for item in results[:10]:
        if not isinstance(item, dict):
            continue
        pmid = item.get("pmid")
        doi = item.get("doi")
        citations.append(
            {
                "id": str(item.get("id") or pmid or doi or ""),
                "title": str(item.get("title") or "Title not available")[:1000],
                "authors": str(item.get("authorString") or "Authors not listed")[:1000],
                "journal": str(item.get("journalTitle") or "Journal not listed")[:500],
                "year": str(item.get("pubYear")) if item.get("pubYear") else None,
                "pmid": str(pmid) if pmid else None,
                "doi": str(doi) if doi else None,
                "url": (
                    f"https://pubmed.ncbi.nlm.nih.gov/{pmid}/"
                    if pmid
                    else f"https://doi.org/{doi}"
                    if doi
                    else "https://europepmc.org/"
                ),
                "source": "Europe PMC (PubMed/MEDLINE index)",
            }
        )
    return citations


def _evidence_source(
    source_id: str,
    *,
    source_type: str,
    title: str,
    origin: str,
    reference: str | None = None,
    source_url: str | None = None,
    limitations: list[str] | None = None,
    provenance: dict[str, Any] | None = None,
) -> dict[str, Any]:
    return {
        "id": source_id,
        "sourceId": source_id,
        "sourceType": source_type,
        "title": title,
        "reference": reference,
        "sourceUrl": source_url,
        "origin": origin,
        "qualityStatus": "unassessed",
        "limitations": limitations or [],
        "provenance": provenance or {},
    }


def _evidence_claim(
    claim_id: str,
    claim_text: str,
    source_ids: list[str],
    *,
    evidence_type: str,
    context: str,
    limitations: list[str] | None = None,
) -> dict[str, Any]:
    return {
        "id": claim_id,
        "claimId": claim_id,
        "schemaVersion": "1.0.0",
        "claimText": claim_text,
        "modelOrSourceOrigin": "server-side OMNI workflow",
        "evidenceType": evidence_type,
        "supportingEvidenceIds": list(dict.fromkeys(source_ids)),
        "contradictoryEvidenceIds": [],
        "evidenceGrade": "unassessed",
        "verificationStatus": "pending_review",
        "reviewerStatus": "not_reviewed",
        "context": context,
        "limitations": limitations or [],
    }


def _get_profile_events(db: Session, user_id: str, profile_id: str, execution_id: str) -> dict[str, Any]:
    payload = _app_payload(db, user_id)
    profiles = payload.get("profiles")
    if not isinstance(profiles, list) or not any(
        isinstance(profile, dict) and str(profile.get("id")) == profile_id for profile in profiles
    ):
        raise OrchestrationError("profile_not_found", "The requested patient profile is not present in your account.")
    profile_records = payload.get("profileRecords")
    if not isinstance(profile_records, dict) or not isinstance(profile_records.get(profile_id), dict):
        raise OrchestrationError("profile_records_missing", "No records are available for this profile in your account.")
    records = profile_records[profile_id]
    medical_documents = payload.get("medicalRecords")
    verified_document_ids = {
        str(item.get("id"))
        for item in medical_documents
        if isinstance(item, dict)
        and item.get("id")
        and item.get("imported") is True
        and item.get("validationStatus") == "human-review-complete"
        and (not item.get("subjectId") or str(item.get("subjectId")) == profile_id)
    } if isinstance(medical_documents, list) else set()
    events = []
    for kind in ("labs", "vitals", "biomarkers", "diagnoses", "meds", "genes", "notes"):
        entries = records.get(kind)
        if not isinstance(entries, list):
            continue
        for item in entries:
            if isinstance(item, dict) and item.get("validationStatus") == "human-approved":
                events.append((kind, item))
    for item in payload.get("bloodTests", []) if isinstance(payload.get("bloodTests"), list) else []:
        if (
            isinstance(item, dict)
            and str(item.get("subjectId") or "") == profile_id
            and item.get("validationStatus") == "human-approved"
        ):
            events.append(("labs", item))
    deduplicated = {}
    for index, (kind, item) in enumerate(events):
        record_id = str(item.get("id") or f"{kind}-{index}")
        deduplicated[(kind, record_id)] = item
    normalized = []
    for (kind, record_id), item in deduplicated.items():
        observed_at = item.get("observedAt") or item.get("date") or item.get("onsetDate")
        normalized.append(
            {
                "record_id": record_id,
                "kind": kind,
                "observed_at": str(observed_at) if observed_at else None,
                "source_document_id": (item.get("provenance") or {}).get("sourceDocumentId")
                if isinstance(item.get("provenance"), dict)
                else None,
                "source_document_reference_valid": str(
                    (item.get("provenance") or {}).get("sourceDocumentId") or ""
                ) in verified_document_ids,
                "extraction_method": item.get("extractionMethod"),
                "extraction_confidence": item.get("extractionConfidence"),
                "source_provenance": _safe_patient_provenance(item.get("provenance")),
                "uploaded_at": item.get("uploadedAt"),
                "recorded_at": item.get("recordedAt"),
                "validation_status": item.get("validationStatus"),
            }
        )
    normalized.sort(key=lambda event: (event["observed_at"] is None, event["observed_at"] or "", event["record_id"]))
    source_records = []
    claims = []
    for event in normalized:
        suffix = sha256(f"{execution_id}:{event['record_id']}".encode()).hexdigest()[:24]
        source_id = f"src-{suffix}"
        source_records.append(
            _evidence_source(
                source_id,
                source_type="patient-record",
                title="Human-approved patient record",
                origin="Existing user-owned AppState profile record",
                reference=f"AppState profile record {event['record_id']}",
                limitations=[
                    "Original file bytes are not retained by this workflow.",
                    "Stored source metadata is not cryptographically verified.",
                    "The record has not been clinically reinterpreted.",
                    *(
                        []
                        if event["source_document_reference_valid"]
                        else ["The original document metadata reference could not be verified in this profile."]
                    ),
                ],
                provenance={
                    "recordId": event["record_id"],
                    "profileId": profile_id,
                    "kind": event["kind"],
                    "observationDate": event["observed_at"],
                    "sourceDocumentId": event["source_document_id"],
                    "sourceDocumentReferenceVerified": event["source_document_reference_valid"],
                    "extractionMethod": event["extraction_method"],
                    "extractionConfidence": event["extraction_confidence"],
                    "sourceProvenance": event["source_provenance"],
                    "uploadedAt": event["uploaded_at"],
                    "recordedAt": event["recorded_at"],
                    "validationStatus": event["validation_status"],
                },
            )
        )
        claims.append(
            _evidence_claim(
                f"clm-{suffix}",
                f"A human-approved {event['kind']} record is present in the caller's profile workspace.",
                [source_id],
                evidence_type="measured-data" if event["kind"] in {"labs", "vitals", "biomarkers"} else "extracted-finding",
                context="Record-presence statement only; no diagnosis or clinical interpretation.",
                limitations=["Requires human review in the Evidence Ledger."],
            )
        )
    return {
        "profile_id": profile_id,
        "events": normalized,
        "sources": source_records,
        "claims": claims,
        "missing_date_count": sum(event["observed_at"] is None for event in normalized),
    }


def _research_workspace(payload: dict[str, Any]) -> dict[str, Any]:
    workspace = payload.get("researchWorkspace")
    return workspace if isinstance(workspace, dict) else {}


def _safe_patient_provenance(value: Any) -> dict[str, Any]:
    if not isinstance(value, dict):
        return {}
    allowed = {
        "page",
        "line",
        "section",
        "sourceDocumentId",
        "observationDateSource",
        "transformations",
        "transformationHistory",
        "unitNormalization",
        "terminologyMapping",
        "canonicalCode",
        "unitStatus",
    }
    return {key: deepcopy(item) for key, item in value.items() if key in allowed}


def _binary_metrics(y_true: list[int], y_predicted: list[int]) -> dict[str, Any]:
    tp = sum(actual == 1 and predicted == 1 for actual, predicted in zip(y_true, y_predicted))
    tn = sum(actual == 0 and predicted == 0 for actual, predicted in zip(y_true, y_predicted))
    fp = sum(actual == 0 and predicted == 1 for actual, predicted in zip(y_true, y_predicted))
    fn = sum(actual == 1 and predicted == 0 for actual, predicted in zip(y_true, y_predicted))
    precision = tp / (tp + fp) if tp + fp else None
    recall = tp / (tp + fn) if tp + fn else None
    return {
        "sample_size": len(y_true),
        "confusion_matrix": {"true_positive": tp, "true_negative": tn, "false_positive": fp, "false_negative": fn},
        "accuracy": (tp + tn) / len(y_true),
        "precision": precision,
        "recall": recall,
        "sensitivity": recall,
        "specificity": tn / (tn + fp) if tn + fp else None,
        "f1": (2 * precision * recall / (precision + recall)) if precision is not None and recall is not None and precision + recall else None,
        "auroc": {"status": "not_computed", "reason": "Probability scores were not supplied."},
        "auprc": {"status": "not_computed", "reason": "Probability scores were not supplied."},
    }


def _access_workflow(db: Session, workflow_id: str, user: User) -> WorkflowInstance:
    workflow = db.query(WorkflowInstance).filter(WorkflowInstance.id == workflow_id).first()
    if workflow is None:
        raise OrchestrationError("workflow_not_found", "Workflow was not found or is not accessible.")
    role = normalize_role(user.role)
    is_admin = role in {"admin", "site_admin"}
    if workflow.workflow_type == "clinical_review" and role not in {"clinician", "admin", "site_admin"}:
        raise OrchestrationError("workflow_forbidden", "Your role cannot access clinical-review workflows.")
    if workflow.workflow_type == "administrative" and role not in {"admin", "site_admin"}:
        raise OrchestrationError("workflow_forbidden", "Your role cannot access administrative workflows.")
    if not is_admin and str(user.id) not in {workflow.owner_user_id, workflow.assignee_user_id}:
        raise OrchestrationError("workflow_not_found", "Workflow was not found or is not accessible.")
    return workflow


def _execution_context(db: Session, execution: OmniExecution, user: User) -> dict[str, Any]:
    return {
        "db": db,
        "execution": execution,
        "user": user,
        "parameters": execution.parameters,
        "payload": _app_payload(db, str(user.id)),
        "findings": [],
        "limitations": [],
        "sources": [],
        "claims": [],
        "metrics": {},
        "report_id": None,
        "workflow_id": execution.workflow_id,
        "task": None,
        "profile_id": None,
    }


def _execute_tool(tool_id: str, context: dict[str, Any]) -> dict[str, Any]:
    parameters = context["parameters"]
    execution = context["execution"]
    user = context["user"]
    db = context["db"]
    payload = _app_payload(db, str(user.id))

    if tool_id == "patient.timeline":
        result = _get_profile_events(db, str(user.id), parameters["profile_id"], execution.id)
        context.update(profile_id=result["profile_id"], timeline=result)
        context["findings"].append(
            f"{len(result['events'])} human-approved profile record(s) were found; "
            f"{result['missing_date_count']} lack an observation date."
        )
        context["limitations"].append("Summary only; no diagnosis, risk score, or treatment recommendation was generated.")
        return {"record_count": len(result["events"]), "missing_date_count": result["missing_date_count"]}

    if tool_id == "literature.search":
        citations = fetch_europe_pmc(parameters["question"])
        context["citations"] = citations
        source_ids = []
        graph_nodes = []
        now = datetime.now(timezone.utc).isoformat()
        for citation in citations:
            citation_key = citation["id"] or citation["url"]
            suffix = sha256(citation_key.encode("utf-8")).hexdigest()[:24]
            source_id = f"europe-pmc-{suffix}"
            source_ids.append(source_id)
            context["sources"].append(
                _evidence_source(
                    source_id,
                    source_type="literature-citation",
                    title=citation["title"],
                    origin="Europe PMC search result",
                    reference=citation.get("pmid") or citation.get("doi"),
                    source_url=citation["url"],
                    limitations=["A bibliographic record is not an appraised finding or proof of a claim."],
                    provenance={
                        "provider": "Europe PMC",
                        "retrievedAt": now,
                        "queryDigest": _json_digest(parameters["question"]),
                        "pmid": citation.get("pmid"),
                        "doi": citation.get("doi"),
                    },
                )
            )
            graph_nodes.append(
                {
                    "id": f"citation-{suffix}",
                    "type": "citation",
                    "label": citation["title"][:180],
                    "sourceId": source_id,
                    "sourceStatus": "retrieved-source",
                    "provenance": {"provider": "Europe PMC", "retrievedAt": now},
                }
            )
        if citations:
            context["claims"].append(
                _evidence_claim(
                    f"clm-{execution.id}-retrieval",
                    f"Europe PMC returned {len(citations)} bibliographic record(s) for the submitted query.",
                    source_ids,
                    evidence_type="retrieval-event",
                    context="Retrieval count only; no scientific conclusion is asserted.",
                    limitations=["Search results require independent study appraisal."],
                )
            )
        context["citation_source_ids"] = source_ids
        context["graph_nodes"] = graph_nodes
        context["findings"].append(
            f"Europe PMC returned {len(citations)} bibliographic record(s); no scientific relationship was inferred."
        )
        if not citations:
            context["limitations"].append("No literature records were returned for this query.")
        return {"provider": "Europe PMC", "citation_count": len(citations)}

    if tool_id == "research.context":
        workspace = _research_workspace(payload)
        nodes = workspace.get("graphNodes") if isinstance(workspace.get("graphNodes"), list) else []
        edges = workspace.get("graphEdges") if isinstance(workspace.get("graphEdges"), list) else []
        context["research_context"] = {"graph_node_count": len(nodes), "graph_edge_count": len(edges)}
        if not edges:
            context["limitations"].append("No saved graph relationship was found; no relation was inferred from citation titles.")
        return {"graph_node_count": len(nodes), "graph_edge_count": len(edges)}

    if tool_id == "cohort.context":
        workspace = _research_workspace(payload)
        analyses = workspace.get("cohortAnalyses") if isinstance(workspace.get("cohortAnalyses"), list) else []
        analysis_id = parameters.get("cohort_analysis_id")
        analysis = next(
            (item for item in analyses if isinstance(item, dict) and str(item.get("id")) == analysis_id),
            None,
        ) if analysis_id else None
        if analysis_id and analysis is None:
            raise OrchestrationError("cohort_analysis_not_found", "The referenced cohort analysis is not in your workspace.")
        context["cohort_analysis"] = deepcopy(analysis) if analysis else None
        if analysis:
            count = analysis.get("matchingCount", analysis.get("matchedCount", analysis.get("eligibleCount")))
            context["findings"].append(
                f"A saved cohort feasibility analysis is linked (id {analysis_id}); the stored result is not recalculated."
            )
            context["limitations"].append("Cohort result is presented as saved; criteria, bias, and underlying dataset were not rerun by this execution.")
            source_id = f"cohort-{execution.id}"
            context["sources"].append(
                _evidence_source(
                    source_id,
                    source_type="saved-cohort-analysis",
                    title="Saved cohort feasibility analysis",
                    origin="Existing user-owned research workspace",
                    reference=f"cohort analysis {analysis_id}",
                    limitations=["Analysis was not rerun; dataset and criteria were not independently verified."],
                    provenance={
                        "analysisId": analysis_id,
                        "status": analysis.get("status"),
                        "matchingCount": count,
                        "criteria": analysis.get("criteria"),
                        "datasetProvenance": analysis.get("datasetProvenance"),
                    },
                )
            )
            context["claims"].append(
                _evidence_claim(
                    f"clm-{execution.id}-cohort",
                    "A saved cohort feasibility analysis is present in the caller's research workspace.",
                    [source_id],
                    evidence_type="measured-data",
                    context="Record-presence statement only; the analysis was not recomputed.",
                    limitations=["Requires human review of the saved criteria, dataset, and bias."],
                )
            )
            return {"status": "saved_analysis_linked", "analysis_id": analysis_id, "matching_count": count}
        context["limitations"].append("No saved cohort analysis was linked; cohort feasibility was not performed.")
        return {"status": "not_performed", "analysis_id": None}

    if tool_id == "evidence.capture":
        if "timeline" in context:
            context["sources"].extend(context["timeline"]["sources"])
            context["claims"].extend(context["timeline"]["claims"])
        collections = {}
        if context["sources"]:
            collections["evidenceSources"] = context["sources"]
        if context["claims"]:
            collections["evidenceClaims"] = context["claims"]
        if context.get("graph_nodes"):
            collections["graphNodes"] = context["graph_nodes"]
        if collections:
            persist_workspace_records(db, str(user.id), collections)
        return {"source_count": len(context["sources"]), "claim_count": len(context["claims"])}

    if tool_id == "model.evaluate":
        decision = context.get("step_authorization") or {}
        if not decision["allowed"]:
            raise OrchestrationError("model_use_blocked", decision["reason"], blocked=True)
        metrics = _binary_metrics(parameters["y_true"], parameters["y_predicted"])
        evaluation_id = f"evaluation-{execution.id}"
        evaluation = {
            "id": evaluation_id,
            "modelId": parameters["artifact_id"],
            "modelVersion": parameters["version"],
            "datasetName": parameters["dataset_name"],
            "datasetVersion": parameters["dataset_version"],
            "labelDefinition": parameters["label_definition"],
            "sampleSize": metrics["sample_size"],
            "split": "caller-supplied; not independently verified",
            "evaluationMethod": "descriptive binary metrics computed from caller-supplied labels and predictions",
            "metrics": metrics,
            "validationStatus": "not_independently_validated",
            "authorization": {
                "allowed": True,
                "use": "report",
                "reason": decision["reason"],
                "registeredVersion": parameters["version"],
            },
            "limitations": [
                "The model artifact was not loaded or executed.",
                "Dataset provenance, split integrity, and label correctness were not independently verified.",
                "No clinical performance or clinical authorization is implied.",
            ],
        }
        context["evaluation"] = evaluation
        context["metrics"] = metrics
        context["findings"].append("Descriptive binary classification metrics were computed from the caller-supplied predictions.")
        context["limitations"].extend(evaluation["limitations"])
        source_id = f"dataset-{execution.id}"
        source = _evidence_source(
            source_id,
            source_type="evaluation-dataset",
            title="Caller-supplied evaluation data",
            origin="Server-computed descriptive metrics",
            reference=f"{parameters['dataset_name']} {parameters['dataset_version']}",
            limitations=evaluation["limitations"],
            provenance={
                "datasetName": parameters["dataset_name"],
                "datasetVersion": parameters["dataset_version"],
                "sampleSize": metrics["sample_size"],
                "labelDefinition": parameters["label_definition"],
                "split": evaluation["split"],
            },
        )
        claim = _evidence_claim(
            f"claim-{execution.id}-metrics",
            "Descriptive performance metrics were computed for caller-supplied binary predictions.",
            [source_id],
            evidence_type="measured-data",
            context="Computed from supplied arrays; not independent model validation.",
            limitations=evaluation["limitations"],
        )
        context["sources"].append(source)
        context["claims"].append(claim)
        context["evaluation_id"] = evaluation_id
        persist_workspace_records(
            db,
            str(user.id),
            {"modelEvaluations": [evaluation], "evidenceSources": [source], "evidenceClaims": [claim]},
        )
        return {"evaluation_id": evaluation_id, "sample_size": metrics["sample_size"], "metrics": metrics}

    if tool_id == "registry.authorize":
        decision = context.get("step_authorization") or {}
        if not decision["allowed"]:
            raise OrchestrationError("model_use_blocked", decision["reason"], blocked=True)
        return {
            "artifact_id": parameters["artifact_id"],
            "version": (decision.get("entry") or {}).get("version"),
            "allowed": True,
            "clinical_use": (decision.get("entry") or {}).get("clinical_use"),
            "reason": decision["reason"],
        }

    if tool_id == "research.workflow":
        evaluation = context.get("evaluation")
        if not evaluation:
            raise OrchestrationError("evaluation_missing", "A model evaluation must complete before creating a review workflow.")
        workflow_id = str(uuid.uuid4())
        task_id = str(uuid.uuid4())
        now = datetime.now(timezone.utc)
        workflow = WorkflowInstance(
            id=workflow_id,
            template_id="research-evidence-review",
            template_version="1",
            title="Review server-computed model evaluation",
            description="Research-only review of caller-supplied model predictions and their limitations.",
            workflow_type="research",
            status="active",
            priority="normal",
            owner_user_id=str(user.id),
            assignee_user_id=str(user.id),
            related_refs=[],
            revision=1,
            created_at=now,
            updated_at=now,
        )
        task = WorkflowTask(
            id=task_id,
            workflow_id=workflow_id,
            title="Review evaluation provenance and limitations",
            description="No model artifact was executed and no clinical authorization was granted.",
            task_type="research",
            status="open",
            priority="normal",
            owner_user_id=str(user.id),
            assignee_user_id=str(user.id),
            related_refs=[{"kind": "evidence_source", "id": context["sources"][-1]["sourceId"]}],
            revision=1,
            created_at=now,
            updated_at=now,
        )
        db.add(workflow)
        db.add(task)
        db.add(
            AuditLog(
                actor_id=str(user.id),
                actor_type="user",
                action="workflow.created_from_model_evaluation",
                resource_type="workflow",
                resource_id=workflow_id,
                details={"execution_id": execution.id, "task_id": task_id, "type": "research"},
            )
        )
        db.commit()
        context["workflow_id"] = workflow_id
        return {"workflow_id": workflow_id, "task_id": task_id, "workflow_type": "research"}

    if tool_id == "workflow.task":
        workflow = _access_workflow(db, parameters["workflow_id"], user)
        task = (
            db.query(WorkflowTask)
            .filter(WorkflowTask.id == parameters["task_id"], WorkflowTask.workflow_id == workflow.id)
            .first()
        )
        if task is None or (
            normalize_role(user.role) not in {"admin", "site_admin"}
            and str(user.id) not in {task.owner_user_id, task.assignee_user_id}
        ):
            raise OrchestrationError("task_not_found", "Task was not found or is not accessible.")
        context["workflow_id"] = workflow.id
        context["task"] = task
        workspace = _research_workspace(payload)
        for reference in task.related_refs or []:
            if not isinstance(reference, dict):
                raise OrchestrationError("invalid_reference", "A stored task reference has an invalid shape.")
            kind = reference.get("kind")
            ref_id = str(reference.get("id") or "")
            collection = {
                "evidence_source": "evidenceSources",
                "evidence_claim": "evidenceClaims",
                "report": "reports",
            }.get(kind)
            if not collection or not ref_id:
                raise OrchestrationError("invalid_reference", "A stored task reference has an unsupported type.")
            record = next(
                (
                    item
                    for item in workspace.get(collection, [])
                    if isinstance(item, dict)
                    and ref_id
                    in {
                        str(item.get("id") or ""),
                        str(item.get("sourceId") or ""),
                        str(item.get("claimId") or ""),
                        str(item.get("reportId") or ""),
                    }
                ),
                None,
            )
            if record is None:
                raise OrchestrationError("provenance_reference_missing", "A linked task source is no longer available.")
            if kind == "evidence_source" and record not in context["sources"]:
                context["sources"].append(record)
            if kind == "evidence_claim" and record not in context["claims"]:
                context["claims"].append(record)
            if kind == "report":
                for source_id in record.get("evidenceSourceIds", []):
                    source = next(
                        (
                            item
                            for item in workspace.get("evidenceSources", [])
                            if isinstance(item, dict)
                            and str(item.get("sourceId") or item.get("id")) == str(source_id)
                        ),
                        None,
                    )
                    if source is None:
                        raise OrchestrationError("provenance_reference_missing", "A linked report source is no longer available.")
                    if source not in context["sources"]:
                        context["sources"].append(source)
                for claim_id in record.get("evidenceClaimIds", []):
                    claim = next(
                        (
                            item
                            for item in workspace.get("evidenceClaims", [])
                            if isinstance(item, dict)
                            and str(item.get("claimId") or item.get("id")) == str(claim_id)
                        ),
                        None,
                    )
                    if claim is None:
                        raise OrchestrationError("provenance_reference_missing", "A linked report claim is no longer available.")
                    if claim not in context["claims"]:
                        context["claims"].append(claim)
        context["findings"].append(
            f"Authorized workflow task {task.id} was read in status {task.status}; no task status was changed."
        )
        context["limitations"].append("Task review remains a human action; this execution does not approve or complete it.")
        return {
            "workflow_id": workflow.id,
            "task_id": task.id,
            "task_status": task.status,
            "task_type": task.task_type,
            "reference_count": len(task.related_refs or []),
        }

    if tool_id == "report.compose":
        report_id = f"server-omni-{execution.id}"
        sources = list(context["sources"])
        claims = list(context["claims"])
        findings = list(context["findings"])
        if context.get("research_context"):
            findings.append(
                f"Existing research workspace contains {context['research_context']['graph_node_count']} graph node(s) "
                f"and {context['research_context']['graph_edge_count']} graph edge(s)."
            )
        if context.get("cohort_analysis") is not None:
            findings.append("The linked saved cohort analysis is included as existing research context.")
        if not findings:
            findings.append("The authorized workflow task was read; no clinical action was taken.")
        report = {
            "schemaVersion": "1.0.0",
            "reportId": report_id,
            "systemId": "cura-mind-orchestration",
            "reportType": execution.workflow_key.replace("_", "-"),
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "subjectReference": context.get("profile_id"),
            "dataSourceReferences": [item.get("sourceId") or item["id"] for item in sources],
            "inputSnapshot": {"workflowKey": execution.workflow_key, "executionId": execution.id},
            "findings": [{"type": "observed-workflow-output", "text": text} for text in findings],
            "claims": claims,
            "evidenceReferences": [
                {"kind": "evidence_source", "id": item.get("sourceId") or item["id"]} for item in sources
            ] + [
                {"kind": "evidence_claim", "id": item.get("claimId") or item["id"]} for item in claims
            ],
            "metrics": context.get("metrics") or {},
            "uncertainty": None,
            "warnings": ["Research workspace output; not a diagnosis or clinical decision."],
            "limitations": list(dict.fromkeys(context["limitations"])),
            "modelId": context.get("evaluation", {}).get("modelId"),
            "modelVersion": context.get("evaluation", {}).get("modelVersion"),
            "validationStatus": "not_independently_validated",
            "authorizationContext": (
                "Registry-authorized research/report use only; clinical authorization was not requested or granted."
                if context.get("evaluation")
                else "Authenticated server-side plan; no clinical-use authorization requested."
            ),
            "provenance": {
                "executionId": execution.id,
                "workflowKey": execution.workflow_key,
                "toolIds": [step["tool_id"] for step in execution.plan],
                "dataOwnership": "caller-owned workspace",
                "authorizationDecisions": [
                    item.get("authorization")
                    for item in execution.trace
                    if isinstance(item, dict) and item.get("authorization")
                ],
            },
            "auditTrail": [
                {"stepId": item.get("step_id"), "status": item.get("status")}
                for item in execution.trace
                if item.get("status") == "completed"
            ],
            "humanReview": {"status": "required_before_use", "reviewerId": None, "decision": None},
            "outputStatus": "needs_human_review",
        }
        source_ids = [item.get("sourceId") or item["id"] for item in sources]
        markdown = "\n".join(
            [
                f"# {report['reportType'].replace('-', ' ').title()}",
                "",
                "## Findings",
                *[f"- {finding['text']}" for finding in report["findings"]],
                "",
                "## Evidence",
                *([f"- {source_id}" for source_id in source_ids] or ["- No evidence source was retrieved."]),
                "",
                "## Limitations",
                *[f"- {item}" for item in report["limitations"]],
                "- Human review is required; this report is not clinically validated.",
            ]
        )
        report_record = {
            "id": report_id,
            "reportId": report_id,
            "title": report["reportType"].replace("-", " ").title(),
            "markdown": markdown,
            "reportEnvelope": report,
            "evidenceSourceIds": source_ids,
            "evidenceClaimIds": [item.get("claimId") or item["id"] for item in claims],
        }
        persist_workspace_records(db, str(user.id), {"reports": [report_record]})
        context["report_id"] = report_id
        context["report"] = report
        return {"report_id": report_id, "source_count": len(sources), "claim_count": len(claims)}

    if tool_id == "workflow.review_task":
        workflow = _access_workflow(db, context["workflow_id"], user)
        if workflow.status in {"completed", "cancelled"}:
            raise OrchestrationError("workflow_closed", "A review task cannot be added to a closed workflow.")
        if normalize_role(user.role) not in {"admin", "site_admin"} and workflow.owner_user_id != str(user.id):
            raise OrchestrationError("workflow_forbidden", "Only the workflow owner can create a follow-up review task.")
        task_id = str(uuid.uuid4())
        now = datetime.now(timezone.utc)
        task = WorkflowTask(
            id=task_id,
            workflow_id=workflow.id,
            title="Review OMNI execution report",
            description="Human review of the linked Report Envelope and evidence; no clinical action is automated.",
            task_type=workflow.workflow_type,
            status="open",
            priority="normal",
            owner_user_id=workflow.owner_user_id,
            assignee_user_id=str(user.id),
            related_refs=[{"kind": "report", "id": context["report_id"]}],
            revision=1,
            created_at=now,
            updated_at=now,
        )
        revision_update = db.execute(
            update(WorkflowInstance)
            .where(WorkflowInstance.id == workflow.id, WorkflowInstance.revision == workflow.revision)
            .values(revision=workflow.revision + 1, updated_at=now)
        )
        if revision_update.rowcount != 1:
            db.rollback()
            raise OrchestrationError(
                "workflow_conflict",
                "Workflow changed concurrently; reload before creating a review task.",
            )
        db.add(task)
        db.add(
            AuditLog(
                actor_id=str(user.id),
                actor_type="user",
                action="workflow.omni_review_task_created",
                resource_type="workflow_task",
                resource_id=task_id,
                details={
                    "execution_id": execution.id,
                    "workflow_id": workflow.id,
                    "report_id": context["report_id"],
                },
            )
        )
        db.commit()
        return {"workflow_id": workflow.id, "task_id": task_id, "report_id": context["report_id"]}

    raise OrchestrationError("tool_not_registered", "The requested tool is not in the server catalog.")


def _step_authorization(
    db: Session,
    execution: OmniExecution,
    user: User,
    tool_id: str,
) -> dict[str, Any]:
    role = normalize_role(user.role)
    allowed_roles = {"researcher", "clinician", "admin", "site_admin"}
    if role not in allowed_roles:
        return {"allowed": False, "reason": "Role is not permitted to execute research orchestration tools."}
    decision = {"allowed": True, "reason": "Allowed by the server registered-tool catalog.", "role": role}
    if tool_id in {"model.evaluate", "registry.authorize"}:
        parameters = execution.parameters
        registry_decision = authorize_use(
            db,
            artifact_id=parameters["artifact_id"],
            use="report",
            actor=user,
            version=parameters["version"],
        )
        decision.update(
            {
                "allowed": registry_decision["allowed"],
                "reason": registry_decision["reason"],
                "artifact_id": parameters["artifact_id"],
                "requested_version": parameters["version"],
                "registered_version": (registry_decision.get("entry") or {}).get("version"),
                "clinical_use": (registry_decision.get("entry") or {}).get("clinical_use"),
                "use": "report",
            }
        )
    db.add(
        AuditLog(
            actor_id=str(user.id),
            actor_type="user",
            action="omni.step_authorized" if decision["allowed"] else "omni.step_blocked",
            resource_type="omni_execution",
            resource_id=execution.id,
            details={
                "tool_id": tool_id,
                "allowed": decision["allowed"],
                "reason_code": "registry_decision" if "artifact_id" in decision else "catalog_role_check",
                "artifact_id": decision.get("artifact_id"),
                "use": decision.get("use"),
            },
        )
    )
    db.commit()
    return decision


def _public_execution(execution: OmniExecution) -> dict[str, Any]:
    return {
        "execution_id": execution.id,
        "workflow_key": execution.workflow_key,
        "status": execution.status,
        "plan": execution.plan,
        "trace": execution.trace,
        "workflow_id": execution.workflow_id,
        "cancel_requested": execution.cancel_requested,
        "created_at": execution.created_at.isoformat(),
        "started_at": execution.started_at.isoformat() if execution.started_at else None,
        "completed_at": execution.completed_at.isoformat() if execution.completed_at else None,
        "updated_at": execution.updated_at.isoformat(),
    }


def create_execution(
    db: Session,
    user: User,
    *,
    workflow_key: str,
    parameters: Any,
    idempotency_key: str,
) -> tuple[OmniExecution, bool]:
    if not isinstance(idempotency_key, str) or not 1 <= len(idempotency_key) <= 120 or not re.fullmatch(r"[A-Za-z0-9._:-]+", idempotency_key):
        raise OrchestrationError("invalid_idempotency_key", "Idempotency key must be 1-120 safe characters.")
    validated = validate_parameters(workflow_key, parameters)
    if workflow_key not in EXECUTABLE_PLANS:
        raise OrchestrationError("unknown_plan", "No server execution plan is registered for this workflow key.")
    request_hash = _json_digest({"workflow_key": workflow_key, "parameters": validated})
    existing = (
        db.query(OmniExecution)
        .filter(
            OmniExecution.owner_user_id == str(user.id),
            OmniExecution.idempotency_key == idempotency_key,
        )
        .first()
    )
    if existing:
        if existing.request_sha256 != request_hash:
            raise OrchestrationError("idempotency_conflict", "This idempotency key was already used with different parameters.")
        return existing, False
    now = datetime.now(timezone.utc)
    execution = OmniExecution(
        id=str(uuid.uuid4()),
        owner_user_id=str(user.id),
        workflow_key=workflow_key,
        idempotency_key=idempotency_key,
        request_sha256=request_hash,
        status="queued",
        parameters=validated,
        plan=create_plan(workflow_key),
        trace=[],
        workflow_id=validated.get("workflow_id"),
        cancel_requested=False,
        created_at=now,
        updated_at=now,
    )
    db.add(execution)
    _audit(
        db,
        user,
        action="omni.execution_queued",
        execution=execution,
        details={"workflow_key": workflow_key, "step_count": len(execution.plan), "request_sha256": request_hash},
    )
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        existing = (
            db.query(OmniExecution)
            .filter(
                OmniExecution.owner_user_id == str(user.id),
                OmniExecution.idempotency_key == idempotency_key,
            )
            .first()
        )
        if existing and existing.request_sha256 == request_hash:
            return existing, False
        raise OrchestrationError("idempotency_conflict", "This execution request could not be queued due to a duplicate key.")
    db.refresh(execution)
    return execution, True


def run_execution(db: Session, user: User, execution: OmniExecution) -> dict[str, Any]:
    if execution.status != "queued":
        if execution.status in {"completed", "partially_completed", "blocked", "failed", "cancelled"}:
            return _public_execution(execution)
        raise OrchestrationError("execution_already_running", "This execution is already running.")

    # Claim the queued execution atomically. Two requests can both load the
    # same queued row before either commits; a normal ORM assignment would let
    # both requests execute every tool and persist duplicate side effects.
    started_at = datetime.now(timezone.utc)
    claimed = db.execute(
        update(OmniExecution)
        .where(
            OmniExecution.id == execution.id,
            OmniExecution.status == "queued",
        )
        .values(
            status="running",
            started_at=started_at,
            updated_at=started_at,
        )
        .execution_options(synchronize_session=False)
    )
    if claimed.rowcount != 1:
        db.rollback()
        db.refresh(execution)
        if execution.status in {"completed", "partially_completed", "blocked", "failed", "cancelled"}:
            return _public_execution(execution)
        raise OrchestrationError("execution_already_running", "This execution is already running.")

    db.refresh(execution)
    _audit(db, user, action="omni.execution_started", execution=execution, details={"workflow_key": execution.workflow_key})
    db.commit()
    context = _execution_context(db, execution, user)
    completed_steps = 0

    for step in execution.plan:
        db.refresh(execution)
        if execution.cancel_requested:
            execution.status = "partially_completed" if completed_steps else "cancelled"
            execution.completed_at = datetime.now(timezone.utc)
            execution.updated_at = execution.completed_at
            _audit(db, user, action="omni.execution_cancelled", execution=execution, details={"completed_steps": completed_steps})
            db.commit()
            return _public_execution(execution)
        step_id = step["step_id"]
        tool_id = step["tool_id"]
        authorization = _step_authorization(db, execution, user, tool_id)
        context["step_authorization"] = authorization
        if authorization.get("artifact_id"):
            context.setdefault("authorization_decisions", []).append(
                {
                    "artifact_id": authorization["artifact_id"],
                    "requested_version": authorization.get("requested_version"),
                    "registered_version": authorization.get("registered_version"),
                    "use": authorization.get("use"),
                    "allowed": authorization["allowed"],
                    "reason": authorization["reason"],
                }
            )
        trace_item = {
            "step_id": step_id,
            "tool_id": tool_id,
            "systems": step["systems"],
            "status": "running",
            "authorization": {
                "allowed": authorization["allowed"],
                "reason": authorization["reason"],
                "role": authorization.get("role"),
                "artifact_id": authorization.get("artifact_id"),
                "requested_version": authorization.get("requested_version"),
                "registered_version": authorization.get("registered_version"),
                "use": authorization.get("use"),
            },
            "output": None,
            "error_code": None,
            "started_at": datetime.now(timezone.utc).isoformat(),
        }
        execution.trace = [*execution.trace, trace_item]
        db.add(execution)
        db.commit()
        if not authorization["allowed"]:
            trace_item.update(
                {
                    "status": "blocked",
                    "error_code": "authorization_denied",
                    "finished_at": datetime.now(timezone.utc).isoformat(),
                }
            )
            execution.trace = [*execution.trace[:-1], trace_item]
            execution.status = "partially_completed" if completed_steps else "blocked"
            break
        try:
            output = _execute_tool(tool_id, context)
        except OrchestrationError as exc:
            trace_item.update(
                {
                    "status": "blocked" if exc.blocked else "failed",
                    "error_code": exc.code,
                    "error": exc.message,
                    "finished_at": datetime.now(timezone.utc).isoformat(),
                }
            )
            execution.trace = [*execution.trace[:-1], trace_item]
            execution.status = (
                "partially_completed"
                if completed_steps
                else "blocked"
                if exc.blocked
                else "failed"
            )
            _audit(
                db,
                user,
                action="omni.step_blocked" if exc.blocked else "omni.step_failed",
                execution=execution,
                details={"tool_id": tool_id, "error_code": exc.code},
            )
            break
        trace_item.update(
            {
                "status": "completed",
                "output": output,
                "finished_at": datetime.now(timezone.utc).isoformat(),
            }
        )
        execution.trace = [*execution.trace[:-1], trace_item]
        execution.workflow_id = context.get("workflow_id") or execution.workflow_id
        completed_steps += 1
        _audit(
            db,
            user,
            action="omni.step_completed",
            execution=execution,
            details={"tool_id": tool_id, "output_references": {
                key: value for key, value in output.items()
                if key.endswith("_id") and isinstance(value, str)
            }},
        )
        db.commit()

    if execution.status == "running":
        execution.status = "completed"
    execution.completed_at = datetime.now(timezone.utc)
    execution.updated_at = execution.completed_at
    _audit(
        db,
        user,
        action="omni.execution_completed" if execution.status == "completed" else "omni.execution_finished",
        execution=execution,
        details={
            "status": execution.status,
            "completed_steps": completed_steps,
            "report_id": context.get("report_id"),
            "workflow_id": context.get("workflow_id"),
        },
    )
    db.commit()
    return _public_execution(execution)


def cancel_execution(db: Session, user: User, execution: OmniExecution) -> dict[str, Any]:
    if execution.status == "queued":
        execution.status = "cancelled"
        execution.completed_at = datetime.now(timezone.utc)
        execution.plan = [{**step, "status": "cancelled"} for step in execution.plan]
    elif execution.status == "running":
        execution.cancel_requested = True
    else:
        raise OrchestrationError("execution_not_cancellable", "Only queued or running executions can be cancelled.")
    execution.updated_at = datetime.now(timezone.utc)
    _audit(
        db,
        user,
        action="omni.execution_cancel_requested",
        execution=execution,
        details={"status": execution.status, "cancel_requested": execution.cancel_requested},
    )
    db.commit()
    return _public_execution(execution)


def public_execution(execution: OmniExecution) -> dict[str, Any]:
    return _public_execution(execution)
