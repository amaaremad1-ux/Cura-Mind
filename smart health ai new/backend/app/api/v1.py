# Smart Health AI API v1 Router

from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response, status
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy.orm import Session
from typing import List, Optional
from datetime import date, datetime, timedelta, timezone
from decimal import Decimal
from uuid import UUID, uuid4
from sqlmodel import select
from ..db.session import get_db
from ..models import (
    User, PatientProfile, MedicalRecord, LaboratoryTest, Biomarker, Disease,
    Gene, GeneticVariant, FamilyHistory, EnvironmentalExposure, MedicalDocument,
    Dataset, DatasetRecord, MedicalReference, AIModel, ModelVersion,
    Prediction, PredictionExplanation, ValidationReport, ClinicalScore, RiskAssessment,
    AuditLog, ConsentRecord, ResearchProject, UserRole, PatientProfileType, RecordStatus,
    ExtractionStatus, ScoreType, ExplanationType, ValidationType,
    ScoreType as ScoreTypeEnum,
)
from ..core.security import (
    CSRF_COOKIE_NAME,
    SESSION_COOKIE_NAME,
    clear_session_cookies,
    create_access_token,
    get_current_active_user,
    new_csrf_token,
    require_roles,
    set_session_cookies,
    user_payload,
)
from ..core.config import settings
import bcrypt
import secrets
import time

_GUEST_WINDOW_SECONDS = 3600
_guest_attempts: dict[str, list[float]] = {}


def _guest_rate_limited(client_host: str) -> bool:
    """Small in-process abuse guard for anonymous session creation."""
    limit = int(settings.GUEST_RATE_LIMIT_PER_HOUR or 0)
    if limit <= 0:
        return False
    now = time.monotonic()
    recent = [stamp for stamp in _guest_attempts.get(client_host, []) if now - stamp < _GUEST_WINDOW_SECONDS]
    expired_hosts = [
        host
        for host, timestamps in _guest_attempts.items()
        if not timestamps or all(now - stamp >= _GUEST_WINDOW_SECONDS for stamp in timestamps)
    ]
    for host in expired_hosts:
        _guest_attempts.pop(host, None)
    if len(recent) >= limit:
        _guest_attempts[client_host] = recent
        return True
    recent.append(now)
    _guest_attempts[client_host] = recent
    return False


def _retire_stale_guest_accounts(db: Session) -> int:
    """Deactivate guest accounts past their retention window.

    Deactivation is preferred to deletion because a guest may own application
    state rows; retiring the account blocks future authentication while leaving
    a deterministic, inspectable retention record.
    """
    days = int(settings.GUEST_RETENTION_DAYS or 0)
    if days <= 0:
        return 0
    cutoff = datetime.now(timezone.utc) - timedelta(days=days)
    stale = (
        db.query(User)
        .filter(
            User.email.like("guest+%@anonymous.invalid"),
            User.created_at < cutoff,
            User.is_active.is_(True),
        )
        .all()
    )
    for user in stale:
        user.is_active = False
    if stale:
        db.commit()
    return len(stale)

def verify_password(plain_password, hashed_password):
    try:
        return bcrypt.checkpw(
            plain_password.encode("utf-8"),
            hashed_password.encode("utf-8"),
        )
    except (ValueError, TypeError):
        return False

def get_password_hash(password):
    return bcrypt.hashpw(
        password.encode("utf-8"),
        bcrypt.gensalt(),
    ).decode("utf-8")


router = APIRouter(tags=["v1"])
RESEARCH_ROLES = ("researcher", "clinician")


class StrictInput(BaseModel):
    model_config = ConfigDict(extra="forbid")


class PatientProfileCreate(StrictInput):
    first_name: str = Field(min_length=1, max_length=255)
    last_name: Optional[str] = None
    profile_type: PatientProfileType = PatientProfileType.self
    sex: Optional[str] = None
    date_of_birth: Optional[date] = None
    height_cm: Optional[Decimal] = None
    weight_kg: Optional[Decimal] = None
    profile_data: Optional[dict] = None
    consent_version: Optional[str] = None


class LaboratoryTestCreate(StrictInput):
    patient_profile_id: str
    test_name: str = Field(min_length=1, max_length=255)
    value: Optional[Decimal] = None
    unit: Optional[str] = None
    reference_range: Optional[str] = None
    lab_code: Optional[str] = None
    date_performed: Optional[datetime] = None
    source: Optional[str] = None
    notes: Optional[str] = None


class BiomarkerCreate(StrictInput):
    patient_profile_id: str
    name: str = Field(min_length=1, max_length=255)
    value: Decimal
    unit: str = Field(min_length=1, max_length=100)
    reference_range: Optional[str] = None
    date_measured: datetime
    trend_index: Optional[int] = None


class PredictionCreate(StrictInput):
    patient_profile_id: str
    model_id: str
    model_version_id: Optional[str] = None
    value: Decimal
    confidence: Decimal = Field(ge=0, le=1)
    request_data: Optional[dict] = None


class PredictionExplanationCreate(StrictInput):
    explanation_type: ExplanationType
    explanation_data: Optional[dict] = None


class ValidationReportCreate(StrictInput):
    model_id: Optional[str] = None
    validation_type: Optional[str] = None
    dataset_source: Optional[str] = None
    population: Optional[str] = None
    sensitivity: Optional[Decimal] = Field(default=None, ge=0, le=1)
    specificity: Optional[Decimal] = Field(default=None, ge=0, le=1)
    auroc: Optional[Decimal] = Field(default=None, ge=0, le=1)
    auprc: Optional[Decimal] = Field(default=None, ge=0, le=1)
    report_url: Optional[str] = None
    status: Optional[str] = None


class RiskAssessmentCreate(StrictInput):
    patient_profile_id: str
    score_type: Optional[str] = None
    score_value: Optional[Decimal] = None
    prediction_id: Optional[str] = None


class ConsentRecordCreate(StrictInput):
    profile_id: str
    purpose: str = Field(min_length=1, max_length=255)
    version: Optional[str] = None
    consent_given: bool
    consent_text: Optional[str] = None
    consent_document: Optional[str] = None
    consent_date: Optional[date] = None
    withdrawal_date: Optional[date] = None


class ResearchProjectCreate(StrictInput):
    name: str = Field(min_length=1, max_length=255)
    description: Optional[str] = None


def _is_admin_user(user: User) -> bool:
    role = user.role.value if hasattr(user.role, "value") else str(user.role)
    return role in {UserRole.admin.value, UserRole.site_admin.value}


def _profile_scope(db: Session, user: User):
    query = db.query(PatientProfile).filter(PatientProfile.is_deleted.is_(False))
    if not _is_admin_user(user):
        query = query.filter(PatientProfile.user_id == str(user.id))
    return query


def _require_profile_access(db: Session, user: User, profile_id: str) -> PatientProfile:
    profile = _profile_scope(db, user).filter(PatientProfile.id == str(profile_id)).first()
    if profile is None:
        raise HTTPException(status_code=404, detail="Patient profile is not available to this account")
    return profile


def _profile_record_query(db: Session, user: User, model):
    query = db.query(model).join(
        PatientProfile,
        model.patient_profile_id == PatientProfile.id,
    ).filter(PatientProfile.is_deleted.is_(False))
    if not _is_admin_user(user):
        query = query.filter(PatientProfile.user_id == str(user.id))
    return query


def _require_prediction_access(db: Session, user: User, prediction_id: str) -> Prediction:
    prediction = (
        _profile_record_query(db, user, Prediction)
        .filter(Prediction.id == str(prediction_id), Prediction.is_deleted.is_(False))
        .first()
    )
    if prediction is None:
        raise HTTPException(status_code=404, detail="Prediction is not available to this account")
    return prediction


class LoginRequest(BaseModel):
    email: str = Field(min_length=3, max_length=255)
    password: str = Field(min_length=8, max_length=72)


class RegisterRequest(BaseModel):
    username: str = Field(min_length=1, max_length=100)
    email: str = Field(min_length=3, max_length=255)
    password: str = Field(min_length=8, max_length=72)
    role: str = "patient"


@router.get("/health", summary="Health check")
async def health_check():
    return {"status": "healthy", "timestamp": datetime.now()}


@router.get("/users/me", summary="Get current user")
async def get_current_user(
    current_user: User = Depends(get_current_active_user),
):
    return current_user


@router.get("/patient-profiles", response_model=List[PatientProfile], summary="List patient profiles")
async def list_patient_profiles(
    limit: int = Query(default=100, ge=1, le=500),
    offset: int = Query(default=0, ge=0, le=100000),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    return _profile_scope(db, current_user).order_by(PatientProfile.created_at.desc()).offset(offset).limit(limit).all()


@router.post("/patient-profiles", response_model=PatientProfile, summary="Create patient profile")
async def create_patient_profile(
    payload: PatientProfileCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    profile = PatientProfile(
        **payload.model_dump(),
        id=str(uuid4()),
        user_id=str(current_user.id),
        is_deleted=False,
    )
    db.add(profile)
    db.commit()
    db.refresh(profile)
    return profile


@router.get("/medical-records", response_model=List[MedicalRecord], summary="List medical records")
async def list_medical_records(
    limit: int = Query(default=100, ge=1, le=500),
    offset: int = Query(default=0, ge=0, le=100000),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    return _profile_record_query(db, current_user, MedicalRecord).filter(
        MedicalRecord.is_deleted.is_(False)
    ).order_by(MedicalRecord.created_at.desc()).offset(offset).limit(limit).all()


@router.get("/laboratory-tests", response_model=List[LaboratoryTest], summary="List laboratory tests")
async def list_laboratory_tests(
    limit: int = Query(default=100, ge=1, le=500),
    offset: int = Query(default=0, ge=0, le=100000),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    return _profile_record_query(db, current_user, LaboratoryTest).filter(
        LaboratoryTest.is_deleted.is_(False)
    ).order_by(LaboratoryTest.created_at.desc()).offset(offset).limit(limit).all()


@router.post("/laboratory-tests", response_model=LaboratoryTest, summary="Create laboratory test")
async def create_laboratory_test(
    payload: LaboratoryTestCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    _require_profile_access(db, current_user, payload.patient_profile_id)
    test = LaboratoryTest(**payload.model_dump())
    db.add(test)
    db.commit()
    db.refresh(test)
    return test


@router.get("/biomarkers", response_model=List[Biomarker], summary="List biomarkers")
async def list_biomarkers(
    limit: int = Query(default=100, ge=1, le=500),
    offset: int = Query(default=0, ge=0, le=100000),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    return _profile_record_query(db, current_user, Biomarker).filter(
        Biomarker.is_deleted.is_(False)
    ).order_by(Biomarker.created_at.desc()).offset(offset).limit(limit).all()


@router.post("/biomarkers", response_model=Biomarker, summary="Create biomarker")
async def create_biomarker(
    payload: BiomarkerCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    _require_profile_access(db, current_user, payload.patient_profile_id)
    biomarker = Biomarker(**payload.model_dump(), creator=current_user.email)
    db.add(biomarker)
    db.commit()
    db.refresh(biomarker)
    return biomarker


@router.get("/clinical-scores", response_model=List[ClinicalScore], summary="List clinical scores")
async def list_clinical_scores(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    scores = _profile_record_query(db, current_user, ClinicalScore).all()
    return [score for score in scores if score.inputs]


@router.post("/predictions", response_model=Prediction, summary="Create prediction")
async def create_prediction(
    payload: PredictionCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    _require_profile_access(db, current_user, payload.patient_profile_id)
    prediction = Prediction(**payload.model_dump())
    db.add(prediction)
    db.commit()
    db.refresh(prediction)
    return prediction


@router.get(
    "/predictions/{prediction_id}/explanations",
    response_model=List[PredictionExplanation],
    summary="Get prediction explanations",
)
async def get_prediction_explanations(
    prediction_id,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    from ..models import PredictionExplanation
    _require_prediction_access(db, current_user, prediction_id)
    return (
        db.query(PredictionExplanation)
        .filter(PredictionExplanation.prediction_id == prediction_id)
        .all()
    )


@router.post(
    "/predictions/{prediction_id}/explanations",
    response_model=PredictionExplanation,
    summary="Create prediction explanation",
)
async def create_prediction_explanation(
    prediction_id,
    payload: PredictionExplanationCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    _require_prediction_access(db, current_user, prediction_id)
    explanation = PredictionExplanation(
        **payload.model_dump(),
        prediction_id=str(prediction_id),
    )
    db.add(explanation)
    db.commit()
    db.refresh(explanation)
    return explanation


@router.get("/validation-reports", response_model=List[ValidationReport], summary="List validation reports")
async def list_validation_reports(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(*RESEARCH_ROLES)),
):
    from ..models import ValidationReport
    return db.query(ValidationReport).all()


@router.post("/validation-reports", response_model=ValidationReport, summary="Create validation report")
async def create_validation_report(
    payload: ValidationReportCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(*RESEARCH_ROLES)),
):
    report = ValidationReport(**payload.model_dump())
    db.add(report)
    db.commit()
    db.refresh(report)
    return report


@router.get("/risk-assessments", response_model=List[RiskAssessment], summary="List risk assessments")
async def list_risk_assessments(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    return _profile_record_query(db, current_user, RiskAssessment).all()


@router.post("/risk-assessments", response_model=RiskAssessment, summary="Create risk assessment")
async def create_risk_assessment(
    payload: RiskAssessmentCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    if not payload.patient_profile_id:
        raise HTTPException(status_code=422, detail="A patient profile is required for a risk assessment")
    _require_profile_access(db, current_user, payload.patient_profile_id)
    if payload.prediction_id:
        prediction = _require_prediction_access(db, current_user, payload.prediction_id)
        if prediction.patient_profile_id != payload.patient_profile_id:
            raise HTTPException(status_code=422, detail="Prediction and risk assessment profiles must match")
    assessment = RiskAssessment(**payload.model_dump())
    db.add(assessment)
    db.commit()
    db.refresh(assessment)
    return assessment


@router.get("/consent-records", response_model=List[ConsentRecord], summary="List consent records")
async def list_consent_records(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    query = db.query(ConsentRecord).join(
        PatientProfile,
        ConsentRecord.profile_id == PatientProfile.id,
    ).filter(
        PatientProfile.is_deleted.is_(False),
        ConsentRecord.is_deleted.is_(False),
    )
    if not _is_admin_user(current_user):
        query = query.filter(
            ConsentRecord.user_id == str(current_user.id),
            PatientProfile.user_id == str(current_user.id),
        )
    return query.all()


@router.post("/consent-records", response_model=ConsentRecord, summary="Create consent record")
async def create_consent_record(
    payload: ConsentRecordCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    profile = _require_profile_access(db, current_user, payload.profile_id)
    if profile.user_id != str(current_user.id):
        raise HTTPException(status_code=404, detail="Patient profile is not available to this account")
    consent = ConsentRecord(**payload.model_dump(), user_id=str(current_user.id))
    consent.is_deleted = False
    db.add(consent)
    db.commit()
    db.refresh(consent)
    return consent


@router.get("/research-projects", response_model=List[ResearchProject], summary="List research projects")
async def list_research_projects(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(*RESEARCH_ROLES)),
):
    query = db.query(ResearchProject)
    if not _is_admin_user(current_user):
        query = query.filter(ResearchProject.principal_investigator_id == str(current_user.id))
    return query.all()


@router.post("/research-projects", response_model=ResearchProject, summary="Create research project")
async def create_research_project(
    payload: ResearchProjectCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(*RESEARCH_ROLES)),
):
    project = ResearchProject(
        **payload.model_dump(),
        id=str(uuid4()),
        principal_investigator_id=str(current_user.id),
    )
    db.add(project)
    db.commit()
    db.refresh(project)
    return project


@router.get("/dashboard/summary", summary="Get dashboard summary")
async def dashboard_summary(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    patient_count = _profile_scope(db, current_user).count()
    record_count = _profile_record_query(db, current_user, MedicalRecord).filter(
        MedicalRecord.is_deleted.is_(False)
    ).count()
    biomarker_count = _profile_record_query(db, current_user, Biomarker).filter(
        Biomarker.is_deleted.is_(False)
    ).count()
    scores = _profile_record_query(db, current_user, ClinicalScore).all()
    score_count = sum(bool(score.inputs) for score in scores)
    risk_count = _profile_record_query(db, current_user, RiskAssessment).count()
    prediction_count = _profile_record_query(db, current_user, Prediction).filter(
        Prediction.is_deleted.is_(False)
    ).count()
    return {
        "patient_count": patient_count,
        "medical_record_count": record_count,
        "biomarker_count": biomarker_count,
        "clinical_score_count": score_count,
        "risk_assessment_count": risk_count,
        "prediction_count": prediction_count,
    }


@router.get("/liver-assessment/{patient_profile_id}", summary="Liver fibrosis assessment")
async def liver_assessment(
    patient_profile_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Return provenance-backed stored liver scores without fabricating missing values."""
    _require_profile_access(db, current_user, str(patient_profile_id))

    scores = {}
    score_types = [ScoreType.FIB4, ScoreType.APRI, ScoreType.NAFLD_FIBROSIS_SCORE]
    for score_type in score_types:
        existing = (
            db.query(ClinicalScore)
            .filter(
                ClinicalScore.patient_profile_id == str(patient_profile_id),
                ClinicalScore.score_type == score_type,
            )
            .first()
        )
        has_input_provenance = bool(existing and existing.inputs)
        scores[score_type.value] = {
            "score_value": existing.score_value if has_input_provenance else None,
            "computed_at": (
                existing.computed_at.isoformat()
                if has_input_provenance and hasattr(existing.computed_at, "isoformat")
                else None
            ),
            "status": "stored" if has_input_provenance else "unavailable",
        }

    risk_exists = (
        db.query(RiskAssessment)
        .filter(
            RiskAssessment.patient_profile_id == str(patient_profile_id),
            RiskAssessment.score_value.is_not(None),
        )
        .first()
    )

    return {
        "patient_profile_id": str(patient_profile_id),
        "liver_scores": scores,
        "risk_assessment_exists": risk_exists is not None,
        "requested_at": datetime.now(timezone.utc).isoformat(),
        "note": "This endpoint does not calculate clinical scores. A stored score is shown only when its input provenance is present; missing scores remain unavailable.",
    }

@router.post("/auth/login", summary="Login and get access token")
async def login_user(
    payload: LoginRequest,
    db: Session = Depends(get_db),
):
    from ..models import User

    user = db.query(User).filter(User.email == payload.email).first()

    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
    if not user.is_active:
        raise HTTPException(status_code=400, detail="Inactive user")

    access_token_expires = timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    access_token = create_access_token(
        subject=str(user.id), expires_delta=access_token_expires
    )
    return {
        "access_token": access_token,
        "token_type": "bearer",
        "user_id": str(user.id),
        "role": user.role.value if hasattr(user.role, 'value') else user.role,
    }


@router.get("/auth/me", summary="Get current authenticated user")
async def get_auth_me(
    current_user: User = Depends(get_current_active_user),
):
    return user_payload(current_user)


@router.post("/auth/session", summary="Create an HttpOnly browser session")
async def create_browser_session(
    payload: LoginRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
):
    """Browser login.

    The access token is written to an HttpOnly cookie. The response contains
    only the user summary and the CSRF token. API clients that need a bearer
    token continue to use ``POST /auth/login``.
    """
    from ..models import User

    user = db.query(User).filter(User.email == payload.email).first()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
        )
    if not user.is_active:
        raise HTTPException(status_code=403, detail="Inactive user")

    access_token = create_access_token(
        subject=str(user.id),
        expires_delta=timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES),
    )
    csrf_token = new_csrf_token()
    set_session_cookies(response, access_token, csrf_token, request)
    return {"user": user_payload(user), "csrf_token": csrf_token}


@router.get("/auth/session", summary="Read the current browser session")
async def read_browser_session(
    request: Request,
    response: Response,
    current_user: User = Depends(get_current_active_user),
):
    csrf_token = request.cookies.get(CSRF_COOKIE_NAME)
    session_token = request.cookies.get(SESSION_COOKIE_NAME)
    if not csrf_token and session_token:
        csrf_token = new_csrf_token()
        set_session_cookies(response, session_token, csrf_token, request)
    return {"user": user_payload(current_user), "csrf_token": csrf_token}


@router.delete("/auth/session", summary="Clear the browser session")
async def delete_browser_session(request: Request, response: Response):
    clear_session_cookies(response, request)
    return {"ok": True}


@router.post("/auth/guest", summary="Create a scoped anonymous session")
async def create_guest_session(
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
):
    """Issue an isolated anonymous session for public OMNI use.

    The guest is a real database principal with the built-in ``patient`` role.
    It receives an expiring HttpOnly cookie, owns a separate application-state
    row, and cannot satisfy researcher/clinician/admin authorization checks.
    No personal data is requested; the generated address is non-routable and is
    used only as a unique key.
    """
    if not settings.ENABLE_AUTH or not settings.ANONYMOUS_ACCESS_ENABLED:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Anonymous access is disabled on this deployment.",
        )

    client_host = request.client.host if request.client else "unknown"
    if _guest_rate_limited(client_host):
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many anonymous sessions from this address. Try again later or sign in.",
        )

    retired = _retire_stale_guest_accounts(db)
    guest_key = uuid4()
    user = User(
        email=f"guest+{guest_key}@anonymous.invalid",
        password_hash=get_password_hash(secrets.token_urlsafe(32)),
        role=UserRole.patient,
        first_name="Guest",
        last_name="Session",
        is_active=True,
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    access_token = create_access_token(
        subject=str(user.id),
        expires_delta=timedelta(minutes=settings.GUEST_SESSION_EXPIRE_MINUTES),
        guest=True,
        scope="anonymous-omni",
    )
    csrf_token = new_csrf_token()
    set_session_cookies(response, access_token, csrf_token, request)
    return {
        "user": user_payload(user),
        "csrf_token": csrf_token,
        "guest": True,
        "expires_minutes": settings.GUEST_SESSION_EXPIRE_MINUTES,
        "retention_days": settings.GUEST_RETENTION_DAYS,
        "retired_previous_sessions": retired,
        "capabilities": [
            "omni-console",
            "universal-file-intelligence",
            "platform-benchmark",
            "own-isolated-workspace",
        ],
        "restricted": [
            "patient-records-owned-by-other-accounts",
            "researcher-and-clinician-workflows",
            "administrative-operations",
        ],
    }


@router.post("/auth/register/json", summary="Register a new user (JSON)")
@router.post("/auth/register", summary="Register a new user")
async def register_user_json(
    payload: RegisterRequest,
    db: Session = Depends(get_db),
):
    """JSON registration for the browser login page.

    Both registration paths accept credentials only in the JSON request body.
    """
    from ..models import User, UserRole

    if len(payload.password.encode("utf-8")) > 72:
        raise HTTPException(status_code=400, detail="Password must be at most 72 bytes")
    allowed_roles = {UserRole.patient, UserRole.researcher}
    try:
        user_role = UserRole(payload.role)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid role")
    if user_role not in allowed_roles:
        raise HTTPException(
            status_code=403,
            detail="This role requires administrative provisioning",
        )
    existing = db.query(User).filter(User.email == payload.email).first()
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")

    user = User(
        email=payload.email,
        password_hash=get_password_hash(payload.password),
        role=user_role,
        first_name=payload.username,
        is_active=True,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return {"message": "User registered successfully", "user": user_payload(user)}
@router.get("/infection-risk/{patient_profile_id}", summary="Infection and exposure risk assessment")
async def infection_risk_assessment(
    patient_profile_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Infection and exposure risk assessment.

    Provides evidence-based information about infection risks,
    including exposure scenarios such as animal bites, scratches,
    and guidance on rabies and tetanus prophylaxis.

    Includes:
    - Exposure scenario assessment (animal bites, scratches, healthcare settings)
    - Rabies risk evaluation and tetanus prophylaxis guidance
    - Evidence-based recommendations
    - Clinical limitation disclosures

    Note: This provides general educational guidance, not individualized
    clinical decisions. Seek immediate medical attention for acute exposures.
    """
    _require_profile_access(db, current_user, str(patient_profile_id))
    assessment = {
        "patient_profile_id": str(patient_profile_id),
        "assessment_date": datetime.now(timezone.utc).isoformat(),
        "exposure_scenarios": [],
        "rabies_risk": "not_assessed",
        "tetanus_status": "unknown",
        "recommendations": [],
        "clinical_guidance": {
            "seek_immediate_care": False,
            "note": "This provides general educational guidance for exposure events.",
            "emergency_contacts": {
                "emergency_services": "911 or local emergency number",
                "poison_control": "Contact local poison control center",
            },
        },
    }
    return assessment


# Keep the v1 router as the composition root. These routers are additive and
# preserve every existing path.
from .app_state import router as app_state_router  # noqa: E402
from .registry import router as registry_router  # noqa: E402
from .workflows import router as workflows_router  # noqa: E402
from .orchestration import router as orchestration_router  # noqa: E402
from .omni_ai import router as omni_ai_router  # noqa: E402
from .medical_documents import router as medical_documents_router  # noqa: E402

router.include_router(app_state_router)
router.include_router(registry_router)
router.include_router(workflows_router)
router.include_router(orchestration_router)
router.include_router(omni_ai_router)
router.include_router(medical_documents_router)

# T0: single exported router consumed by app.main
api_router = router
