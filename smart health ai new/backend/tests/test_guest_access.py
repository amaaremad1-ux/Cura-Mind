"""Anonymous (guest) session boundary tests.

These tests verify that anonymous use is a real, isolated principal rather than
a global authentication bypass:

* a guest session is issued as an HttpOnly cookie with the ``patient`` role;
* two guests cannot read each other's application state;
* privileged (administrator) endpoints reject a guest;
* the rate limiter and the enable/disable switch work;
* stale guest accounts are retired instead of kept forever.
"""

from datetime import datetime, timedelta, timezone
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient

from app.api import v1 as v1_module
from app.core.config import settings
from app.core.security import CSRF_COOKIE_NAME, SESSION_COOKIE_NAME
from app.db.session import SessionLocal
from app.main import app
from app.models import User, UserRole


def _guest_client():
    client = TestClient(app)
    client.__enter__()
    response = client.post("/api/v1/auth/guest")
    assert response.status_code == 200, response.text
    return client, response


def _close(client):
    client.__exit__(None, None, None)


def test_guest_session_is_isolated_patient_principal():
    client, response = _guest_client()
    try:
        body = response.json()
        assert body["guest"] is True
        assert body["user"]["role"] == "patient"
        assert body["user"]["is_guest"] is True
        assert body["user"]["is_active"] is True
        assert "patient-records-owned-by-other-accounts" in body["restricted"]

        assert SESSION_COOKIE_NAME in response.cookies
        assert CSRF_COOKIE_NAME in response.cookies
        cookie_headers = response.headers.get_list("set-cookie")
        session_cookie = next(c for c in cookie_headers if SESSION_COOKIE_NAME in c)
        assert "HttpOnly" in session_cookie

        session = client.get("/api/v1/auth/session")
        assert session.status_code == 200, session.text
        assert session.json()["user"]["is_guest"] is True
        assert session.json()["user"]["user_id"] == body["user"]["user_id"]
    finally:
        _close(client)


def test_two_guests_cannot_share_application_state():
    first, first_response = _guest_client()
    second, second_response = _guest_client()
    try:
        assert first_response.json()["user"]["user_id"] != second_response.json()["user"]["user_id"]

        csrf = first_response.json()["csrf_token"]
        written = first.put(
            "/api/v1/app-state",
            json={"schema_version": 1, "data": {"marker": "guest-one"}},
            headers={"If-Match": '"0"', "X-CSRF-Token": csrf},
        )
        assert written.status_code == 201, written.text
        assert written.json()["data"] == {"marker": "guest-one"}

        own = first.get("/api/v1/app-state")
        assert own.status_code == 200
        assert own.json()["data"] == {"marker": "guest-one"}

        other = second.get("/api/v1/app-state")
        assert other.status_code == 200
        assert other.json()["data"] is None

        # The second guest cannot satisfy the first guest's compare-and-swap and
        # must not be able to overwrite the first guest's row.
        overwrite = second.put(
            "/api/v1/app-state",
            json={"schema_version": 1, "data": {"marker": "guest-two"}},
            headers={"If-Match": '"1"', "X-CSRF-Token": second_response.json()["csrf_token"]},
        )
        assert overwrite.status_code == 409

        still_own = first.get("/api/v1/app-state")
        assert still_own.json()["data"] == {"marker": "guest-one"}
    finally:
        _close(first)
        _close(second)


def test_guest_cannot_use_administrative_registry_write():
    client, _ = _guest_client()
    try:
        created = client.post(
            "/api/v1/registry",
            json={
                "artifact_id": f"guest-attempt-{uuid4().hex[:8]}",
                "name": "Guest attempt",
                "version": "0.0.1",
            },
        )
        assert created.status_code == 403, created.text
    finally:
        _close(client)


def test_guest_creation_can_be_disabled(monkeypatch):
    monkeypatch.setattr(settings, "ANONYMOUS_ACCESS_ENABLED", False)
    client = TestClient(app)
    with client:
        response = client.post("/api/v1/auth/guest")
        assert response.status_code == 403
        assert "disabled" in response.json()["detail"].lower()


def test_guest_creation_is_rate_limited(monkeypatch):
    monkeypatch.setattr(settings, "GUEST_RATE_LIMIT_PER_HOUR", 2)
    v1_module._guest_attempts.clear()
    try:
        for _ in range(2):
            with TestClient(app) as client:
                assert client.post("/api/v1/auth/guest").status_code == 200
        with TestClient(app) as client:
            blocked = client.post("/api/v1/auth/guest")
            assert blocked.status_code == 429
    finally:
        v1_module._guest_attempts.clear()


def test_stale_guest_accounts_are_retired():
    stale_email = f"guest+{uuid4().hex}@anonymous.invalid"
    db = SessionLocal()
    try:
        stale = User(
            email=stale_email,
            password_hash="not-used",
            role=UserRole.patient,
            is_active=True,
            created_at=datetime.now(timezone.utc)
            - timedelta(days=int(settings.GUEST_RETENTION_DAYS) + 1),
        )
        db.add(stale)
        db.commit()
        stale_id = stale.id
    finally:
        db.close()

    with TestClient(app) as client:
        response = client.post("/api/v1/auth/guest")
        assert response.status_code == 200, response.text
        assert response.json()["retired_previous_sessions"] >= 1

    db = SessionLocal()
    try:
        retired = db.get(User, stale_id)
        assert retired is not None
        assert retired.is_active is False
    finally:
        db.close()


@pytest.mark.parametrize("path", ["/api/v1/app-state", "/api/v1/auth/session"])
def test_guest_session_expires_with_cookie_removal(path):
    """Removing the guest cookie immediately removes access."""
    client = TestClient(app)
    with client:
        assert client.post("/api/v1/auth/guest").status_code == 200
        assert client.get(path).status_code == 200
        client.cookies.clear()
        assert client.get(path).status_code in (401, 403)
