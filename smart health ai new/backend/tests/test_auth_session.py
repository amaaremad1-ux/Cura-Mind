"""Browser-session authentication tests."""

from uuid import uuid4

from fastapi.testclient import TestClient

from app.core.security import CSRF_COOKIE_NAME, SESSION_COOKIE_NAME
from app.main import app


def test_session_login_sets_httponly_cookie_and_csrf(client):
    suffix = uuid4().hex[:10]
    email = f"session-{suffix}@example.test"
    password = "correct-horse-battery-staple"
    client.post(
        "/api/v1/auth/register",
        json={"username": f"session-{suffix}", "email": email, "password": password},
    )

    with TestClient(app) as browser:
        login = browser.post(
            "/api/v1/auth/session",
            json={"email": email, "password": password},
        )
        assert login.status_code == 200, login.text
        body = login.json()
        assert "access_token" not in body
        assert body["user"]["email"] == email
        assert body["csrf_token"]
        assert SESSION_COOKIE_NAME in login.cookies
        assert CSRF_COOKIE_NAME in login.cookies

        cookies = login.headers.get_list("set-cookie")
        session_cookie = next(c for c in cookies if SESSION_COOKIE_NAME in c)
        assert "HttpOnly" in session_cookie
        assert "SameSite=lax" in session_cookie

        me = browser.get("/api/v1/auth/session")
        assert me.status_code == 200, me.text
        assert me.json()["user"]["email"] == email

        # Logout is a state-changing request and must not be exempt from CSRF:
        # a cross-site request without the double-submit header is rejected and
        # the session stays active.
        blocked = browser.delete("/api/v1/auth/session")
        assert blocked.status_code == 403, blocked.text
        assert browser.get("/api/v1/auth/session").status_code == 200

        logout = browser.delete(
            "/api/v1/auth/session",
            headers={"X-CSRF-Token": body["csrf_token"]},
        )
        assert logout.status_code == 200, logout.text
        assert SESSION_COOKIE_NAME not in browser.cookies
        assert browser.get("/api/v1/auth/session").status_code == 401


def test_bearer_token_still_works_after_cookie_auth_addition(client, auth_headers):
    response = client.get("/api/v1/auth/me", headers=auth_headers)
    assert response.status_code == 200, response.text
    assert response.json()["email"]
