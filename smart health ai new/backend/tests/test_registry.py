"""Registry persistence and point-of-use authorization tests."""

from uuid import uuid4

from app.db.session import SessionLocal
from app.models import AuditLog, User, UserRole


def _register(client, role="patient"):
    suffix = uuid4().hex[:10]
    email = f"registry-{suffix}@example.test"
    password = "correct-horse-battery-staple"
    response = client.post(
        "/api/v1/auth/register",
        json={
            "username": f"registry-{suffix}",
            "email": email,
            "password": password,
            "role": role,
        },
    )
    assert response.status_code == 200, response.text
    return email, password


def _login(client, email, password):
    response = client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": password},
    )
    assert response.status_code == 200, response.text
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


def _admin_headers(client):
    email, password = _register(client, role="researcher")
    with SessionLocal() as db:
        user = db.query(User).filter(User.email == email).one()
        user.role = UserRole.admin
        db.commit()
    return _login(client, email, password)


def test_seed_entry_and_authorization_boundaries(client, auth_headers):
    listing = client.get("/api/v1/registry", headers=auth_headers)
    assert listing.status_code == 200, listing.text
    body = listing.json()
    assert body["count"] >= 1
    seed = next(
        entry
        for entry in body["entries"]
        if entry["artifact_id"] == "uci-readmission-hist-gradient-boosting"
    )
    assert seed["clinical_use"] == "prohibited"
    assert seed["metrics"]["auroc"] > 0.6

    research = client.post(
        "/api/v1/registry/authorize",
        headers=auth_headers,
        json={
            "artifact_id": "uci-readmission-hist-gradient-boosting",
            "use": "research",
        },
    )
    assert research.status_code == 200, research.text
    assert research.json()["allowed"] is True
    assert research.json()["disclosure_required"] is True

    clinical = client.post(
        "/api/v1/registry/authorize",
        headers=auth_headers,
        json={
            "artifact_id": "uci-readmission-hist-gradient-boosting",
            "use": "clinical_decision",
        },
    )
    assert clinical.status_code == 200, clinical.text
    assert clinical.json()["allowed"] is False

    unknown = client.post(
        "/api/v1/registry/authorize",
        headers=auth_headers,
        json={"artifact_id": "not-registered", "use": "research"},
    )
    assert unknown.status_code == 200, unknown.text
    assert unknown.json()["allowed"] is False

    with SessionLocal() as db:
        denied = (
            db.query(AuditLog)
            .filter(AuditLog.action == "registry.use_denied")
            .all()
        )
        assert denied, "registry denials must write an audit event"


def test_demo_heuristics_are_seeded_and_clinical_use_is_denied(client, auth_headers):
    listing = client.get("/api/v1/registry", headers=auth_headers)
    assert listing.status_code == 200, listing.text
    entries = {entry["artifact_id"]: entry for entry in listing.json()["entries"]}

    for artifact_id in (
        "cura-lace-hospital-readmission",
        "cura-multidisease-risk-heuristic",
        "cura-liver-fibrosis-formula-engine",
        "cura-genetic-record-review",
        "cura-infection-exposure-classifier",
    ):
        entry = entries[artifact_id]
        assert entry["status"] == "demo_only"
        assert entry["clinical_use"] == "prohibited"
        assert entry["metrics"] == {}
        assert entry["governance"]["source_reference"]
        assert entry["governance"]["input_schema"]["type"] == "object"

        research = client.post(
            "/api/v1/registry/authorize",
            headers=auth_headers,
            json={"artifact_id": artifact_id, "use": "omni"},
        )
        assert research.status_code == 200, research.text
        assert research.json()["allowed"] is True
        assert research.json()["disclosure_required"] is True

        clinical = client.post(
            "/api/v1/registry/authorize",
            headers=auth_headers,
            json={"artifact_id": artifact_id, "use": "triage"},
        )
        assert clinical.status_code == 200, clinical.text
        assert clinical.json()["allowed"] is False


def test_registry_writes_are_admin_only(client, auth_headers):
    payload = {
        "artifact_id": f"artifact-{uuid4().hex}",
        "name": "Test artifact",
        "version": "1.0.0",
        "status": "research_benchmark",
        "clinical_use": "prohibited",
    }
    patient_attempt = client.post("/api/v1/registry", headers=auth_headers, json=payload)
    assert patient_attempt.status_code == 403, patient_attempt.text

    admin = _admin_headers(client)
    created = client.post("/api/v1/registry", headers=admin, json=payload)
    assert created.status_code == 201, created.text
    assert created.json()["artifact_id"] == payload["artifact_id"]

    duplicate = client.post("/api/v1/registry", headers=admin, json=payload)
    assert duplicate.status_code == 409, duplicate.text

    verified = client.post(
        f"/api/v1/registry/{payload['artifact_id']}/verify",
        headers=admin,
    )
    assert verified.status_code == 200, verified.text
    assert verified.json()["is_stale"] is False


def test_admin_lifecycle_review_audits_and_enforces_deprecated_and_retired_states(
    client, auth_headers
):
    admin = _admin_headers(client)
    artifact_id = f"lifecycle-{uuid4().hex}"
    created = client.post(
        "/api/v1/registry",
        headers=admin,
        json={
            "artifact_id": artifact_id,
            "name": "Lifecycle test artifact",
            "version": "1.0.0",
            "status": "demo_only",
            "clinical_use": "prohibited",
            "governance": {"review_status": "not-reviewed"},
        },
    )
    assert created.status_code == 201, created.text

    deprecated = client.post(
        f"/api/v1/registry/{artifact_id}/lifecycle",
        headers=admin,
        json={"status": "deprecated", "review_note": "Superseded for this test."},
    )
    assert deprecated.status_code == 200, deprecated.text
    assert deprecated.json()["governance"]["review_status"] == "reviewed"
    assert deprecated.json()["governance"]["approval_status"] == "research-only"

    use = client.post(
        "/api/v1/registry/authorize",
        headers=auth_headers,
        json={"artifact_id": artifact_id, "use": "omni", "version": "1.0.0"},
    )
    assert use.status_code == 200
    assert use.json()["allowed"] is False
    assert "deprecated" in use.json()["reason"]

    retired = client.post(
        f"/api/v1/registry/{artifact_id}/lifecycle",
        headers=admin,
        json={"status": "retired", "review_note": "Retired for this test."},
    )
    assert retired.status_code == 200, retired.text
    assert retired.json()["status"] == "retired"

    with SessionLocal() as db:
        lifecycle_events = (
            db.query(AuditLog)
            .filter(
                AuditLog.action == "registry.lifecycle_updated",
                AuditLog.resource_id == artifact_id,
            )
            .all()
        )
        assert len(lifecycle_events) == 2
        assert {event.details["current"]["status"] for event in lifecycle_events} == {
            "deprecated",
            "retired",
        }


def test_lifecycle_rejects_clearance_without_validated_status(client):
    admin = _admin_headers(client)
    artifact_id = f"clearance-{uuid4().hex}"
    created = client.post(
        "/api/v1/registry",
        headers=admin,
        json={
            "artifact_id": artifact_id,
            "name": "Clearance test artifact",
            "version": "1.0.0",
            "status": "demo_only",
            "clinical_use": "prohibited",
        },
    )
    assert created.status_code == 201, created.text

    rejected = client.post(
        f"/api/v1/registry/{artifact_id}/lifecycle",
        headers=admin,
        json={
            "clinical_use": "cleared",
            "review_note": "A clinical decision status requires validation.",
        },
    )
    assert rejected.status_code == 422, rejected.text
