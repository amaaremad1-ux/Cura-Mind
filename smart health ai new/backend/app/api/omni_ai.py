"""OMNI AI generative orchestration, provider health, and literature endpoints.

These endpoints work for authenticated accounts, server-issued anonymous guest
sessions, and (when ``ANONYMOUS_ACCESS_ENABLED`` is true) unauthenticated public
sessions with per-IP rate limiting. Unauthenticated callers can never access
stored patient profiles or private workspace records.
"""

from __future__ import annotations

import time
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy.orm import Session

from app.ai_provider import LLMProviderError, provider_health_report
from app.core.config import settings
from app.core.security import get_optional_current_user
from app.db.session import get_db
from app.models import User
from app.omni_service import (
    run_assistant_proxy,
    run_omni_turn,
    search_external_literature,
)

router = APIRouter(prefix="/omni", tags=["omni-ai"])

_OMNI_RATE_WINDOW = 3600
_omni_attempts: dict[str, list[float]] = {}


def _enforce_anonymous_rate_limit(request: Request, user: User | None) -> None:
    if user is not None:
        return
    if not settings.ANONYMOUS_ACCESS_ENABLED:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required; anonymous OMNI access is disabled.",
        )
    limit = int(settings.OMNI_ANONYMOUS_RATE_LIMIT_PER_HOUR or 0)
    if limit <= 0:
        return
    host = request.client.host if request.client else "unknown"
    now = time.monotonic()
    recent = [t for t in _omni_attempts.get(host, []) if now - t < _OMNI_RATE_WINDOW]
    expired_hosts = [
        source_host
        for source_host, timestamps in _omni_attempts.items()
        if not timestamps or all(now - stamp >= _OMNI_RATE_WINDOW for stamp in timestamps)
    ]
    for source_host in expired_hosts:
        _omni_attempts.pop(source_host, None)
    if len(recent) >= limit:
        _omni_attempts[host] = recent
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Anonymous OMNI rate limit exceeded. Sign in or retry later.",
        )
    recent.append(now)
    _omni_attempts[host] = recent


class StrictOmniModel(BaseModel):
    model_config = ConfigDict(extra="forbid")


class OmniTurnRequest(StrictOmniModel):
    text: str = Field(min_length=1, max_length=1500)
    conversation: list[dict[str, Any]] = Field(default_factory=list, max_length=30)
    context_layers: dict[str, Any] | None = None
    client_tool_results: list[dict[str, Any]] = Field(default_factory=list, max_length=15)
    file_ids: list[str] = Field(default_factory=list, max_length=12)


class OmniLiteratureRequest(StrictOmniModel):
    query: str = Field(min_length=2, max_length=240)
    limit: int = Field(default=6, ge=1, le=10)


class OmniAssistantRequest(StrictOmniModel):
    question: str = Field(default="", max_length=2000)
    image_base64: str | None = Field(default=None, max_length=2_000_000)
    knowledge_references: str | None = Field(default=None, max_length=4000)


@router.get("/health", summary="Check OMNI service health")
def omni_health(
    probe: bool = Query(default=False),
    current_user: User | None = Depends(get_optional_current_user),
):
    # Public callers receive only a generic liveness response. Provider names,
    # model configuration, usage telemetry, and live upstream probes are
    # operational details and must not be exposed to unauthenticated clients.
    if current_user is None:
        if probe:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Authentication is required for a live provider probe.",
            )
        return {"status": "ok"}
    return provider_health_report(probe=probe)


@router.post("/literature", summary="Search Europe PMC and NCBI PubMed with deduplication")
def omni_literature(
    payload: OmniLiteratureRequest,
    request: Request,
    current_user: User | None = Depends(get_optional_current_user),
):
    _enforce_anonymous_rate_limit(request, current_user)
    return search_external_literature(payload.query, limit=payload.limit)


@router.post("/turn", summary="Execute a full OMNI AI generative & evidence-grounded turn")
def omni_turn(
    payload: OmniTurnRequest,
    request: Request,
    current_user: User | None = Depends(get_optional_current_user),
    db: Session = Depends(get_db),
):
    _enforce_anonymous_rate_limit(request, current_user)
    # Strip any patient context if caller is unauthenticated without a session
    safe_layers = dict(payload.context_layers or {})
    if current_user is None:
        safe_layers.pop("authorized_patient_context", None)

    return run_omni_turn(
        text=payload.text,
        conversation=payload.conversation,
        context_layers=safe_layers,
        client_tool_results=payload.client_tool_results,
        file_ids=payload.file_ids,
        user=current_user,
        db=db,
    )


@router.post("/assistant", summary="Server-proxied generative AI health assistant")
def omni_assistant(
    payload: OmniAssistantRequest,
    request: Request,
    current_user: User | None = Depends(get_optional_current_user),
):
    _enforce_anonymous_rate_limit(request, current_user)
    if not payload.question.strip() and not payload.image_base64:
        raise HTTPException(status_code=422, detail="Provide a question or an image.")
    try:
        return run_assistant_proxy(
            question=payload.question,
            image_base64=payload.image_base64,
            knowledge_references=payload.knowledge_references,
        )
    except LLMProviderError as exc:
        status_code = 503 if exc.code in {"provider_unconfigured", "provider_timeout", "provider_network_error"} else 502
        raise HTTPException(status_code=status_code, detail={"code": exc.code, "message": exc.message}) from exc
