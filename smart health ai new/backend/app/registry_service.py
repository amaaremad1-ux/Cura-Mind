"""Persisted model/dataset registry and point-of-use authorization.

The registry is intentionally conservative:

* A research benchmark can be displayed or used in a research report, but the
  caller is told to disclose its limitations.
* A clinical decision is allowed only for an entry explicitly marked
  ``clinical_use == "cleared"``. No current CURA MIND model meets that bar.
* Every denied authorization writes an audit event.
"""

from __future__ import annotations

from datetime import datetime, timezone
import json
from pathlib import Path
from typing import Any, Iterable

from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models import AuditLog, RegistryEntry, User

REGISTRY_SCHEMA_VERSION = 1
DATA_DIR = Path(__file__).resolve().parent / "data"
SEED_PATH = DATA_DIR / "uci_registry_seed.json"
SEED_PATHS = tuple(sorted(DATA_DIR.glob("*_registry_seed.json")))

RESEARCH_USES = frozenset({"display", "research", "report", "omni"})
CLINICAL_USES = frozenset({"clinical_decision", "patient_care", "triage"})
VALID_USES = RESEARCH_USES | CLINICAL_USES


class RegistryError(ValueError):
    """Raised when a registry request is malformed."""


def _parse_datetime(value: str | None) -> datetime | None:
    if not value:
        return None
    try:
        return datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError:
        return None


def load_seed() -> dict[str, Any]:
    return json.loads(SEED_PATH.read_text(encoding="utf-8"))


def load_seeds() -> list[dict[str, Any]]:
    """Load every tracked registry seed.

    Only the UCI benchmark has measured performance. Every deterministic local
    engine is explicitly research/demo-only and prohibited from clinical use.
    """
    seeds: list[dict[str, Any]] = []
    for path in SEED_PATHS:
        seeds.append(json.loads(path.read_text(encoding="utf-8")))
    if not any(seed.get("artifact_id") for seed in seeds):
        seeds.append(load_seed())
    return seeds


def entry_to_dict(entry: RegistryEntry) -> dict[str, Any]:
    return {
        "id": entry.id,
        "artifact_id": entry.artifact_id,
        "name": entry.name,
        "version": entry.version,
        "status": entry.status,
        "clinical_use": entry.clinical_use,
        "task": entry.task,
        "intended_use": entry.intended_use,
        "prohibited_use": entry.prohibited_use,
        "dataset_name": entry.dataset_name,
        "dataset_sha256": entry.dataset_sha256,
        "metrics": entry.metrics or {},
        "validation": entry.validation or {},
        "limitations": entry.limitations or [],
        "evidence": entry.evidence or [],
        "artifacts": entry.artifacts or [],
        "governance": entry.governance or {},
        "schema_version": entry.schema_version,
        "is_stale": entry.is_stale,
        "last_verified_at": entry.last_verified_at.isoformat()
        if entry.last_verified_at
        else None,
        "created_at": entry.created_at.isoformat() if entry.created_at else None,
        "updated_at": entry.updated_at.isoformat() if entry.updated_at else None,
    }


def _seed_values(seed: dict[str, Any]) -> dict[str, Any]:
    governance = dict(seed.get("governance") or {})
    governance.setdefault("review_status", "not-reviewed-for-clinical-use")
    governance.setdefault("approval_status", "research-only")
    return {
        "artifact_id": seed["artifact_id"],
        "name": seed["name"],
        "version": seed["version"],
        "status": seed.get("status", "research_benchmark"),
        "clinical_use": seed.get("clinical_use", "prohibited"),
        "task": seed.get("task"),
        "intended_use": seed.get("intended_use"),
        "prohibited_use": seed.get("prohibited_use"),
        "dataset_name": seed.get("dataset_name"),
        "dataset_sha256": seed.get("dataset_sha256"),
        "metrics": seed.get("metrics") or {},
        "validation": seed.get("validation") or {},
        "limitations": seed.get("limitations") or [],
        "evidence": seed.get("evidence") or [],
        "artifacts": seed.get("artifacts") or [],
        "governance": governance,
        "schema_version": int(seed.get("schema_version", 1)),
        "last_verified_at": _parse_datetime(seed.get("last_verified_at"))
        or datetime.now(timezone.utc),
    }


def _ensure_seed(db: Session, seed: dict[str, Any]) -> RegistryEntry:
    """Create one seed record once, without overwriting local edits."""
    existing = (
        db.query(RegistryEntry)
        .filter(RegistryEntry.artifact_id == seed["artifact_id"])
        .first()
    )
    if existing:
        if existing.governance is None and seed.get("governance"):
            existing.governance = _seed_values(seed)["governance"]
            db.add(existing)
            db.commit()
            db.refresh(existing)
        return existing

    entry = RegistryEntry(**_seed_values(seed))
    db.add(entry)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        entry = (
            db.query(RegistryEntry)
            .filter(RegistryEntry.artifact_id == seed["artifact_id"])
            .first()
        )
        if entry is None:
            raise
        return entry
    db.refresh(entry)
    return entry


def ensure_seed_entry(db: Session) -> RegistryEntry:
    """Create the UCI benchmark record (kept for compatibility)."""
    return _ensure_seed(db, load_seed())


def ensure_seed_entries(db: Session) -> list[RegistryEntry]:
    return [_ensure_seed(db, seed) for seed in load_seeds()]


def list_entries(db: Session) -> list[RegistryEntry]:
    ensure_seed_entries(db)
    return db.query(RegistryEntry).order_by(RegistryEntry.name).all()


def get_entry(db: Session, artifact_id: str) -> RegistryEntry | None:
    ensure_seed_entries(db)
    return (
        db.query(RegistryEntry)
        .filter(RegistryEntry.artifact_id == artifact_id)
        .first()
    )


def _audit(
    db: Session,
    *,
    actor: User | None,
    allowed: bool,
    artifact_id: str,
    version: str | None,
    use: str,
    reason: str,
) -> None:
    db.add(
        AuditLog(
            actor_id=str(actor.id) if actor else None,
            actor_type="user" if actor else "system",
            action="registry.use_allowed" if allowed else "registry.use_denied",
            model_name=artifact_id,
            resource_type="registry_entry",
            resource_id=artifact_id,
            details={
                "version": version,
                "use": use,
                "allowed": allowed,
                "reason": reason,
            },
        )
    )
    db.commit()


def authorize_use(
    db: Session,
    *,
    artifact_id: str,
    use: str,
    actor: User | None = None,
    version: str | None = None,
    dataset_sha256: str | None = None,
) -> dict[str, Any]:
    """Authorize a registry entry for a specific use and audit the decision."""
    if use not in VALID_USES:
        raise RegistryError(f"Unknown registry use: {use}")

    entry = get_entry(db, artifact_id)
    if entry is None:
        reason = "No registry entry exists for this artifact."
        _audit(
            db,
            actor=actor,
            allowed=False,
            artifact_id=artifact_id,
            version=version,
            use=use,
            reason=reason,
        )
        return {
            "allowed": False,
            "reason": reason,
            "disclosure_required": False,
            "entry": None,
        }

    if version is not None and version != entry.version:
        reason = (
            f"Requested version {version!r} does not match registered version "
            f"{entry.version!r}."
        )
    elif dataset_sha256 and entry.dataset_sha256 and dataset_sha256 != entry.dataset_sha256:
        reason = "Dataset checksum does not match the registered dataset."
    elif entry.status == "retired":
        reason = "This artifact is retired and cannot be executed."
    elif entry.status == "deprecated" and use != "display":
        reason = "This artifact is deprecated and cannot be used for execution or reporting."
    elif entry.is_stale:
        reason = "Registry entry is stale and must be re-verified."
    elif use in CLINICAL_USES and entry.clinical_use != "cleared":
        reason = (
            "This artifact is not cleared for clinical use. Its registered "
            "clinical_use is "
            f"{entry.clinical_use!r}."
        )
    elif use in CLINICAL_USES and entry.status not in {"validated", "cleared"}:
        reason = "This artifact has no validated/cleared status for clinical use."
    else:
        reason = "Allowed under the registered research-use boundary."

    allowed = reason == "Allowed under the registered research-use boundary."
    disclosure_required = allowed and entry.clinical_use != "cleared"
    _audit(
        db,
        actor=actor,
        allowed=allowed,
        artifact_id=artifact_id,
        version=version,
        use=use,
        reason=reason,
    )
    return {
        "allowed": allowed,
        "reason": reason,
        "disclosure_required": disclosure_required,
        "entry": entry_to_dict(entry),
    }


def seed_many(db: Session, entries: Iterable[dict[str, Any]]) -> list[RegistryEntry]:
    """Test/import helper. Existing artifact IDs are left unchanged."""
    created: list[RegistryEntry] = []
    for seed in entries:
        existing = (
            db.query(RegistryEntry)
            .filter(RegistryEntry.artifact_id == seed["artifact_id"])
            .first()
        )
        if existing:
            continue
        entry = RegistryEntry(**_seed_values(seed))
        db.add(entry)
        created.append(entry)
    db.commit()
    for entry in created:
        db.refresh(entry)
    return created
