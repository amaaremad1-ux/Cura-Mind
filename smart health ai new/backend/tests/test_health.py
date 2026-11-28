"""Health, OpenAPI, and application-shape smoke tests."""

from app.main import app


def test_health_endpoint(client):
    response = client.get("/api/v1/health")
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "healthy"
    assert "timestamp" in body


def test_operational_healthz(client):
    response = client.get("/healthz")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"


def test_openapi_document_is_served_once(client):
    response = client.get("/api/openapi.json")
    assert response.status_code == 200
    paths = response.json()["paths"]
    assert "/api/v1/health" in paths
    assert "/api/v1/v1/health" not in paths
    assert len(paths) >= 15


def test_app_has_single_expected_identity():
    assert app.title.startswith("Smart Health AI")
    assert app.version == "0.1.0"


def test_openapi_paths_are_unique(client):
    paths = client.get("/api/openapi.json").json()["paths"]
    # A duplicated router registration would surface as duplicate operation IDs
    # or repeated /v1/v1 prefixes rather than additional path keys. Guard the
    # regression explicitly.
    assert not [path for path in paths if "/v1/v1/" in path]
    operation_ids = [
        operation.get("operationId")
        for methods in paths.values()
        for operation in methods.values()
        if isinstance(operation, dict)
    ]
    assert len(operation_ids) == len(set(operation_ids))
