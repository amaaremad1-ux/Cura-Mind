import pytest

from app.api import medical_documents


def create_profile(client, headers):
    response = client.post(
        "/api/v1/patient-profiles",
        headers=headers,
        json={"first_name": "Test Patient", "profile_type": "self"},
    )
    assert response.status_code == 200, response.text
    return response.json()["id"]


def test_private_medical_document_upload_list_download_delete(client, auth_headers, monkeypatch):
    uploaded = []
    deleted = []
    async def fake_upload(object_key, content, content_type):
        uploaded.append((object_key, content, content_type))

    async def fake_signed_url(object_key):
        return "https://storage.example.test/signed/short-lived"

    async def fake_delete(object_key):
        deleted.append(object_key)

    monkeypatch.setattr(medical_documents, "_storage_upload", fake_upload)
    monkeypatch.setattr(medical_documents, "_storage_signed_url", fake_signed_url)
    monkeypatch.setattr(medical_documents, "_storage_delete", fake_delete)

    profile_id = create_profile(client, auth_headers)
    response = client.post(
        "/api/v1/medical-documents",
        headers=auth_headers,
        data={"patient_profile_id": profile_id, "document_type": "lab_result"},
        files={"file": ("result.txt", b"ALT,AST\n22,18", "text/plain")},
    )
    assert response.status_code == 201, response.text
    document = response.json()
    assert document["patient_profile_id"] == profile_id
    assert document["file_name"] == "result.txt"
    assert document["content_type"] == "text/plain"
    assert document["extraction_status"] == "pending"
    assert len(document["sha256"]) == 64
    assert uploaded[0][1] == b"ALT,AST\n22,18"
    assert "result.txt" not in uploaded[0][0]

    listed = client.get("/api/v1/medical-documents", headers=auth_headers)
    assert listed.status_code == 200
    assert [item["id"] for item in listed.json()] == [document["id"]]

    link = client.post(
        f"/api/v1/medical-documents/{document['id']}/download-link",
        headers=auth_headers,
    )
    assert link.status_code == 200
    assert link.json()["expires_in_seconds"] == 60

    removed = client.delete(
        f"/api/v1/medical-documents/{document['id']}",
        headers=auth_headers,
    )
    assert removed.status_code == 204
    assert deleted == [uploaded[0][0]]
    assert client.get("/api/v1/medical-documents", headers=auth_headers).json() == []


def test_medical_document_rejects_mismatched_file_content(client, auth_headers, monkeypatch):
    async def should_not_upload(*_args, **_kwargs):
        pytest.fail("invalid file must not reach Storage")

    monkeypatch.setattr(medical_documents, "_storage_upload", should_not_upload)
    profile_id = create_profile(client, auth_headers)
    response = client.post(
        "/api/v1/medical-documents",
        headers=auth_headers,
        data={"patient_profile_id": profile_id},
        files={"file": ("report.pdf", b"not a PDF", "application/pdf")},
    )
    assert response.status_code == 415


def test_medical_document_profile_isolation(client, auth_headers):
    profile_id = create_profile(client, auth_headers)
    other = client.post(
        "/api/v1/auth/register",
        json={
            "username": "other-user",
            "email": "other-medical-doc@example.test",
            "password": "another-correct-password",
        },
    )
    assert other.status_code == 200, other.text
    login = client.post(
        "/api/v1/auth/login",
        json={"email": "other-medical-doc@example.test", "password": "another-correct-password"},
    )
    assert login.status_code == 200, login.text
    other_headers = {"Authorization": f"Bearer {login.json()['access_token']}"}

    response = client.post(
        "/api/v1/medical-documents",
        headers=other_headers,
        data={"patient_profile_id": profile_id},
        files={"file": ("notes.txt", b"private", "text/plain")},
    )
    assert response.status_code == 404
