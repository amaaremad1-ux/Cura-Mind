"""Authenticated application-state contract.

The browser previously persisted one JSON snapshot in localStorage. Server
mode needs a real, user-scoped contract before the adapter can honestly claim
that the snapshot is durable. This router provides:

    GET  /api/v1/app-state      -> current snapshot + ETag
    PUT  /api/v1/app-state      -> compare-and-swap snapshot write

A stale write is rejected with HTTP 409 instead of silently overwriting the
other tab's data. The payload is stored as opaque JSON; the backend enforces
size, schema version, ownership, and revision, not clinical semantics.
"""

from __future__ import annotations

from datetime import datetime, timezone
import hashlib
import json
from typing import Any

from fastapi import APIRouter, Depends, Header, HTTPException, Response, status
from pydantic import BaseModel, Field
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.security import get_current_active_user
from app.db.session import get_db
from app.models import AppState, AuditLog, User

router = APIRouter(prefix="/app-state", tags=["app-state"])

APP_STATE_SCHEMA_VERSION = 1


class AppStatePayload(BaseModel):
    schema_version: int = Field(default=APP_STATE_SCHEMA_VERSION, ge=1)
    data: dict[str, Any]


def _etag(revision: int) -> str:
    return f'"{revision}"'


def _payload_size(data: dict[str, Any]) -> int:
    return len(
        json.dumps(data, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    )


def _serialize(state: AppState | None) -> dict[str, Any]:
    if state is None:
        return {
            "schema_version": APP_STATE_SCHEMA_VERSION,
            "revision": 0,
            "etag": None,
            "updated_at": None,
            "data": None,
        }
    return {
        "schema_version": state.schema_version,
        "revision": state.revision,
        "etag": _etag(state.revision),
        "updated_at": state.updated_at.isoformat() if state.updated_at else None,
        "data": state.payload,
    }


def _get_state(
    db: Session,
    user: User,
    *,
    lock: bool = False,
) -> AppState | None:
    query = db.query(AppState).filter(AppState.user_id == str(user.id))
    # PostgreSQL holds this row lock until commit/rollback. Concurrent writers
    # therefore re-read the latest revision after the preceding writer commits.
    if lock:
        query = query.with_for_update()
    return query.first()


def _audit(db: Session, user: User, action: str, details: dict[str, Any]) -> None:
    db.add(
        AuditLog(
            actor_id=str(user.id),
            actor_type="user",
            action=action,
            resource_type="app_state",
            resource_id=str(user.id),
            details=details,
        )
    )


@router.get("", summary="Read the authenticated user's application state")
async def read_app_state(
    response: Response,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    state = _get_state(db, current_user)
    body = _serialize(state)
    if state is not None:
        response.headers["ETag"] = _etag(state.revision)
    response.headers["Cache-Control"] = "no-store"
    return body


@router.put("", summary="Replace the authenticated user's application state")
async def write_app_state(
    payload: AppStatePayload,
    response: Response,
    if_match: str | None = Header(default=None, alias="If-Match"),
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    if payload.schema_version != APP_STATE_SCHEMA_VERSION:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=(
                f"Unsupported app-state schema version {payload.schema_version}; "
                f"expected {APP_STATE_SCHEMA_VERSION}."
            ),
        )

    size = _payload_size(payload.data)
    if size > settings.APP_STATE_MAX_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"App-state payload is {size} bytes; limit is {settings.APP_STATE_MAX_BYTES}.",
        )

    state = _get_state(db, current_user, lock=True)
    expected = None
    if if_match:
        expected = if_match.strip().strip('"')

    if state is None:
        if expected not in (None, "0"):
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="No server state exists for this user.",
            )
        state = AppState(
            user_id=str(current_user.id),
            schema_version=payload.schema_version,
            revision=1,
            payload=payload.data,
            payload_bytes=size,
            payload_sha256=hashlib.sha256(
                json.dumps(payload.data, ensure_ascii=False, sort_keys=True).encode("utf-8")
            ).hexdigest(),
        )
        db.add(state)
        _audit(db, current_user, "app_state.created", {"revision": 1, "bytes": size})
        try:
            db.commit()
        except IntegrityError:
            db.rollback()
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Another request created state for this user; reload and retry.",
            )
        db.refresh(state)
        response.status_code = status.HTTP_201_CREATED
    else:
        if expected is None:
            raise HTTPException(
                status_code=status.HTTP_428_PRECONDITION_REQUIRED,
                detail="If-Match is required when updating existing app state.",
            )
        if expected != str(state.revision):
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail={
                    "message": "App state changed since it was loaded.",
                    "current_revision": state.revision,
                    "current_etag": _etag(state.revision),
                },
            )
        state.schema_version = payload.schema_version
        state.revision += 1
        state.payload = payload.data
        state.payload_bytes = size
        state.payload_sha256 = hashlib.sha256(
            json.dumps(payload.data, ensure_ascii=False, sort_keys=True).encode("utf-8")
        ).hexdigest()
        state.updated_at = datetime.now(timezone.utc)
        _audit(
            db,
            current_user,
            "app_state.updated",
            {"revision": state.revision, "bytes": size},
        )
        db.commit()
        db.refresh(state)

    response.headers["ETag"] = _etag(state.revision)
    response.headers["Cache-Control"] = "no-store"
    return _serialize(state)
