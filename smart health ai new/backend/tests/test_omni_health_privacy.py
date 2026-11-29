"""OMNI health endpoint must not disclose provider diagnostics publicly."""


def test_public_omni_health_is_minimal(client):
    response = client.get("/api/v1/omni/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_public_omni_live_probe_requires_authentication(client):
    response = client.get("/api/v1/omni/health?probe=true")
    assert response.status_code == 401


def test_authenticated_omni_health_includes_diagnostics(client, auth_headers):
    response = client.get("/api/v1/omni/health", headers=auth_headers)
    assert response.status_code == 200
    body = response.json()
    assert "providers" in body
    assert "usage" in body


def test_authenticated_omni_live_probe_is_allowed(client, auth_headers):
    response = client.get("/api/v1/omni/health?probe=true", headers=auth_headers)
    assert response.status_code == 200
    assert "live_probe" in response.json()
