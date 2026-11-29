"""Authenticated private storage for original medical documents.

Original bytes are stored in a private Supabase Storage bucket. The browser
never receives a Storage service key; every operation first checks ownership
of the patient profile/document in Cura Mind's own database.

This module intentionally does not claim malware scanning or server-side
content extraction. Files remain pending review until those capabilities are
implemented and independently tested.
"""
from __future__ import annotations

import hashlib
import json
import re
import uuid
from pathlib import PurePosixPath
from urllib.parse import quote, urljoin, urlparse

import httpx
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.security import get_current_active_user
from app.db.session import get_db
from app.models import (
    ExtractionStatus,
    MedicalDocument,
    PatientProfile,
    User,
    UserRole,
)

router = APIRouter(prefix="/medical-documents", tags=["medical-documents"])

_HARD_MAX_BYTES = 10 * 1024 * 1024
_ALLOWED_TYPES = {
    ".pdf": "application/pdf",
    ".txt": "text/plain",
    ".csv": "text/csv",
    ".tsv": "text/tab-separated-values",
    ".json": "application/json",
    ".xml": "application/xml",
    ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
}


def _is_admin(user: User) -> bool:
    role = user.role.value if hasattr(user.role, "value") else str(user.role)
    return role in {UserRole.admin.value, UserRole.site_admin.value}


def _require_non_guest(user: User) -> None:
    email = (user.email or "").lower()
    if email.startswith("guest+") and email.endswith("@anonymous.invalid"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Guest sessions cannot store medical documents.",
        )


def _require_profile(db: Session, user: User, profile_id: str) -> PatientProfile:
    query = db.query(PatientProfile).filter(
        PatientProfile.id == str(profile_id),
        PatientProfile.is_deleted.is_(False),
    )
    if not _is_admin(user):
        query = query.filter(PatientProfile.user_id == str(user.id))
    profile = query.first()
    if profile is None:
        raise HTTPException(status_code=404, detail="Patient profile is not available to this account.")
    return profile


def _require_storage_config() -> tuple[str, str, str]:
    base = (settings.SUPABASE_URL or "").strip().rstrip("/")
    key = (
        settings.SUPABASE_SERVICE_ROLE_KEY.get_secret_value()
        if settings.SUPABASE_SERVICE_ROLE_KEY
        else ""
    )
    bucket = (settings.SUPABASE_DOCUMENTS_BUCKET or "").strip()
    parsed = urlparse(base)
    if parsed.scheme != "https" or not parsed.netloc or not key or not bucket:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Private document storage is not configured on the server.",
        )
    if not re.fullmatch(r"[A-Za-z0-9._-]{3,100}", bucket):
        raise HTTPException(status_code=503, detail="Private document storage is not configured correctly.")
    return base, key, bucket


async def _storage_bucket_ready() -> bool:
    try:
        base, key, bucket = _require_storage_config()
    except HTTPException:
        return False
    url = f"{base}/storage/v1/bucket/{quote(bucket, safe='')}"
    try:
        async with httpx.AsyncClient(timeout=httpx.Timeout(5.0)) as client:
            response = await client.get(url, headers=_storage_headers(key))
        return response.status_code == 200
    except httpx.RequestError:
        return False


def _storage_headers(key: str, content_type: str | None = None) -> dict[str, str]:
    headers = {
        "apikey": key,
        "Authorization": f"Bearer {key}",
    }
    if content_type:
        headers["Content-Type"] = content_type
    return headers


async def _storage_upload(object_key: str, content: bytes, content_type: str) -> None:
    base, key, bucket = _require_storage_config()
    path = quote(object_key, safe="/")
    url = f"{base}/storage/v1/object/{quote(bucket, safe='')}/{path}"
    try:
        async with httpx.AsyncClient(timeout=httpx.Timeout(30.0)) as client:
            response = await client.post(
                url,
                content=content,
                headers={
                    **_storage_headers(key, content_type),
                    "x-upsert": "false",
                    "Cache-Control": "private, no-store",
                },
            )
    except httpx.RequestError:
        raise HTTPException(status_code=503, detail="Private storage is temporarily unavailable.")
    if response.status_code not in (200, 201):
        # Do not forward Storage response bodies; they may contain internal details.
        raise HTTPException(status_code=502, detail="Private storage rejected the upload.")


async def _storage_signed_url(object_key: str) -> str:
    base, key, bucket = _require_storage_config()
    path = quote(object_key, safe="/")
    url = f"{base}/storage/v1/object/sign/{quote(bucket, safe='')}/{path}"
    try:
        async with httpx.AsyncClient(timeout=httpx.Timeout(15.0)) as client:
            response = await client.post(
                url,
                json={"expiresIn": 60},
                headers=_storage_headers(key, "application/json"),
            )
    except httpx.RequestError:
        raise HTTPException(status_code=503, detail="Private storage is temporarily unavailable.")
    if response.status_code != 200:
        raise HTTPException(status_code=502, detail="A temporary download link could not be created.")
    try:
        signed_path = response.json().get("signedURL")
    except (ValueError, AttributeError):
        signed_path = None
    if not isinstance(signed_path, str) or not signed_path:
        raise HTTPException(status_code=502, detail="Private storage returned an invalid download link.")
    if signed_path.startswith("https://"):
        return signed_path
    storage_base = f"{base}/storage/v1/"
    return urljoin(storage_base, signed_path.lstrip("/"))


async def _storage_delete(object_key: str) -> None:
    base, key, bucket = _require_storage_config()
    url = f"{base}/storage/v1/object/{quote(bucket, safe='')}"
    try:
        async with httpx.AsyncClient(timeout=httpx.Timeout(15.0)) as client:
            response = await client.request(
                "DELETE",
                url,
                json={"prefixes": [object_key]},
                headers=_storage_headers(key, "application/json"),
            )
    except httpx.RequestError:
        raise HTTPException(status_code=503, detail="Private storage is temporarily unavailable.")
    if response.status_code not in (200, 204):
        raise HTTPException(status_code=502, detail="The stored document could not be removed.")


def _clean_filename(filename: str | None) -> tuple[str, str, str]:
    raw = (filename or "").replace("\\", "/")
    name = PurePosixPath(raw).name.strip()
    if not name or name in {".", ".."}:
        raise HTTPException(status_code=400, detail="A valid file name is required.")
    name = re.sub(r"[\x00-\x1f\x7f]", "", name)[:180]
    extension = PurePosixPath(name).suffix.lower()
    content_type = _ALLOWED_TYPES.get(extension)
    if not content_type:
        raise HTTPException(status_code=415, detail="This file type is not supported for secure storage.")
    return name, extension, content_type


def _validate_file_bytes(extension: str, content: bytes) -> None:
    if not content:
        raise HTTPException(status_code=400, detail="The uploaded file is empty.")
    if extension == ".pdf" and not content.startswith(b"%PDF-"):
        raise HTTPException(status_code=415, detail="The file content does not match a PDF.")
    if extension == ".png" and not content.startswith(b"\x89PNG\r\n\x1a\n"):
        raise HTTPException(status_code=415, detail="The file content does not match a PNG image.")
    if extension in {".jpg", ".jpeg"} and not content.startswith(b"\xff\xd8\xff"):
        raise HTTPException(status_code=415, detail="The file content does not match a JPEG image.")
    if extension in {".docx", ".xlsx"} and not content.startswith(b"PK\x03\x04"):
        raise HTTPException(status_code=415, detail="The file content does not match an Office document.")
    if extension in {".txt", ".csv", ".tsv", ".json", ".xml"}:
        if b"\x00" in content:
            raise HTTPException(status_code=415, detail="The text file contains binary data.")
        try:
            decoded = content.decode("utf-8-sig")
            if extension == ".json":
                json.loads(decoded)
        except (UnicodeDecodeError, json.JSONDecodeError):
            raise HTTPException(status_code=415, detail="The file content does not match its declared format.")


def _document_payload(document: MedicalDocument) -> dict:
    return {
        "id": str(document.id),
        "patient_profile_id": str(document.patient_profile_id),
        "document_type": document.document_type,
        "file_name": document.file_name,
        "content_type": document.content_type,
        "file_size_bytes": document.file_size_bytes,
        "sha256": document.sha256,
        "extraction_status": (
            document.extraction_status.value
            if hasattr(document.extraction_status, "value")
            else str(document.extraction_status)
        ),
        "extraction_notes": document.extraction_notes,
        "created_at": document.created_at.isoformat() if document.created_at else None,
    }


def _owned_document_query(db: Session, user: User):
    query = db.query(MedicalDocument).join(
        PatientProfile,
        MedicalDocument.patient_profile_id == PatientProfile.id,
    ).filter(
        MedicalDocument.is_deleted.is_(False),
        PatientProfile.is_deleted.is_(False),
    )
    if not _is_admin(user):
        query = query.filter(PatientProfile.user_id == str(user.id))
    return query



@router.get("/storage-status", summary="Check whether private document storage is ready")
async def medical_document_storage_status(
    current_user: User = Depends(get_current_active_user),
):
    _require_non_guest(current_user)
    return {
        "enabled": await _storage_bucket_ready(),
        "max_file_bytes": max(1, min(int(settings.MEDICAL_DOCUMENT_MAX_BYTES), _HARD_MAX_BYTES)),
    }


@router.post("", status_code=status.HTTP_201_CREATED, summary="Store an original document in private storage")
async def upload_medical_document(
    patient_profile_id: str = Form(...),
    document_type: str = Form(default="medical_document", max_length=80),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    _require_non_guest(current_user)
    profile = _require_profile(db, current_user, patient_profile_id)
    filename, extension, content_type = _clean_filename(file.filename)
    max_bytes = max(1, min(int(settings.MEDICAL_DOCUMENT_MAX_BYTES), _HARD_MAX_BYTES))
    content = await file.read(max_bytes + 1)
    await file.close()
    if len(content) > max_bytes:
        raise HTTPException(status_code=413, detail=f"File exceeds the {max_bytes}-byte upload limit.")
    _validate_file_bytes(extension, content)

    document_id = str(uuid.uuid4())
    # The object path deliberately excludes the original filename to avoid
    # putting patient names or other identifying text into Storage paths.
    object_key = f"users/{current_user.id}/profiles/{profile.id}/{document_id}{extension}"
    await _storage_upload(object_key, content, content_type)

    document = MedicalDocument(
        id=document_id,
        patient_profile_id=str(profile.id),
        document_type=(document_type or "").strip()[:80] or "medical_document",
        file_name=filename,
        content_type=content_type,
        object_key=object_key,
        file_size_bytes=len(content),
        sha256=hashlib.sha256(content).hexdigest(),
        extraction_status=ExtractionStatus.pending,
        extraction_notes=(
            "Original stored in private storage. Server-side extraction and malware scanning "
            "are not enabled; review the file before using its contents."
        ),
        is_deleted=False,
    )
    try:
        db.add(document)
        db.commit()
        db.refresh(document)
    except Exception:
        db.rollback()
        # Best-effort cleanup prevents orphaned objects if metadata persistence fails.
        try:
            await _storage_delete(object_key)
        except HTTPException:
            pass
        raise
    return _document_payload(document)


@router.get("", summary="List the current user's stored medical documents")
async def list_medical_documents(
    patient_profile_id: str | None = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    _require_non_guest(current_user)
    query = _owned_document_query(db, current_user)
    if patient_profile_id:
        _require_profile(db, current_user, patient_profile_id)
        query = query.filter(MedicalDocument.patient_profile_id == str(patient_profile_id))
    documents = query.order_by(MedicalDocument.created_at.desc()).limit(100).all()
    return [_document_payload(item) for item in documents]


@router.post("/{document_id}/download-link", summary="Create a short-lived private download link")
async def create_document_download_link(
    document_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    _require_non_guest(current_user)
    document = _owned_document_query(db, current_user).filter(
        MedicalDocument.id == str(document_id)
    ).first()
    if document is None:
        raise HTTPException(status_code=404, detail="Document is not available to this account.")
    signed_url = await _storage_signed_url(document.object_key)
    return {"signed_url": signed_url, "expires_in_seconds": 60}


@router.delete("/{document_id}", status_code=status.HTTP_204_NO_CONTENT, summary="Delete a stored medical document")
async def delete_medical_document(
    document_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    _require_non_guest(current_user)
    document = _owned_document_query(db, current_user).filter(
        MedicalDocument.id == str(document_id)
    ).first()
    if document is None:
        raise HTTPException(status_code=404, detail="Document is not available to this account.")
    await _storage_delete(document.object_key)
    document.is_deleted = True
    db.add(document)
    db.commit()
    return None
