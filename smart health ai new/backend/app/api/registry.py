"""Persisted model/dataset registry API and point-of-use authorization."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.security import get_current_active_user, require_roles
from app.db.session import get_db
from app.models import AuditLog, RegistryEntry, User
from app.registry_service import (
    REGISTRY_SCHEMA_VERSION,
    RegistryError,
    authorize_use,
    entry_to_dict,
    get_entry,
    list_entries,
)

router = APIRouter(prefix="/registry", tags=["registry"])

VALID_STATUSES = {
    "research_benchmark",
    "demo_only",
    "deprecated",
    "retired",
    "validated",
    "cleared",
}
VALID_CLINICAL_USE = {"prohibited", "research_only", "cleared"}


class RegistryCreate(BaseModel):
    artifact_id: str = Field(min_length=1, max_length=255)
    name: str = Field(min_length=1, max_length=255)
    version: str = Field(min_length=1, max_length=100)
    status: str = "research_benchmark"
    clinical_use: str = "prohibited"
    task: str | None = None
    intended_use: str | None = None
    prohibited_use: str | None = None
    dataset_name: str | None = None
    dataset_sha256: str | None = Field(default=None, max_length=64)
    metrics: dict[str, Any] | None = None
    validation: dict[str, Any] | None = None
    limitations: list[str] | None = None
    evidence: list[dict[str, Any]] | None = None
    artifacts: list[dict[str, Any]] | None = None
    governance: dict[str, Any] | None = None
    is_stale: bool = False


class AuthorizeRequest(BaseModel):
    artifact_id: str
    use: str
    version: str | None = None
    dataset_sha256: str | None = None


class RegistryLifecycleUpdate(BaseModel):
    status: str | None = None
    clinical_use: str | None = None
    review_note: str = Field(min_length=1, max_length=2000)


@router.get("", summary="List persisted registry entries")
async def list_registry(
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    entries = list_entries(db)
    return {
        "schema_version": REGISTRY_SCHEMA_VERSION,
        "count": len(entries),
        "entries": [entry_to_dict(entry) for entry in entries],
    }


@router.get("/{artifact_id}", summary="Get one registry entry")
async def read_registry_entry(
    artifact_id: str,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    entry = get_entry(db, artifact_id)
    if entry is None:
        raise HTTPException(status_code=404, detail="Registry entry not found")
    return entry_to_dict(entry)


@router.post(
    "",
    status_code=status.HTTP_201_CREATED,
    summary="Register an artifact (administrator)",
)
async def create_registry_entry(
    payload: RegistryCreate,
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    if payload.status not in VALID_STATUSES:
        raise HTTPException(status_code=422, detail="Invalid registry status")
    if payload.clinical_use not in VALID_CLINICAL_USE:
        raise HTTPException(status_code=422, detail="Invalid clinical_use")
    if db.query(RegistryEntry).filter(RegistryEntry.artifact_id == payload.artifact_id).first():
        raise HTTPException(status_code=409, detail="Artifact already registered")

    entry = RegistryEntry(
        **payload.model_dump(),
        schema_version=REGISTRY_SCHEMA_VERSION,
        owner_user_id=str(current_user.id),
        last_verified_at=datetime.now(timezone.utc),
    )
    db.add(entry)
    db.add(
        AuditLog(
            actor_id=str(current_user.id),
            actor_type="user",
            action="registry.created",
            model_name=payload.artifact_id,
            resource_type="registry_entry",
            resource_id=payload.artifact_id,
            details={"version": payload.version, "status": payload.status},
        )
    )
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="Artifact already registered")
    db.refresh(entry)
    return entry_to_dict(entry)


@router.post("/{artifact_id}/verify", summary="Mark a registry entry verified")
async def verify_registry_entry(
    artifact_id: str,
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    entry = get_entry(db, artifact_id)
    if entry is None:
        raise HTTPException(status_code=404, detail="Registry entry not found")
    entry.is_stale = False
    entry.last_verified_at = datetime.now(timezone.utc)
    entry.updated_at = datetime.now(timezone.utc)
    db.add(
        AuditLog(
            actor_id=str(current_user.id),
            actor_type="user",
            action="registry.verified",
            model_name=entry.artifact_id,
            resource_type="registry_entry",
            resource_id=entry.artifact_id,
            details={"version": entry.version},
        )
    )
    db.commit()
    db.refresh(entry)
    return entry_to_dict(entry)


@router.post("/{artifact_id}/lifecycle", summary="Record an administrator registry review")
async def update_registry_lifecycle(
    artifact_id: str,
    payload: RegistryLifecycleUpdate,
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    entry = get_entry(db, artifact_id)
    if entry is None:
        raise HTTPException(status_code=404, detail="Registry entry not found")
    if payload.status is None and payload.clinical_use is None:
        raise HTTPException(status_code=422, detail="At least one lifecycle field must be updated")
    if payload.status is not None and payload.status not in VALID_STATUSES:
        raise HTTPException(status_code=422, detail="Invalid registry status")
    if payload.clinical_use is not None and payload.clinical_use not in VALID_CLINICAL_USE:
        raise HTTPException(status_code=422, detail="Invalid clinical_use")

    next_status = payload.status or entry.status
    next_clinical_use = payload.clinical_use or entry.clinical_use
    if next_clinical_use == "cleared" and next_status not in {"validated", "cleared"}:
        raise HTTPException(
            status_code=422,
            detail="Clinical clearance requires a validated or cleared registry status",
        )

    previous = {"status": entry.status, "clinical_use": entry.clinical_use}
    entry.status = next_status
    entry.clinical_use = next_clinical_use
    entry.updated_at = datetime.now(timezone.utc)
    governance = dict(entry.governance or {})
    governance.update({
        "review_status": "reviewed",
        "approval_status": (
            "clinical-cleared"
            if next_clinical_use == "cleared" and next_status in {"validated", "cleared"}
            else "research-only"
        ),
        "reviewed_at": entry.updated_at.isoformat(),
        "review_note": payload.review_note,
    })
    entry.governance = governance
    db.add(
        AuditLog(
            actor_id=str(current_user.id),
            actor_type="user",
            action="registry.lifecycle_updated",
            model_name=entry.artifact_id,
            resource_type="registry_entry",
            resource_id=entry.artifact_id,
            details={
                "previous": previous,
                "current": {"status": entry.status, "clinical_use": entry.clinical_use},
                "review_note": payload.review_note,
            },
        )
    )
    db.commit()
    db.refresh(entry)
    return entry_to_dict(entry)


@router.post("/authorize", summary="Authorize a registered artifact for a use")
async def authorize_registry_use(
    payload: AuthorizeRequest,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    try:
        return authorize_use(
            db,
            artifact_id=payload.artifact_id,
            use=payload.use,
            actor=current_user,
            version=payload.version,
            dataset_sha256=payload.dataset_sha256,
        )
    except RegistryError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
