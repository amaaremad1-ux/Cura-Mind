"""Patient-profile authorization and persistence tests."""

from uuid import uuid4


def _profile_payload(first_name="Ada"):
    return {
        "first_name": first_name,
        "last_name": "T0",
        "profile_type": "self",
    }


def test_profile_routes_require_authentication(client):
    assert client.get("/api/v1/patient-profiles").status_code == 401
    assert client.post("/api/v1/patient-profiles", json=_profile_payload()).status_code == 401


def test_create_and_list_profile(client, auth_headers):
    name = f"Ada-{uuid4().hex[:8]}"
    created = client.post(
        "/api/v1/patient-profiles",
        headers=auth_headers,
        json=_profile_payload(name),
    )
    assert created.status_code == 200, created.text
    body = created.json()
    assert body["first_name"] == name
    assert body["id"]

    listed = client.get("/api/v1/patient-profiles", headers=auth_headers)
    assert listed.status_code == 200
    ids = [profile["id"] for profile in listed.json()]
    assert body["id"] in ids


def test_created_profile_survives_across_requests(client, auth_headers):
    created = client.post(
        "/api/v1/patient-profiles",
        headers=auth_headers,
        json=_profile_payload("Persisted"),
    )
    profile_id = created.json()["id"]

    fetched = client.get("/api/v1/patient-profiles", headers=auth_headers)
    matches = [p for p in fetched.json() if p["id"] == profile_id]
    assert matches, "profile was not persisted by the SQLite test database"
    assert matches[0]["first_name"] == "Persisted"


def test_profile_list_pagination_is_bounded(client, auth_headers):
    response = client.get(
        "/api/v1/patient-profiles",
        params={"limit": 1, "offset": 0},
        headers=auth_headers,
    )
    assert response.status_code == 200
    assert len(response.json()) <= 1

    invalid = client.get(
        "/api/v1/patient-profiles",
        params={"limit": 501},
        headers=auth_headers,
    )
    assert invalid.status_code == 422
