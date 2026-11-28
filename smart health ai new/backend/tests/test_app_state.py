"""Application-state contract tests (server mode)."""

from uuid import uuid4

from fastapi.testclient import TestClient

from app.core.security import SESSION_COOKIE_NAME
from app.main import app


def _register_and_token(client):
    suffix = uuid4().hex[:10]
    email = f"state-{suffix}@example.test"
    password = "correct-horse-battery-staple"
    response = client.post(
        "/api/v1/auth/register",
        json={"username": f"state-{suffix}", "email": email, "password": password},
    )
    assert response.status_code == 200, response.text
    login = client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": password},
    )
    assert login.status_code == 200, login.text
    return {"Authorization": f"Bearer {login.json()['access_token']}"}


def test_app_state_is_user_scoped_and_revisioned(client):
    headers_a = _register_and_token(client)
    headers_b = _register_and_token(client)

    empty = client.get("/api/v1/app-state", headers=headers_a)
    assert empty.status_code == 200, empty.text
    assert empty.json()["revision"] == 0
    assert empty.json()["data"] is None

    created = client.put(
        "/api/v1/app-state",
        headers={**headers_a, "If-Match": '"0"'},
        json={
            "schema_version": 1,
            "data": {
                "medicalRecords": [{"id": "r1"}],
                "researchWorkspace": {
                    "graphNodes": [{"id": "study-1", "type": "study"}],
                    "graphEdges": [],
                    "evidenceSources": [{"sourceId": "source-1"}],
                    "evidenceClaims": [],
                    "cohortConfigurations": [{"id": "cohort-config-1"}],
                    "cohortAnalyses": [],
                    "reports": [{"id": "report-1"}],
                },
            },
        },
    )
    assert created.status_code == 201, created.text
    assert created.json()["revision"] == 1
    assert created.headers["ETag"] == '"1"'
    reloaded = client.get("/api/v1/app-state", headers=headers_a)
    assert reloaded.status_code == 200
    assert reloaded.json()["data"]["researchWorkspace"]["graphNodes"][0]["id"] == "study-1"
    assert reloaded.json()["data"]["researchWorkspace"]["reports"][0]["id"] == "report-1"

    updated = client.put(
        "/api/v1/app-state",
        headers={**headers_a, "If-Match": '"1"'},
        json={"schema_version": 1, "data": {"medicalRecords": [{"id": "r2"}]}},
    )
    assert updated.status_code == 200, updated.text
    assert updated.json()["revision"] == 2

    stale = client.put(
        "/api/v1/app-state",
        headers={**headers_a, "If-Match": '"1"'},
        json={"schema_version": 1, "data": {"medicalRecords": []}},
    )
    assert stale.status_code == 409, stale.text
    assert stale.json()["detail"]["current_revision"] == 2

    missing_precondition = client.put(
        "/api/v1/app-state",
        headers=headers_a,
        json={"schema_version": 1, "data": {}},
    )
    assert missing_precondition.status_code == 428, missing_precondition.text

    # A second user must not see the first user's snapshot.
    isolated = client.get("/api/v1/app-state", headers=headers_b)
    assert isolated.status_code == 200, isolated.text
    assert isolated.json()["revision"] == 0
    assert isolated.json()["data"] is None


def test_app_state_rejects_wrong_schema_and_unauthenticated(client):
    headers = _register_and_token(client)
    wrong = client.put(
        "/api/v1/app-state",
        headers={**headers, "If-Match": '"0"'},
        json={"schema_version": 999, "data": {}},
    )
    assert wrong.status_code == 422, wrong.text

    unauth = client.get("/api/v1/app-state")
    assert unauth.status_code == 401, unauth.text


def test_session_cookie_can_read_app_state_but_csrf_is_required_for_writes(client):
    suffix = uuid4().hex[:10]
    email = f"cookie-state-{suffix}@example.test"
    password = "correct-horse-battery-staple"
    client.post(
        "/api/v1/auth/register",
        json={"username": f"cookie-{suffix}", "email": email, "password": password},
    )

    # Use a separate browser context so this cookie cannot leak into other
    # tests that authenticate with bearer tokens.
    with TestClient(app) as browser:
        login = browser.post(
            "/api/v1/auth/session",
            json={"email": email, "password": password},
        )
        assert login.status_code == 200, login.text
        csrf = login.json()["csrf_token"]
        assert SESSION_COOKIE_NAME in login.cookies

        get_state = browser.get("/api/v1/app-state")
        assert get_state.status_code == 200, get_state.text

        blocked = browser.put(
            "/api/v1/app-state",
            json={"schema_version": 1, "data": {}},
            headers={"If-Match": '"0"'},
        )
        assert blocked.status_code == 403, blocked.text

        allowed = browser.put(
            "/api/v1/app-state",
            json={"schema_version": 1, "data": {}},
            headers={"If-Match": '"0"', "X-CSRF-Token": csrf},
        )
        assert allowed.status_code == 201, allowed.text
