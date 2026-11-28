"""Shared pytest fixtures for the backend T0 baseline.

Environment variables are set before `app` is imported because
`app.core.config.Settings` reads them once at import time. The suite uses a
disposable SQLite database so it never touches a developer or production
database.
"""

import os
import pathlib
import sys

import pytest

BACKEND_DIR = pathlib.Path(__file__).resolve().parents[1]
PROJECT_ROOT = BACKEND_DIR.parent
TMP_DIR = PROJECT_ROOT / ".pytest-tmp"
TMP_DIR.mkdir(exist_ok=True)
DB_PATH = TMP_DIR / "pytest.db"

if DB_PATH.exists():
    DB_PATH.unlink()

os.environ["DATABASE_URL"] = f"sqlite:///{DB_PATH.as_posix()}"
os.environ["DEBUG"] = "false"
os.environ["AUTO_CREATE_TABLES"] = "true"
os.environ["SECRET_KEY"] = "test-secret-key-at-least-32-characters-long"

# Allow `import app` without installing the backend as a package.
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402

TEST_USER = {
    "username": "t0-pytest-user",
    "email": "t0-pytest@example.test",
    "password": "correct-horse-battery-staple",
}


@pytest.fixture(scope="session")
def client():
    """A TestClient whose context manager runs startup/shutdown events."""
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture(scope="session")
def auth_headers(client):
    """Register (or reuse) the shared test user, returning bearer headers."""
    register = client.post("/api/v1/auth/register", json=TEST_USER)
    if register.status_code not in (200, 400):
        raise AssertionError(register.text)

    login = client.post(
        "/api/v1/auth/login",
        json={"email": TEST_USER["email"], "password": TEST_USER["password"]},
    )
    assert login.status_code == 200, login.text

    token = login.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}
