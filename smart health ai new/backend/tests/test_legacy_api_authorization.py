"""Ownership and role checks for legacy profile-backed API routes."""

from datetime import datetime, timezone
from uuid import uuid4

from app.db.session import SessionLocal
from app.models import (
    AIModel,
    Biomarker,
    ClinicalScore,
    ConsentRecord,
    ExplanationType,
    MedicalRecord,
    PatientProfile,
    Prediction,
    ResearchProject,
    RiskAssessment,
    ScoreType,
    User,
    LaboratoryTest,
)


def _account(client, role="patient"):
    suffix = uuid4().hex
    email = f"legacy-{suffix}@example.test"
    password = "correct-horse-battery-staple"
    response = client.post(
        "/api/v1/auth/register",
        json={
            "username": f"legacy-{suffix}",
            "email": email,
            "password": password,
            "role": role,
        },
    )
    assert response.status_code == 200, response.text
    with SessionLocal() as db:
        user_id = db.query(User).filter(User.email == email).one().id
    login = client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": password},
    )
    assert login.status_code == 200, login.text
    return {"Authorization": f"Bearer {login.json()['access_token']}"}, str(user_id)


def _create_profile(client, headers, name):
    response = client.post(
        "/api/v1/patient-profiles",
        headers=headers,
        json={
            "first_name": name,
            "last_name": "Test",
            "profile_type": "self",
        },
    )
    assert response.status_code == 200, response.text
    return response.json()


def _seed_profile_data(profile_ids, user_ids):
    model_id = str(uuid4())
    prediction_ids = []
    with SessionLocal() as db:
        db.add(AIModel(id=model_id, model_name="authorization-test-model"))
        for index, (profile_id, user_id) in enumerate(zip(profile_ids, user_ids)):
            db.add(MedicalRecord(
                id=f"record-{index}-{uuid4()}",
                patient_profile_id=profile_id,
                record_type="test",
                title=f"private-record-{index}",
            ))
            db.add(LaboratoryTest(
                id=f"lab-{index}-{uuid4()}",
                patient_profile_id=profile_id,
                test_name=f"private-lab-{index}",
                value=10 + index,
            ))
            db.add(Biomarker(
                id=f"biomarker-{index}-{uuid4()}",
                patient_profile_id=profile_id,
                name=f"private-biomarker-{index}",
                value=10 + index,
                unit="unit",
                date_measured=datetime(2026, 1, 1, tzinfo=timezone.utc),
            ))
            db.add(ClinicalScore(
                id=f"score-{index}-{uuid4()}",
                patient_profile_id=profile_id,
                score_type=ScoreType.FIB4,
                score_value=10 + index,
                inputs={"test": True},
            ))
            db.add(RiskAssessment(
                id=f"risk-{index}-{uuid4()}",
                patient_profile_id=profile_id,
                score_type=f"private-risk-{index}",
                score_value=10 + index,
            ))
            prediction_id = f"prediction-{index}-{uuid4()}"
            prediction_ids.append(prediction_id)
            db.add(Prediction(
                id=prediction_id,
                patient_profile_id=profile_id,
                model_id=model_id,
                value=10 + index,
                confidence=0.5,
            ))
            db.add(ConsentRecord(
                id=f"consent-{index}-{uuid4()}",
                user_id=user_id,
                profile_id=profile_id,
                purpose=f"consent-private-{index}",
                consent_given=True,
            ))
            db.add(ResearchProject(
                id=f"project-{index}-{uuid4()}",
                name=f"private-project-{index}",
                principal_investigator_id=user_id,
            ))
        db.commit()
    return model_id, prediction_ids


def test_profile_reads_and_dashboard_counts_are_scoped_to_owner(client):
    first_headers, first_user_id = _account(client, "researcher")
    second_headers, second_user_id = _account(client, "researcher")
    first = _create_profile(client, first_headers, "First")
    second = _create_profile(client, second_headers, "Second")
    _, prediction_ids = _seed_profile_data(
        [first["id"], second["id"]],
        [first_user_id, second_user_id],
    )

    for path, private_value in (
        ("/api/v1/patient-profiles", "First"),
        ("/api/v1/medical-records", "private-record-0"),
        ("/api/v1/laboratory-tests", "private-lab-0"),
        ("/api/v1/biomarkers", "private-biomarker-0"),
        ("/api/v1/risk-assessments", "private-risk-0"),
        ("/api/v1/consent-records", "consent-private-0"),
        ("/api/v1/research-projects", "private-project-0"),
    ):
        response = client.get(path, headers=second_headers)
        assert response.status_code == 200, response.text
        assert private_value not in response.text

    scores = client.get("/api/v1/clinical-scores", headers=second_headers)
    assert scores.status_code == 200
    assert len(scores.json()) == 1
    assert float(scores.json()[0]["score_value"]) == 11

    explanations = client.get(
        f"/api/v1/predictions/{prediction_ids[0]}/explanations",
        headers=second_headers,
    )
    assert explanations.status_code == 404

    first_summary = client.get("/api/v1/dashboard/summary", headers=first_headers)
    second_summary = client.get("/api/v1/dashboard/summary", headers=second_headers)
    assert first_summary.json()["patient_count"] == 1
    assert second_summary.json()["patient_count"] == 1
    assert first_summary.json()["medical_record_count"] == 1
    assert second_summary.json()["medical_record_count"] == 1


def test_profile_writes_cannot_assign_foreign_profile_or_owner(client):
    first_headers, first_user_id = _account(client)
    second_headers, second_user_id = _account(client)
    first = _create_profile(client, first_headers, "First")
    spoofed_profile = client.post(
        "/api/v1/patient-profiles",
        headers=second_headers,
        json={
            "first_name": "Second",
            "last_name": "Test",
            "profile_type": "self",
            "user_id": first_user_id,
        },
    )
    assert spoofed_profile.status_code == 422
    second = _create_profile(client, second_headers, "Second")
    assert second["user_id"] == second_user_id
    assert second["id"] != first["id"]

    lab = client.post(
        "/api/v1/laboratory-tests",
        headers=second_headers,
        json={"patient_profile_id": first["id"], "test_name": "foreign"},
    )
    biomarker = client.post(
        "/api/v1/biomarkers",
        headers=second_headers,
        json={
            "patient_profile_id": first["id"],
            "name": "foreign",
            "value": 1,
            "unit": "unit",
            "date_measured": "2026-01-01T00:00:00",
        },
    )
    risk = client.post(
        "/api/v1/risk-assessments",
        headers=second_headers,
        json={"patient_profile_id": first["id"], "score_type": "foreign"},
    )
    consent = client.post(
        "/api/v1/consent-records",
        headers=second_headers,
        json={
            "user_id": first_user_id,
            "profile_id": first["id"],
            "purpose": "foreign",
            "consent_given": True,
        },
    )
    prediction = client.post(
        "/api/v1/predictions",
        headers=second_headers,
        json={
            "patient_profile_id": first["id"],
            "model_id": "missing-model",
            "value": 1,
            "confidence": 0.5,
        },
    )

    assert lab.status_code == 404
    assert biomarker.status_code == 404
    assert risk.status_code == 404
    assert consent.status_code == 422
    assert prediction.status_code == 404


def test_prediction_explanations_and_research_roles_are_enforced(client):
    owner_headers, owner_id = _account(client, "researcher")
    other_headers, _ = _account(client, "researcher")
    patient_headers, _ = _account(client, "patient")
    owner_profile = _create_profile(client, owner_headers, "Owner")
    _, prediction_ids = _seed_profile_data([owner_profile["id"]], [owner_id])

    create_foreign_explanation = client.post(
        f"/api/v1/predictions/{prediction_ids[0]}/explanations",
        headers=other_headers,
        json={
            "explanation_type": ExplanationType.feature_importance.value,
            "explanation_data": {"private": True},
        },
    )
    assert create_foreign_explanation.status_code == 404
    assert client.get("/api/v1/validation-reports", headers=patient_headers).status_code == 403
    assert client.get("/api/v1/research-projects", headers=patient_headers).status_code == 403

    project = client.post(
        "/api/v1/research-projects",
        headers=owner_headers,
        json={"name": "Owned project", "principal_investigator_id": "other-user"},
    )
    assert project.status_code == 422
    project = client.post(
        "/api/v1/research-projects",
        headers=owner_headers,
        json={"name": "Owned project"},
    )
    assert project.status_code == 200, project.text
    assert project.json()["principal_investigator_id"] == owner_id

    consent = client.post(
        "/api/v1/consent-records",
        headers=owner_headers,
        json={
            "user_id": "other-user",
            "profile_id": owner_profile["id"],
            "purpose": "self-consent",
            "consent_given": True,
        },
    )
    assert consent.status_code == 422
    consent = client.post(
        "/api/v1/consent-records",
        headers=owner_headers,
        json={
            "profile_id": owner_profile["id"],
            "purpose": "self-consent",
            "consent_given": True,
        },
    )
    assert consent.status_code == 200, consent.text
    assert consent.json()["user_id"] == owner_id


def test_liver_assessment_is_owner_scoped_and_never_creates_zero_scores(client):
    owner_headers, _ = _account(client)
    other_headers, _ = _account(client)
    owner = _create_profile(client, owner_headers, "Owner")
    other = _create_profile(client, other_headers, "Other")

    denied = client.get(f"/api/v1/liver-assessment/{other['id']}", headers=owner_headers)
    assert denied.status_code == 404
    assert client.get(
        f"/api/v1/infection-risk/{other['id']}",
        headers=owner_headers,
    ).status_code == 404

    with SessionLocal() as db:
        db.add(ClinicalScore(
            patient_profile_id=owner["id"],
            score_type=ScoreType.FIB4,
            score_value=0,
            inputs={},
        ))
        db.commit()

    with SessionLocal() as db:
        before = db.query(ClinicalScore).filter(
            ClinicalScore.patient_profile_id == owner["id"],
        ).count()
    visible_scores = client.get("/api/v1/clinical-scores", headers=owner_headers)
    assert visible_scores.status_code == 200
    assert visible_scores.json() == []
    response = client.get(f"/api/v1/liver-assessment/{owner['id']}", headers=owner_headers)
    with SessionLocal() as db:
        after = db.query(ClinicalScore).filter(
            ClinicalScore.patient_profile_id == owner["id"],
        ).count()

    assert response.status_code == 200, response.text
    assert response.json()["liver_scores"]["FIB4"] == {
        "score_value": None,
        "computed_at": None,
        "status": "unavailable",
    }
    assert "does not calculate" in response.json()["note"]
    assert before == after == 1
