"""Backend-controlled OMNI plans, tool execution, and integration status."""

from __future__ import annotations

from typing import Any, Literal

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy.orm import Session

from app.core.security import require_roles
from app.db.session import get_db
from app.integration_registry import SYSTEM_INTEGRATIONS
from app.models import OmniExecution, User
from app.orchestration_service import (
    EXECUTABLE_PLANS,
    TOOL_CATALOG,
    OrchestrationError,
    cancel_execution,
    create_execution,
    create_plan,
    public_execution,
    run_execution,
    validate_parameters,
)
from app.workflow_service import normalize_role

router = APIRouter(prefix="/orchestration", tags=["server-orchestration"])
EXECUTION_ROLES = ("researcher", "clinician", "admin", "site_admin")


class StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid")


class ExecutionRequest(StrictModel):
    workflow_key: Literal[
        "patient_timeline_report",
        "research_evidence_report",
        "model_evaluation_review",
        "workflow_task_report",
    ]
    parameters: dict[str, Any]
    idempotency_key: str = Field(min_length=1, max_length=120)


def _http_error(error: OrchestrationError) -> HTTPException:
    if error.code == "workflow_forbidden":
        code = status.HTTP_403_FORBIDDEN
    elif error.code in {"profile_not_found", "workflow_not_found", "task_not_found"}:
        code = status.HTTP_404_NOT_FOUND
    elif error.code in {"idempotency_conflict", "workspace_conflict", "execution_already_running", "execution_not_cancellable", "workflow_closed"}:
        code = status.HTTP_409_CONFLICT
    else:
        code = 422
    return HTTPException(status_code=code, detail={"code": error.code, "message": error.message})


def _owned_execution(db: Session, execution_id: str, user: User) -> OmniExecution:
    execution = db.query(OmniExecution).filter(OmniExecution.id == execution_id).first()
    if execution is None:
        raise HTTPException(status_code=404, detail="Execution not found.")
    if normalize_role(user.role) not in {"admin", "site_admin"} and execution.owner_user_id != str(user.id):
        raise HTTPException(status_code=404, detail="Execution not found.")
    return execution


@router.get("/integrations", summary="Read the verified eight-system integration registry")
def read_integrations(
    current_user: User = Depends(require_roles(*EXECUTION_ROLES)),
):
    return {"systems": list(SYSTEM_INTEGRATIONS)}


@router.get("/tools", summary="Read the server-owned OMNI tool catalog")
def read_tool_catalog(
    current_user: User = Depends(require_roles(*EXECUTION_ROLES)),
):
    return {
        "plans": [
            {"workflow_key": key, "steps": create_plan(key)}
            for key in EXECUTABLE_PLANS
        ],
        "tools": [
            {"tool_id": tool_id, **details}
            for tool_id, details in TOOL_CATALOG.items()
        ],
        "execution_states": [
            "queued",
            "running",
            "completed",
            "failed",
            "blocked",
            "cancelled",
            "partially_completed",
        ],
    }


@router.post(
    "/executions",
    status_code=status.HTTP_202_ACCEPTED,
    summary="Queue a fixed server-owned OMNI execution plan",
)
def queue_execution(
    payload: ExecutionRequest,
    response: Response,
    current_user: User = Depends(require_roles(*EXECUTION_ROLES)),
    db: Session = Depends(get_db),
):
    try:
        validate_parameters(payload.workflow_key, payload.parameters)
        execution, created = create_execution(
            db,
            current_user,
            workflow_key=payload.workflow_key,
            parameters=payload.parameters,
            idempotency_key=payload.idempotency_key,
        )
    except OrchestrationError as exc:
        raise _http_error(exc) from exc
    response.status_code = status.HTTP_202_ACCEPTED if created else status.HTTP_200_OK
    return {"created": created, **public_execution(execution)}


@router.get("/executions", summary="List caller-visible server executions")
def list_executions(
    limit: int = Query(default=50, ge=1, le=100),
    current_user: User = Depends(require_roles(*EXECUTION_ROLES)),
    db: Session = Depends(get_db),
):
    query = db.query(OmniExecution)
    if normalize_role(current_user.role) not in {"admin", "site_admin"}:
        query = query.filter(OmniExecution.owner_user_id == str(current_user.id))
    executions = query.order_by(OmniExecution.created_at.desc()).limit(limit).all()
    return {"executions": [public_execution(item) for item in executions]}


@router.get("/executions/{execution_id}", summary="Read an owned server execution")
def read_execution(
    execution_id: str,
    current_user: User = Depends(require_roles(*EXECUTION_ROLES)),
    db: Session = Depends(get_db),
):
    return public_execution(_owned_execution(db, execution_id, current_user))


@router.post("/executions/{execution_id}/run", summary="Execute the server-owned plan")
def start_execution(
    execution_id: str,
    current_user: User = Depends(require_roles(*EXECUTION_ROLES)),
    db: Session = Depends(get_db),
):
    execution = _owned_execution(db, execution_id, current_user)
    try:
        return run_execution(db, current_user, execution)
    except OrchestrationError as exc:
        raise _http_error(exc) from exc


@router.post("/executions/{execution_id}/cancel", summary="Cancel a queued or running server execution")
def stop_execution(
    execution_id: str,
    current_user: User = Depends(require_roles(*EXECUTION_ROLES)),
    db: Session = Depends(get_db),
):
    execution = _owned_execution(db, execution_id, current_user)
    try:
        return cancel_execution(db, current_user, execution)
    except OrchestrationError as exc:
        raise _http_error(exc) from exc
