"""Authentication and authorization regression tests."""

from uuid import uuid4

from app.core.security import create_access_token
from tests.conftest import TEST_USER


def _register(client, *, email, username, password, role=None):
    params = {"username": username, "email": email, "password": password}
    if role is not None:
        params["role"] = role
    return client.post("/api/v1/auth/register", json=params)


def test_registration_login_and_me(client):
    suffix = uuid4().hex[:8]
    email = f"t0-{suffix}@example.test"
    password = "correct-horse-battery-staple"

    registered = _register(client, email=email, username=f"t0-{suffix}", password=password)
    assert registered.status_code == 200, registered.text

    login = client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": password},
    )
    assert login.status_code == 200, login.text
    token = login.json()["access_token"]

    me = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert me.status_code == 200
    body = me.json()
    assert body["email"] == email
    assert body["role"] == "patient"
    assert body["is_active"] is True


def test_me_requires_authentication(client):
    response = client.get("/api/v1/auth/me")
    assert response.status_code == 401


def test_invalid_token_is_rejected(client):
    response = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": "Bearer not-a-real-token"},
    )
    assert response.status_code == 401


def test_token_for_missing_user_is_rejected(client):
    token = create_access_token("00000000-0000-0000-0000-000000000000")
    response = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response.status_code == 401


def test_duplicate_registration_is_rejected(client, auth_headers):
    response = client.post("/api/v1/auth/register", json=TEST_USER)
    assert response.status_code == 400
    assert "already registered" in response.json()["detail"].lower()


def test_short_password_is_rejected(client):
    response = _register(
        client,
        email="short-password@example.test",
        username="short-password",
        password="short",
    )
    assert response.status_code == 422


def test_privileged_self_registration_is_rejected(client):
    response = _register(
        client,
        email="would-be-admin@example.test",
        username="would-be-admin",
        password="correct-horse-battery-staple",
        role="admin",
    )
    assert response.status_code == 403
    assert "administrative provisioning" in response.json()["detail"].lower()


def test_wrong_password_is_rejected(client, auth_headers):
    response = client.post(
        "/api/v1/auth/login",
        json={"email": TEST_USER["email"], "password": "definitely-wrong"},
    )
    assert response.status_code == 401


def test_query_parameter_credentials_are_not_accepted(client):
    registration = client.post(
        "/api/v1/auth/register",
        params={
            "username": "query-user",
            "email": "query-user@example.test",
            "password": "correct-horse-battery-staple",
        },
    )
    login = client.post(
        "/api/v1/auth/login",
        params={"username": "query-user@example.test", "password": "correct-horse-battery-staple"},
    )
    assert registration.status_code == 422
    assert login.status_code == 422
