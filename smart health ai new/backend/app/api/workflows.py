"""Role-scoped workflow, task, and OMNI execution-history API."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Literal
import re
import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import or_, update
from sqlalchemy.orm import Session

from app.core.security import require_roles
from app.db.session import get_db
from app.models import (
    AppState,
    AuditLog,
    PatientProfile,
    ResearchProject,
    User,
    WorkflowInstance,
    WorkflowTask,
)
from app.registry_service import RegistryError, authorize_use
from app.workflow_service import (
    PRIORITIES,
    TASK_STATUSES,
    WORKFLOW_STATUSES,
    WORKFLOW_TEMPLATES,
    can_transition_task,
    normalize_role,
    template_available_to_role,
    workflow_status_from_tasks,
)

router = APIRouter(prefix="/workflows", tags=["workflows"])
WORKFLOW_ROLES = ("researcher", "clinician", "admin", "site_admin")
OMNI_SYSTEM_IDS = frozenset(
    {
        "unified-medical-intelligence",
        "evidence-claim-verification",
        "medical-research-intelligence",
        "multimodal-medical-intelligence",
        "longitudinal-patient-intelligence",
        "model-governance-reliability",
        "clinical-workflow-intelligence",
        "cura-mind-orchestration",
    }
)
_RUN_ID = re.compile(r"^[A-Za-z0-9._:-]{1,120}$")


class StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid")


class RelatedReference(StrictModel):
    kind: Literal["evidence_claim", "evidence_source", "report", "omni_execution"]
    id: str = Field(min_length=1, max_length=160)


class WorkflowCreate(StrictModel):
    template_id: str = Field(min_length=1, max_length=100)
    title: str | None = Field(default=None, max_length=240)
    description: str | None = Field(default=None, max_length=4000)
    priority: str = "normal"
    assignee_user_id: str | None = Field(default=None, max_length=64)
    patient_profile_id: str | None = Field(default=None, max_length=64)
    research_project_id: str | None = Field(default=None, max_length=64)
    related_refs: list[RelatedReference] = Field(default_factory=list, max_length=40)
    due_at: datetime | None = None


class WorkflowUpdate(StrictModel):
    expected_revision: int = Field(ge=1)
    title: str | None = Field(default=None, max_length=240)
    description: str | None = Field(default=None, max_length=4000)
    priority: str | None = None
    assignee_user_id: str | None = Field(default=None, max_length=64)
    related_refs: list[RelatedReference] | None = Field(default=None, max_length=40)
    due_at: datetime | None = None


class WorkflowTransition(StrictModel):
    expected_revision: int = Field(ge=1)
    status: Literal["cancelled"]


class TaskCreate(StrictModel):
    expected_revision: int = Field(ge=1)
    title: str = Field(min_length=1, max_length=240)
    description: str | None = Field(default=None, max_length=4000)
    task_type: Literal["research", "clinical_review", "administrative"]
    priority: str = "normal"
    assignee_user_id: str | None = Field(default=None, max_length=64)
    related_refs: list[RelatedReference] = Field(default_factory=list, max_length=40)
    due_at: datetime | None = None


class TaskUpdate(StrictModel):
    expected_revision: int = Field(ge=1)
    status: str | None = None
    priority: str | None = None
    assignee_user_id: str | None = Field(default=None, max_length=64)
    related_refs: list[RelatedReference] | None = Field(default=None, max_length=40)
    due_at: datetime | None = None


class AuthorizationTrace(StrictModel):
    artifact_id: str = Field(min_length=1, max_length=255)
    use: str = Field(min_length=1, max_length=64)
    version: str | None = Field(default=None, max_length=100)
    allowed: bool


class OmniStepTrace(StrictModel):
    tool_id: str = Field(min_length=1, max_length=120)
    status: Literal["ok", "warn", "insufficient-data", "needs-input", "blocked", "error", "cancelled"]
    duration_ms: int = Field(default=0, ge=0, le=600000)
    system_ids: list[str] = Field(default_factory=list, max_length=8)


class OmniExecutionCreate(StrictModel):
    run_id: str = Field(min_length=1, max_length=120)
    status: Literal["completed", "partial", "blocked", "failed", "cancelled"]
    started_at: datetime
    completed_at: datetime | None = None
    system_ids: list[str] = Field(default_factory=list, max_length=8)
    steps: list[OmniStepTrace] = Field(default_factory=list, max_length=40)
    authorization_decisions: list[AuthorizationTrace] = Field(default_factory=list, max_length=40)
    evidence_refs: list[RelatedReference] = Field(default_factory=list, max_length=40)
    report_id: str | None = Field(default=None, max_length=160)
    workflow_id: str | None = Field(default=None, max_length=64)


def _is_admin(user: User) -> bool:
    return normalize_role(user.role) in {"admin", "site_admin"}


def _role_allowed_for_workflow(workflow: WorkflowInstance, user: User) -> bool:
    role = normalize_role(user.role)
    if _is_admin(user):
        return True
    if workflow.workflow_type == "clinical_review":
        return role == "clinician"
    if workflow.workflow_type == "administrative":
        return False
    return role in {"researcher", "clinician"}


def _require_workflow_access(db: Session, workflow_id: str, user: User) -> WorkflowInstance:
    workflow = db.query(WorkflowInstance).filter(WorkflowInstance.id == workflow_id).first()
    if workflow is None:
        raise HTTPException(status_code=404, detail="Workflow not found")
    if not _role_allowed_for_workflow(workflow, user):
        raise HTTPException(status_code=403, detail="Your role cannot access this workflow type")
    if not _is_admin(user) and str(user.id) not in {
        workflow.owner_user_id,
        workflow.assignee_user_id,
    }:
        raise HTTPException(status_code=404, detail="Workflow not found")
    return workflow


def _visible_workflows(db: Session, user: User):
    query = db.query(WorkflowInstance)
    if not _is_admin(user):
        query = query.filter(
            or_(
                WorkflowInstance.owner_user_id == str(user.id),
                WorkflowInstance.assignee_user_id == str(user.id),
            )
        )
        role = normalize_role(user.role)
        if role == "researcher":
            query = query.filter(WorkflowInstance.workflow_type == "research")
        elif role == "clinician":
            query = query.filter(WorkflowInstance.workflow_type != "administrative")
    return query


def _state_workspace(db: Session, user_id: str) -> dict[str, Any]:
    state = db.query(AppState).filter(AppState.user_id == user_id).first()
    payload = state.payload if state and isinstance(state.payload, dict) else {}
    workspace = payload.get("researchWorkspace", {})
    return workspace if isinstance(workspace, dict) else {}


def _record_ids(record: Any, *keys: str) -> set[str]:
    if not isinstance(record, dict):
        return set()
    return {
        str(record[key])
        for key in ("id", *keys)
        if record.get(key) is not None and str(record[key])
    }


def _workspace_reference_options(workspace: dict[str, Any]) -> list[dict[str, str]]:
    options: list[dict[str, str]] = []
    collections = (
        ("evidence_claim", "evidenceClaims", ("claimId",), ("claimText", "title")),
        ("evidence_source", "evidenceSources", ("sourceId",), ("title", "reference")),
        ("report", "reports", ("reportId",), ("title", "reportType")),
    )
    for kind, collection, id_keys, label_keys in collections:
        records = workspace.get(collection)
        if not isinstance(records, list):
            continue
        for record in records:
            ids = _record_ids(record, *id_keys)
            if not ids:
                continue
            ref_id = sorted(ids)[0]
            label = next(
                (
                    str(record[key]).strip()
                    for key in label_keys
                    if record.get(key) and str(record[key]).strip()
                ),
                ref_id,
            )
            options.append({"kind": kind, "id": ref_id, "label": label[:240]})
    return options


def _validate_references(
    db: Session,
    user: User,
    refs: list[RelatedReference] | list[dict[str, str]],
) -> list[dict[str, str]]:
    workspace = _state_workspace(db, str(user.id))
    available = {(item["kind"], item["id"]) for item in _workspace_reference_options(workspace)}
    normalized = []
    seen = set()
    for ref in refs:
        kind = ref.kind if isinstance(ref, RelatedReference) else ref["kind"]
        ref_id = ref.id if isinstance(ref, RelatedReference) else ref["id"]
        key = (kind, ref_id)
        if key in seen:
            continue
        if kind == "omni_execution":
            exists = (
                db.query(AuditLog.id)
                .filter(
                    AuditLog.actor_id == str(user.id),
                    AuditLog.resource_type == "omni_execution",
                    AuditLog.resource_id == ref_id,
                    AuditLog.action == "omni.execution_recorded",
                )
                .first()
                is not None
            )
        else:
            exists = key in available
        if not exists:
            raise HTTPException(
                status_code=422,
                detail=f"Related reference is not present in your authorized workspace: {kind}:{ref_id}",
            )
        seen.add(key)
        normalized.append({"kind": kind, "id": ref_id})
    return normalized


def _validate_profile_scope(db: Session, user: User, profile_id: str | None) -> str | None:
    if not profile_id:
        return None
    profile = (
        db.query(PatientProfile)
        .filter(PatientProfile.id == profile_id, PatientProfile.is_deleted.is_(False))
        .first()
    )
    if profile is None or (
        profile.user_id != str(user.id) and not _is_admin(user)
    ):
        raise HTTPException(status_code=404, detail="Patient profile is not available to this account")
    return profile.id


def _validate_project_scope(db: Session, user: User, project_id: str | None) -> str | None:
    if not project_id:
        return None
    project = db.query(ResearchProject).filter(ResearchProject.id == project_id).first()
    if project is None or (
        project.principal_investigator_id != str(user.id) and not _is_admin(user)
    ):
        raise HTTPException(status_code=404, detail="Research project is not available to this account")
    return project.id


def _validate_assignee(
    db: Session,
    actor: User,
    assignee_id: str | None,
    task_type: str | None = None,
) -> str | None:
    if assignee_id is None:
        if not _is_admin(actor):
            raise HTTPException(status_code=403, detail="Only administrators can leave work unassigned")
        return None
    if assignee_id == str(actor.id):
        assignee = actor
    else:
        if not _is_admin(actor):
            raise HTTPException(status_code=403, detail="Only administrators can assign work to another account")
        assignee = db.query(User).filter(User.id == assignee_id, User.is_active.is_(True)).first()
        if assignee is None:
            raise HTTPException(status_code=404, detail="Assignee is not an active account")
    role = normalize_role(assignee.role)
    if task_type == "clinical_review" and role not in {"clinician", "admin", "site_admin"}:
        raise HTTPException(status_code=422, detail="Clinical review tasks must be assigned to a clinician or administrator")
    if task_type == "administrative" and role not in {"admin", "site_admin"}:
        raise HTTPException(status_code=422, detail="Administrative tasks must be assigned to an administrator")
    if task_type == "research" and role not in {"researcher", "clinician", "admin", "site_admin"}:
        raise HTTPException(status_code=422, detail="Research tasks must be assigned to an authorized research role")
    return assignee_id


def _audit(
    db: Session,
    user: User,
    *,
    action: str,
    resource_type: str,
    resource_id: str,
    details: dict[str, Any],
) -> None:
    db.add(
        AuditLog(
            actor_id=str(user.id),
            actor_type="user",
            action=action,
            resource_type=resource_type,
            resource_id=resource_id,
            details=details,
        )
    )


def _safe_audit_changes(changes: dict[str, Any]) -> dict[str, Any]:
    return {
        key: value.isoformat() if isinstance(value, datetime) else value
        for key, value in changes.items()
        if key not in {"title", "description"}
    }


def _task_payload(task: WorkflowTask, workflow: WorkflowInstance, user: User) -> dict[str, Any]:
    role = normalize_role(user.role)
    is_admin = _is_admin(user)
    return {
        "id": task.id,
        "workflow_id": task.workflow_id,
        "title": task.title,
        "description": task.description,
        "task_type": task.task_type,
        "status": task.status,
        "priority": task.priority,
        "owner_user_id": task.owner_user_id,
        "assignee_user_id": task.assignee_user_id,
        "related_refs": task.related_refs or [],
        "due_at": task.due_at.isoformat() if task.due_at else None,
        "revision": task.revision,
        "created_at": task.created_at.isoformat(),
        "updated_at": task.updated_at.isoformat(),
        "permissions": {
            "can_update": (
                workflow.status not in {"completed", "cancelled"}
                and (is_admin or task.assignee_user_id == str(user.id))
            ),
            "can_review": (
                task.status == "submitted"
                and can_transition_task(task.task_type, task.status, "approved", role)
                and (is_admin or task.assignee_user_id == str(user.id))
            ),
            "can_assign": is_admin,
        },
    }


def _workflow_payload(db: Session, workflow: WorkflowInstance, user: User) -> dict[str, Any]:
    tasks = (
        db.query(WorkflowTask)
        .filter(WorkflowTask.workflow_id == workflow.id)
        .order_by(WorkflowTask.created_at, WorkflowTask.id)
        .all()
    )
    profile_id = workflow.patient_profile_id
    if profile_id and not _is_admin(user):
        profile = db.query(PatientProfile).filter(PatientProfile.id == profile_id).first()
        if profile is None or profile.user_id != str(user.id):
            profile_id = None
    role = normalize_role(user.role)
    is_admin = _is_admin(user)
    return {
        "id": workflow.id,
        "template_id": workflow.template_id,
        "template_version": workflow.template_version,
        "title": workflow.title,
        "description": workflow.description,
        "workflow_type": workflow.workflow_type,
        "status": workflow.status,
        "priority": workflow.priority,
        "owner_user_id": workflow.owner_user_id,
        "assignee_user_id": workflow.assignee_user_id,
        "patient_profile_id": profile_id,
        "research_project_id": workflow.research_project_id,
        "related_refs": workflow.related_refs or [],
        "due_at": workflow.due_at.isoformat() if workflow.due_at else None,
        "revision": workflow.revision,
        "created_at": workflow.created_at.isoformat(),
        "updated_at": workflow.updated_at.isoformat(),
        "tasks": [_task_payload(task, workflow, user) for task in tasks],
        "permissions": {
            "can_manage": is_admin or workflow.owner_user_id == str(user.id),
            "can_cancel": (
                workflow.status not in {"completed", "cancelled"}
                and (is_admin or workflow.owner_user_id == str(user.id))
            ),
            "can_view_patient_context": profile_id is not None,
            "can_assign": is_admin,
            "role": role,
        },
    }


def _check_revision(current: int, expected: int, resource: str) -> None:
    if current != expected:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "message": f"{resource} changed since it was loaded; reload before retrying.",
                "current_revision": current,
            },
        )


def _atomic_update(db: Session, model, resource_id: str, expected_revision: int, values: dict[str, Any], resource: str):
    result = db.execute(
        update(model)
        .where(model.id == resource_id, model.revision == expected_revision)
        .values(**values, revision=expected_revision + 1, updated_at=datetime.now(timezone.utc))
    )
    if result.rowcount != 1:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"{resource} changed during this update; reload before retrying.",
        )


@router.get("/context", summary="Get caller-owned workflow context and templates")
def workflow_context(
    current_user: User = Depends(require_roles(*WORKFLOW_ROLES)),
    db: Session = Depends(get_db),
):
    role = normalize_role(current_user.role)
    profiles = (
        db.query(PatientProfile)
        .filter(
            PatientProfile.user_id == str(current_user.id),
            PatientProfile.is_deleted.is_(False),
        )
        .order_by(PatientProfile.created_at)
        .all()
    )
    projects = (
        db.query(ResearchProject)
        .filter(ResearchProject.principal_investigator_id == str(current_user.id))
        .order_by(ResearchProject.created_at)
        .all()
    )
    workspace = _state_workspace(db, str(current_user.id))
    return {
        "templates": [
            {
                "id": template["id"],
                "version": template["version"],
                "title": template["title"],
                "description": template["description"],
                "workflow_type": template["workflow_type"],
                "task_count": len(template["tasks"]),
                "allowed": template_available_to_role(template, role),
            }
            for template in WORKFLOW_TEMPLATES
        ],
        "patient_profiles": [
            {
                "id": profile.id,
                "profile_type": profile.profile_type.value
                if hasattr(profile.profile_type, "value")
                else str(profile.profile_type),
            }
            for profile in profiles
        ],
        "research_projects": [{"id": project.id, "name": project.name} for project in projects],
        "related_refs": _workspace_reference_options(workspace),
        "role": role,
    }


@router.get("/omni-executions", summary="List caller-visible OMNI execution traces")
def list_omni_executions(
    limit: int = Query(default=50, ge=1, le=100),
    current_user: User = Depends(require_roles(*WORKFLOW_ROLES)),
    db: Session = Depends(get_db),
):
    query = db.query(AuditLog).filter(
        AuditLog.resource_type == "omni_execution",
        AuditLog.action == "omni.execution_recorded",
    )
    if not _is_admin(current_user):
        query = query.filter(AuditLog.actor_id == str(current_user.id))
    events = query.order_by(AuditLog.created_at.desc()).limit(limit).all()
    return {
        "executions": [
            {
                "run_id": event.resource_id,
                "actor_user_id": event.actor_id,
                "created_at": event.created_at.isoformat(),
                **(event.details or {}),
            }
            for event in events
        ]
    }


@router.post(
    "/omni-executions",
    status_code=status.HTTP_201_CREATED,
    summary="Persist a privacy-minimized OMNI execution trace",
)
def record_omni_execution(
    payload: OmniExecutionCreate,
    current_user: User = Depends(require_roles(*WORKFLOW_ROLES)),
    db: Session = Depends(get_db),
):
    if not _RUN_ID.fullmatch(payload.run_id):
        raise HTTPException(status_code=422, detail="run_id contains unsupported characters")
    unknown_systems = set(payload.system_ids) - OMNI_SYSTEM_IDS
    if unknown_systems:
        raise HTTPException(status_code=422, detail=f"Unknown system id(s): {', '.join(sorted(unknown_systems))}")
    for step in payload.steps:
        if set(step.system_ids) - OMNI_SYSTEM_IDS:
            raise HTTPException(status_code=422, detail=f"Unknown system id in step {step.tool_id}")

    if payload.workflow_id:
        _require_workflow_access(db, payload.workflow_id, current_user)
    related_refs = _validate_references(db, current_user, payload.evidence_refs)
    if payload.report_id:
        available_reports = {
            (item["kind"], item["id"])
            for item in _workspace_reference_options(
                _state_workspace(db, str(current_user.id))
            )
        }
        if ("report", payload.report_id) not in available_reports:
            raise HTTPException(
                status_code=422,
                detail="Report reference is not present in your authorized workspace",
            )

    duplicate = (
        db.query(AuditLog.id)
        .filter(
            AuditLog.actor_id == str(current_user.id),
            AuditLog.resource_type == "omni_execution",
            AuditLog.resource_id == payload.run_id,
            AuditLog.action == "omni.execution_recorded",
        )
        .first()
    )
    if duplicate:
        raise HTTPException(status_code=409, detail="This OMNI execution has already been recorded")

    server_decisions = []
    for reported in payload.authorization_decisions:
        try:
            decision = authorize_use(
                db,
                artifact_id=reported.artifact_id,
                use=reported.use,
                actor=current_user,
                version=reported.version,
            )
        except RegistryError as exc:
            raise HTTPException(status_code=422, detail=str(exc)) from exc
        server_decisions.append(
            {
                "artifact_id": reported.artifact_id,
                "use": reported.use,
                "reported_version": reported.version,
                "registered_version": (decision.get("entry") or {}).get("version"),
                "reported_allowed": reported.allowed,
                "server_allowed_at_recording": decision["allowed"],
                "server_reason": decision["reason"],
                "version_consistent": (
                    reported.version is None
                    or reported.version == (decision.get("entry") or {}).get("version")
                ),
            }
        )

    details = {
        "status": payload.status,
        "started_at": payload.started_at.isoformat(),
        "completed_at": payload.completed_at.isoformat() if payload.completed_at else None,
        "system_ids": list(dict.fromkeys(payload.system_ids)),
        "steps": [step.model_dump() for step in payload.steps],
        "authorization_decisions": server_decisions,
        "evidence_refs": related_refs,
        "report_id": payload.report_id,
        "workflow_id": payload.workflow_id,
        "prompt_persisted": False,
        "patient_values_persisted": False,
    }
    _audit(
        db,
        current_user,
        action="omni.execution_recorded",
        resource_type="omni_execution",
        resource_id=payload.run_id,
        details=details,
    )
    if payload.workflow_id:
        _audit(
            db,
            current_user,
            action="workflow.omni_execution_linked",
            resource_type="workflow",
            resource_id=payload.workflow_id,
            details={"run_id": payload.run_id, "status": payload.status},
        )
    db.commit()
    return {"run_id": payload.run_id, **details}


@router.get("", summary="List visible workflow instances")
def list_workflows(
    q: str | None = Query(default=None, max_length=120),
    workflow_status: str | None = Query(default=None, alias="status"),
    workflow_type: str | None = Query(default=None),
    limit: int = Query(default=50, ge=1, le=100),
    offset: int = Query(default=0, ge=0, le=10000),
    current_user: User = Depends(require_roles(*WORKFLOW_ROLES)),
    db: Session = Depends(get_db),
):
    if workflow_status and workflow_status not in WORKFLOW_STATUSES:
        raise HTTPException(status_code=422, detail="Invalid workflow status filter")
    if workflow_type and workflow_type not in {"research", "clinical_review", "administrative"}:
        raise HTTPException(status_code=422, detail="Invalid workflow type filter")
    query = _visible_workflows(db, current_user)
    if workflow_status:
        query = query.filter(WorkflowInstance.status == workflow_status)
    if workflow_type:
        query = query.filter(WorkflowInstance.workflow_type == workflow_type)
    if q and q.strip():
        term = f"%{q.strip()}%"
        query = query.filter(
            or_(
                WorkflowInstance.title.ilike(term),
                WorkflowInstance.description.ilike(term),
                WorkflowInstance.id.ilike(term),
            )
        )
    total = query.count()
    workflows = (
        query.order_by(WorkflowInstance.updated_at.desc())
        .offset(offset)
        .limit(limit)
        .all()
    )
    return {
        "count": total,
        "workflows": [_workflow_payload(db, item, current_user) for item in workflows],
    }


@router.post("", status_code=status.HTTP_201_CREATED, summary="Create a workflow from a registered template")
def create_workflow(
    payload: WorkflowCreate,
    current_user: User = Depends(require_roles(*WORKFLOW_ROLES)),
    db: Session = Depends(get_db),
):
    from app.workflow_service import get_template

    template = get_template(payload.template_id)
    if template is None:
        raise HTTPException(status_code=422, detail="Unknown workflow template")
    if not template_available_to_role(template, current_user.role):
        raise HTTPException(status_code=403, detail="Your role cannot create this workflow type")
    if payload.priority not in PRIORITIES:
        raise HTTPException(status_code=422, detail="Invalid workflow priority")
    if payload.title is not None and not payload.title.strip():
        raise HTTPException(status_code=422, detail="Workflow title cannot be empty")

    patient_profile_id = _validate_profile_scope(db, current_user, payload.patient_profile_id)
    research_project_id = _validate_project_scope(db, current_user, payload.research_project_id)
    related_refs = _validate_references(db, current_user, payload.related_refs)
    assignee_id = _validate_assignee(
        db,
        current_user,
        payload.assignee_user_id or str(current_user.id),
        template["workflow_type"],
    )
    now = datetime.now(timezone.utc)
    workflow = WorkflowInstance(
        id=str(uuid.uuid4()),
        template_id=template["id"],
        template_version=template["version"],
        title=(payload.title or template["title"]).strip(),
        description=payload.description or template["description"],
        workflow_type=template["workflow_type"],
        status="active",
        priority=payload.priority,
        owner_user_id=str(current_user.id),
        assignee_user_id=assignee_id,
        patient_profile_id=patient_profile_id,
        research_project_id=research_project_id,
        related_refs=related_refs,
        due_at=payload.due_at,
        revision=1,
        created_at=now,
        updated_at=now,
    )
    db.add(workflow)
    tasks = []
    for definition in template["tasks"]:
        task = WorkflowTask(
            id=str(uuid.uuid4()),
            workflow_id=workflow.id,
            title=definition["title"],
            description=definition["description"],
            task_type=definition["task_type"],
            status="open",
            priority=payload.priority,
            owner_user_id=str(current_user.id),
            assignee_user_id=assignee_id,
            related_refs=[],
            due_at=payload.due_at,
            revision=1,
            created_at=now,
            updated_at=now,
        )
        tasks.append(task)
        db.add(task)
    _audit(
        db,
        current_user,
        action="workflow.created",
        resource_type="workflow",
        resource_id=workflow.id,
        details={
            "template_id": workflow.template_id,
            "workflow_type": workflow.workflow_type,
            "task_ids": [task.id for task in tasks],
            "related_refs": related_refs,
            "priority": workflow.priority,
            "assignee_user_id": workflow.assignee_user_id,
            "due_at": workflow.due_at.isoformat() if workflow.due_at else None,
        },
    )
    db.commit()
    db.refresh(workflow)
    return _workflow_payload(db, workflow, current_user)


@router.get("/{workflow_id}/history", summary="Read authorized workflow and task audit history")
def workflow_history(
    workflow_id: str,
    current_user: User = Depends(require_roles(*WORKFLOW_ROLES)),
    db: Session = Depends(get_db),
):
    workflow = _require_workflow_access(db, workflow_id, current_user)
    task_ids = [
        task_id
        for (task_id,) in db.query(WorkflowTask.id)
        .filter(WorkflowTask.workflow_id == workflow.id)
        .all()
    ]
    resource_ids = [workflow.id, *task_ids]
    events = (
        db.query(AuditLog)
        .filter(
            AuditLog.resource_id.in_(resource_ids),
            AuditLog.resource_type.in_(["workflow", "workflow_task"]),
        )
        .order_by(AuditLog.created_at.desc())
        .limit(200)
        .all()
    )
    return {
        "history": [
            {
                "id": event.id,
                "action": event.action,
                "resource_type": event.resource_type,
                "resource_id": event.resource_id,
                "actor_user_id": event.actor_id,
                "created_at": event.created_at.isoformat(),
                "details": event.details or {},
            }
            for event in events
        ]
    }


@router.get("/{workflow_id}", summary="Read an authorized workflow instance")
def read_workflow(
    workflow_id: str,
    current_user: User = Depends(require_roles(*WORKFLOW_ROLES)),
    db: Session = Depends(get_db),
):
    workflow = _require_workflow_access(db, workflow_id, current_user)
    return _workflow_payload(db, workflow, current_user)


@router.post(
    "/{workflow_id}/tasks",
    status_code=status.HTTP_201_CREATED,
    summary="Create a task within an active workflow",
)
def create_workflow_task(
    workflow_id: str,
    payload: TaskCreate,
    current_user: User = Depends(require_roles(*WORKFLOW_ROLES)),
    db: Session = Depends(get_db),
):
    workflow = _require_workflow_access(db, workflow_id, current_user)
    if not _is_admin(current_user) and workflow.owner_user_id != str(current_user.id):
        raise HTTPException(status_code=403, detail="Only the workflow owner or an administrator can create tasks")
    if workflow.status in {"completed", "cancelled"}:
        raise HTTPException(status_code=409, detail="Tasks cannot be added to a closed workflow")
    _check_revision(workflow.revision, payload.expected_revision, "Workflow")
    if payload.task_type != workflow.workflow_type:
        raise HTTPException(status_code=422, detail="Task type must match the workflow's review category")
    if not payload.title.strip():
        raise HTTPException(status_code=422, detail="Task title cannot be empty")
    if payload.priority not in PRIORITIES:
        raise HTTPException(status_code=422, detail="Invalid task priority")

    requested_assignee = payload.assignee_user_id
    if requested_assignee is None:
        requested_assignee = (
            workflow.assignee_user_id
            if _is_admin(current_user)
            else str(current_user.id)
        )
    assignee_id = _validate_assignee(
        db,
        current_user,
        requested_assignee,
        payload.task_type,
    )
    related_refs = _validate_references(db, current_user, payload.related_refs)
    now = datetime.now(timezone.utc)
    task = WorkflowTask(
        id=str(uuid.uuid4()),
        workflow_id=workflow.id,
        title=payload.title.strip(),
        description=payload.description,
        task_type=payload.task_type,
        status="open",
        priority=payload.priority,
        owner_user_id=workflow.owner_user_id,
        assignee_user_id=assignee_id,
        related_refs=related_refs,
        due_at=payload.due_at,
        revision=1,
        created_at=now,
        updated_at=now,
    )
    db.add(task)
    _atomic_update(
        db,
        WorkflowInstance,
        workflow.id,
        payload.expected_revision,
        {"status": workflow.status},
        "Workflow",
    )
    _audit(
        db,
        current_user,
        action="workflow.task_created",
        resource_type="workflow_task",
        resource_id=task.id,
        details={
            "workflow_id": workflow.id,
            "task_type": task.task_type,
            "priority": task.priority,
            "assignee_user_id": task.assignee_user_id,
            "related_refs": related_refs,
            "due_at": task.due_at.isoformat() if task.due_at else None,
            "workflow_revision": payload.expected_revision + 1,
        },
    )
    db.commit()
    db.refresh(task)
    return _task_payload(task, workflow, current_user)


@router.patch("/{workflow_id}", summary="Update workflow metadata using revision checks")
def update_workflow(
    workflow_id: str,
    payload: WorkflowUpdate,
    current_user: User = Depends(require_roles(*WORKFLOW_ROLES)),
    db: Session = Depends(get_db),
):
    workflow = _require_workflow_access(db, workflow_id, current_user)
    if not _is_admin(current_user) and workflow.owner_user_id != str(current_user.id):
        raise HTTPException(status_code=403, detail="Only the workflow owner or an administrator can edit workflow metadata")
    if workflow.status in {"completed", "cancelled"}:
        raise HTTPException(status_code=409, detail="A closed workflow cannot be edited")
    _check_revision(workflow.revision, payload.expected_revision, "Workflow")
    changes = payload.model_dump(exclude={"expected_revision"}, exclude_unset=True)
    if changes.get("priority") is None:
        changes.pop("priority", None)
    if changes.get("related_refs") is None:
        changes.pop("related_refs", None)
    if not changes:
        raise HTTPException(status_code=422, detail="At least one workflow field must be updated")
    if changes.get("priority") is not None and changes["priority"] not in PRIORITIES:
        raise HTTPException(status_code=422, detail="Invalid workflow priority")
    if "title" in changes:
        if changes["title"] is None or not changes["title"].strip():
            raise HTTPException(status_code=422, detail="Workflow title cannot be empty")
        changes["title"] = changes["title"].strip()
    if "assignee_user_id" in changes:
        changes["assignee_user_id"] = _validate_assignee(
            db,
            current_user,
            changes["assignee_user_id"],
            workflow.workflow_type,
        )
    if "related_refs" in changes and changes["related_refs"] is not None:
        changes["related_refs"] = _validate_references(db, current_user, changes["related_refs"])
    if "due_at" in changes and changes["due_at"] is not None:
        changes["due_at"] = changes["due_at"]
    _atomic_update(db, WorkflowInstance, workflow.id, payload.expected_revision, changes, "Workflow")
    _audit(
        db,
        current_user,
        action="workflow.updated",
        resource_type="workflow",
        resource_id=workflow.id,
        details={
            "changed_fields": sorted(changes),
            "changes": _safe_audit_changes(changes),
            "revision": payload.expected_revision + 1,
        },
    )
    db.commit()
    db.refresh(workflow)
    return _workflow_payload(db, workflow, current_user)


@router.post("/{workflow_id}/transition", summary="Cancel an active workflow")
def transition_workflow(
    workflow_id: str,
    payload: WorkflowTransition,
    current_user: User = Depends(require_roles(*WORKFLOW_ROLES)),
    db: Session = Depends(get_db),
):
    workflow = _require_workflow_access(db, workflow_id, current_user)
    if not _is_admin(current_user) and workflow.owner_user_id != str(current_user.id):
        raise HTTPException(status_code=403, detail="Only the workflow owner or an administrator can cancel it")
    if workflow.status in {"completed", "cancelled"}:
        raise HTTPException(status_code=409, detail="Workflow is already closed")
    _check_revision(workflow.revision, payload.expected_revision, "Workflow")
    previous_status = workflow.status
    _atomic_update(
        db,
        WorkflowInstance,
        workflow.id,
        payload.expected_revision,
        {"status": "cancelled"},
        "Workflow",
    )
    tasks = (
        db.query(WorkflowTask)
        .filter(WorkflowTask.workflow_id == workflow.id)
        .all()
    )
    for task in tasks:
        if task.status in {"approved", "cancelled"}:
            continue
        previous_task_status = task.status
        _atomic_update(
            db,
            WorkflowTask,
            task.id,
            task.revision,
            {"status": "cancelled"},
            "Task",
        )
        _audit(
            db,
            current_user,
            action="workflow.task_cancelled",
            resource_type="workflow_task",
            resource_id=task.id,
            details={
                "workflow_id": workflow.id,
                "from_status": previous_task_status,
                "to_status": "cancelled",
                "reason": "parent_workflow_cancelled",
            },
        )
    _audit(
        db,
        current_user,
        action="workflow.cancelled",
        resource_type="workflow",
        resource_id=workflow.id,
        details={"from_status": previous_status, "to_status": "cancelled"},
    )
    db.commit()
    db.refresh(workflow)
    return _workflow_payload(db, workflow, current_user)


@router.patch("/{workflow_id}/tasks/{task_id}", summary="Update or review an assigned workflow task")
def update_workflow_task(
    workflow_id: str,
    task_id: str,
    payload: TaskUpdate,
    current_user: User = Depends(require_roles(*WORKFLOW_ROLES)),
    db: Session = Depends(get_db),
):
    workflow = _require_workflow_access(db, workflow_id, current_user)
    if workflow.status in {"completed", "cancelled"}:
        raise HTTPException(status_code=409, detail="Tasks in a closed workflow cannot be changed")
    task = (
        db.query(WorkflowTask)
        .filter(WorkflowTask.id == task_id, WorkflowTask.workflow_id == workflow.id)
        .first()
    )
    if task is None:
        raise HTTPException(status_code=404, detail="Workflow task not found")
    if task.status in {"approved", "cancelled"}:
        raise HTTPException(status_code=409, detail="A finalized task cannot be changed")
    if not _is_admin(current_user) and task.assignee_user_id != str(current_user.id):
        raise HTTPException(status_code=403, detail="Only the assignee or an administrator can update this task")
    _check_revision(task.revision, payload.expected_revision, "Task")
    changes = payload.model_dump(exclude={"expected_revision"}, exclude_unset=True)
    if changes.get("status") is None:
        changes.pop("status", None)
    if changes.get("priority") is None:
        changes.pop("priority", None)
    if changes.get("related_refs") is None:
        changes.pop("related_refs", None)
    if not changes:
        raise HTTPException(status_code=422, detail="At least one task field must be updated")
    if changes.get("priority") is not None and changes["priority"] not in PRIORITIES:
        raise HTTPException(status_code=422, detail="Invalid task priority")
    next_status = changes.get("status")
    if next_status is not None:
        if next_status not in TASK_STATUSES or not can_transition_task(
            task.task_type,
            task.status,
            next_status,
            current_user.role,
        ):
            raise HTTPException(
                status_code=422,
                detail=f"Role or lifecycle does not permit task transition {task.status} -> {next_status}",
            )
    if "assignee_user_id" in changes:
        changes["assignee_user_id"] = _validate_assignee(
            db,
            current_user,
            changes["assignee_user_id"],
            task.task_type,
        )
    if "related_refs" in changes and changes["related_refs"] is not None:
        changes["related_refs"] = _validate_references(db, current_user, changes["related_refs"])
    previous_task_status = task.status
    _atomic_update(db, WorkflowTask, task.id, payload.expected_revision, changes, "Task")

    db.expire_all()
    task_statuses = [
        row[0]
        for row in db.query(WorkflowTask.status)
        .filter(WorkflowTask.workflow_id == workflow.id)
        .all()
    ]
    refreshed_workflow = db.query(WorkflowInstance).filter(WorkflowInstance.id == workflow.id).first()
    previous_workflow_status = refreshed_workflow.status
    next_workflow_status = workflow_status_from_tasks(previous_workflow_status, task_statuses)
    _atomic_update(
        db,
        WorkflowInstance,
        workflow.id,
        refreshed_workflow.revision,
        {"status": next_workflow_status},
        "Workflow",
    )
    _audit(
        db,
        current_user,
        action="workflow.task_updated",
        resource_type="workflow_task",
        resource_id=task.id,
        details={
            "workflow_id": workflow.id,
            "from_status": previous_task_status,
            "to_status": next_status or previous_task_status,
            "changed_fields": sorted(changes),
            "changes": _safe_audit_changes(changes),
            "task_revision": payload.expected_revision + 1,
            "previous_workflow_status": previous_workflow_status,
            "workflow_status": next_workflow_status,
        },
    )
    db.commit()
    db.expire_all()
    workflow = db.query(WorkflowInstance).filter(WorkflowInstance.id == workflow_id).first()
    return _workflow_payload(db, workflow, current_user)
