# SQLModel database models for Smart Health AI backend

from decimal import Decimal
from enum import Enum
import uuid
from sqlmodel import SQLModel, Field, Column, Relationship, UniqueConstraint
from sqlalchemy import String, Text, Integer, Boolean, DateTime, Numeric, JSON, Date, Float, Index, func
from datetime import datetime, date, timezone
from typing import Optional, List, Dict, Any

from .db.types import FloatArray, StringArray


class UserRole(str, Enum):
    admin = "admin"
    clinician = "clinician"
    researcher = "researcher"
    patient = "patient"
    site_admin = "site_admin"


class PatientProfileType(str, Enum):
    self = "self"
    family_member = "family_member"


class RecordStatus(str, Enum):
    pending = "pending"
    verified = "verified"
    approved = "approved"
    flagged = "flagged"


class ExtractionStatus(str, Enum):
    pending = "pending"
    extracted = "extracted"
    flagged = "flagged"
    rejected = "rejected"


class ScoreType(str, Enum):
    FIB4 = "FIB4"
    APRI = "APRI"
    NAFLD_FIBROSIS_SCORE = "NAFLD_FIBROSIS_SCORE"
    Child_Pugh = "Child_Pugh"
    MELD = "MELD"
    SOFA = "SOFA"
    qSOFA = "qSOFA"
    APACHE_II = "APACHE_II"
    NEWS2 = "NEWS2"
    FAB_risk_index = "FAB_risk_index"


class ExplanationType(str, Enum):
    SHAP = "SHAP"
    feature_importance = "feature_importance"
    calibration = "calibration"


class ValidationType(str, Enum):
    internal = "internal"
    external = "external"
    prospective = "prospective"


class User(SQLModel, table=True):
    model_config = {"arbitrary_types_allowed": True}
    __tablename__ = "users"
    id: str = Field(default_factory=lambda: str(uuid.uuid4()), primary_key=True)
    email: str = Field(sa_column=Column(String(255), unique=True, index=True))
    password_hash: str = Field(sa_column=Column(String(255)))
    role: UserRole = Field(default=UserRole.patient)
    first_name: Optional[str] = None
    last_name: Optional[str] = None
    institution: Optional[str] = None
    is_active: bool = Field(default=True)
    is_superuser: bool = Field(default=False)
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    patient_profiles: List["PatientProfile"] = Relationship(back_populates="user")
    consent_records: List["ConsentRecord"] = Relationship(back_populates="user")
    audit_logs: List["AuditLog"] = Relationship(back_populates="user")
    notifications: List["Notification"] = Relationship(back_populates="user")
    research_projects: List["ResearchProject"] = Relationship(
        back_populates="principal_investigator"
    )


class PatientProfile(SQLModel, table=True):
    __tablename__ = "patient_profiles"
    id: str = Field(default_factory=lambda: str(uuid.uuid4()), primary_key=True)
    user_id: Optional[str] = Field(default=None, foreign_key="users.id", ondelete="CASCADE")
    profile_type: PatientProfileType = Field(default=PatientProfileType.self)
    first_name: str
    last_name: Optional[str] = None
    sex: Optional[str] = None
    date_of_birth: Optional[date] = None
    height_cm: Optional[Decimal] = Field(default=None, sa_column=Column(Numeric(5, 2)))
    weight_kg: Optional[Decimal] = Field(default=None, sa_column=Column(Numeric(5, 2)))
    profile_data: Optional[Optional[str]] = Field(default=None, sa_column=Column(JSON))
    consent_version: Optional[str] = None
    is_deleted: bool = Field(default=False)
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    user: User = Relationship(back_populates="patient_profiles")
    medical_records: List["MedicalRecord"] = Relationship(back_populates="patient_profile")
    laboratory_tests: List["LaboratoryTest"] = Relationship(back_populates="patient_profile")
    biomarkers: List["Biomarker"] = Relationship(back_populates="patient_profile")
    family_history: List["FamilyHistory"] = Relationship(back_populates="patient_profile")
    environmental_exposures: List["EnvironmentalExposure"] = Relationship(
        back_populates="patient_profile"
    )
    medical_documents: List["MedicalDocument"] = Relationship(
        back_populates="patient_profile"
    )
    consent_records: List["ConsentRecord"] = Relationship(
        back_populates="profile"
    )
    predictions: List["Prediction"] = Relationship(back_populates="patient_profile")


class MedicalRecord(SQLModel, table=True):
    __tablename__ = "medical_records"
    id: str = Field(default_factory=lambda: str(uuid.uuid4()), primary_key=True)
    patient_profile_id: str = Field(
        default_factory=lambda: str(uuid.uuid4()),
        foreign_key="patient_profiles.id",
        ondelete="CASCADE",
    )
    record_type: str  # 'lab_result', 'imaging_report', etc.
    title: str
    raw_document: Optional[str] = None
    content: Optional[Optional[str]] = Field(default=None, sa_column=Column(JSON))
    source: Optional[str] = None
    department: Optional[str] = None
    date_recorded: Optional[datetime] = None
    date_extracted: Optional[datetime] = None
    status: RecordStatus = Field(default=RecordStatus.pending)
    is_deleted: bool = Field(default=False)
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    patient_profile: PatientProfile = Relationship(back_populates="medical_records")


class LaboratoryTest(SQLModel, table=True):
    __tablename__ = "laboratory_tests"
    id: str = Field(default_factory=lambda: str(uuid.uuid4()), primary_key=True)
    patient_profile_id: str = Field(
        default_factory=lambda: str(uuid.uuid4()),
        foreign_key="patient_profiles.id",
        ondelete="CASCADE",
    )
    test_name: str  # LOINC concept
    value: Optional[Decimal] = Field(
        default=None, sa_column=Column(Numeric(10, 4))
    )
    unit: Optional[str] = None
    reference_range: Optional[str] = None
    lab_code: Optional[str] = None
    date_performed: Optional[datetime] = None
    source: Optional[str] = None
    notes: Optional[str] = None
    is_deleted: bool = Field(default=False)
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    patient_profile: PatientProfile = Relationship(back_populates="laboratory_tests")


class Biomarker(SQLModel, table=True):
    __tablename__ = "biomarkers"
    id: str = Field(default_factory=lambda: str(uuid.uuid4()), primary_key=True)
    patient_profile_id: str = Field(
        default_factory=lambda: str(uuid.uuid4()),
        foreign_key="patient_profiles.id",
        ondelete="CASCADE",
    )
    name: str  # e.g., HbA1c, ALT, AST
    value: Decimal  # Not nullable - must have a value
    unit: str  # Not nullable
    reference_range: Optional[str] = None
    date_measured: datetime  # Not nullable
    trend_index: Optional[int] = None
    creator: Optional[str] = None
    is_deleted: bool = Field(default=False)
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    patient_profile: PatientProfile = Relationship(back_populates="biomarkers")


class Disease(SQLModel, table=True):
    __tablename__ = "diseases"
    __table_args__ = (UniqueConstraint("name"), UniqueConstraint("icd10_code"),)
    id: str = Field(default_factory=lambda: str(uuid.uuid4()), primary_key=True)
    name: str  # e.g., "Type 2 Diabetes"
    icd10_code: Optional[str] = Field(sa_column=Column(String(20), unique=True, index=True))
    omim_id: Optional[str] = None
    meSH_terms: Optional[List[str]] = Field(default=None, sa_column=Column(StringArray))
    category: Optional[str] = None  # e.g., 'metabolic', 'hepatic', 'genetic'
    is_deleted: bool = Field(default=False)
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class Gene(SQLModel, table=True):
    __tablename__ = "genes"
    __table_args__ = (UniqueConstraint("symbol"),)
    id: str = Field(default_factory=lambda: str(uuid.uuid4()), primary_key=True)
    symbol: str  # e.g., "BRCA1", "CYP2D6"
    name: Optional[str] = None
    chromosome: Optional[str] = None
    start_pos: Optional[int] = None
    end_pos: Optional[int] = None
    source: Optional[str] = None  # e.g., "Ensembl", "NCBI_Gene"
    is_deleted: bool = Field(default=False)
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    variants: List["GeneticVariant"] = Relationship(back_populates="gene")


class GeneticVariant(SQLModel, table=True):
    __tablename__ = "genetic_variants"
    id: str = Field(default_factory=lambda: str(uuid.uuid4()), primary_key=True)
    gene_id: Optional[str] = Field(
        default=None,
        foreign_key="genes.id",
    )
    variant_id: str  # e.g., "rs12345", "c.123C>T"
    clinvar_id: Optional[str] = None
    clinical_significance: Optional[str] = None
    genotype: Optional[str] = None  # e.g., "*2/*2"
    allele_frequency: Optional[Decimal] = Field(
        default=None,
        sa_column=Column(Numeric(8, 6)),
    )
    phenotype_or_disease: Optional[List[str]] = Field(
        default=None,
        sa_column=Column(StringArray),
    )
    drug_interactions: Optional[Optional[str]] = Field(
        default=None,
        sa_column=Column(JSON),
    )
    source: Optional[str] = None  # e.g., "ClinVar", "gnomAD", "PharmGKB"
    is_deleted: bool = Field(default=False)
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    gene: Gene = Relationship(back_populates="variants")


class FamilyHistory(SQLModel, table=True):
    __tablename__ = "family_history"
    id: str = Field(default_factory=lambda: str(uuid.uuid4()), primary_key=True)
    patient_profile_id: str = Field(
        default_factory=lambda: str(uuid.uuid4()),
        foreign_key="patient_profiles.id",
        ondelete="CASCADE",
    )
    relative_name: str
    relationship: str  # 'Father', 'Mother', 'Sibling', 'Child', 'Spouse'
    condition: str  # References Disease.name
    age_diagnosed: Optional[int] = None
    notes: Optional[str] = None
    is_deleted: bool = Field(default=False)
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    patient_profile: PatientProfile = Relationship(back_populates="family_history")


class EnvironmentalExposure(SQLModel, table=True):
    __tablename__ = "environmental_exposures"
    id: str = Field(default_factory=lambda: str(uuid.uuid4()), primary_key=True)
    patient_profile_id: str = Field(
        default_factory=lambda: str(uuid.uuid4()),
        foreign_key="patient_profiles.id",
        ondelete="CASCADE",
    )
    exposure_type: str  # 'air_quality', 'pesticide', 'mold', 'asbestos', etc.
    location: Optional[str] = None
    start_date: Optional[date] = None
    end_date: Optional[date] = None
    duration_months: Optional[int] = None
    severity: Optional[str] = None  # 'low', 'moderate', 'high', 'unknown'
    notes: Optional[str] = None
    is_deleted: bool = Field(default=False)
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    patient_profile: PatientProfile = Relationship(back_populates="environmental_exposures")


class MedicalDocument(SQLModel, table=True):
    __tablename__ = "medical_documents"
    id: str = Field(default_factory=lambda: str(uuid.uuid4()), primary_key=True)
    patient_profile_id: str = Field(
        default_factory=lambda: str(uuid.uuid4()),
        foreign_key="patient_profiles.id",
        ondelete="CASCADE",
    )
    document_type: str  # e.g., 'lab_result', 'imaging_report', 'discharge_summary'
    file_name: str
    content_type: Optional[str] = None
    object_key: str  # S3/MinIO key
    file_size_bytes: int
    sha256: str  # Integrity checksum
    extraction_status: ExtractionStatus = Field(default=ExtractionStatus.pending)
    extraction_notes: Optional[str] = None
    is_deleted: bool = Field(default=False)
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    patient_profile: PatientProfile = Relationship(back_populates="medical_documents")


class Dataset(SQLModel, table=True):
    __tablename__ = "datasets"
    __table_args__ = (UniqueConstraint("name"),)
    id: str = Field(default_factory=lambda: str(uuid.uuid4()), primary_key=True)
    name: str  # e.g., "MIMIC-IV", "ClinVar"
    source: str  # e.g., "MIMIC-IV", "ClinVar"
    official_url: Optional[str] = None
    license: Optional[str] = None
    access_requirements: Optional[str] = None
    record_count: Optional[int] = None
    patient_count: Optional[int] = None
    feature_count: Optional[int] = None
    disease_category: Optional[str] = None
    collection_period: Optional[str] = None
    geographic_representation: Optional[str] = None
    missing_value_pct: Optional[Decimal] = Field(
        default=None, sa_column=Column(Numeric(5, 2))
    )
    duplicate_pct: Optional[Decimal] = Field(
        default=None, sa_column=Column(Numeric(5, 2))
    )
    quality_score: Optional[Decimal] = Field(
        default=None, sa_column=Column(Numeric(3, 2))
    )
    intended_use: Optional[str] = None
    limitations: Optional[str] = None
    version: Optional[str] = None
    is_deleted: bool = Field(default=False)
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    records: List["DatasetRecord"] = Relationship(
        back_populates="dataset"
    )


class DatasetRecord(SQLModel, table=True):
    __tablename__ = "dataset_records"
    id: str = Field(default_factory=lambda: str(uuid.uuid4()), primary_key=True)
    dataset_id: str = Field(
        default_factory=lambda: str(uuid.uuid4()),
        foreign_key="datasets.id",
        ondelete="CASCADE",
    )
    record_id: str  # Identifier within the dataset
    patient_id: Optional[str] = None  # Patient identifier from dataset
    visit_id: Optional[str] = None
    measurement_ids: Optional[List[str]] = Field(
        default=None, sa_column=Column(StringArray)
    )
    source_row: Optional[Optional[str]] = Field(
        default=None, sa_column=Column(JSON)
    )
    is_deleted: bool = Field(default=False)
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    dataset: Dataset = Relationship(back_populates="records")


class MedicalReference(SQLModel, table=True):
    __tablename__ = "medical_references"
    __table_args__ = (UniqueConstraint("doi"),)
    id: str = Field(default_factory=lambda: str(uuid.uuid4()), primary_key=True)
    title: str
    authors: Optional[str] = None
    journal: Optional[str] = None
    year: Optional[int] = None
    doi: str  # Unique
    pmid: Optional[str] = Field(sa_column=Column(String(20), unique=True, index=True))
    pmcid: Optional[str] = None
    url: Optional[str] = None
    evidence_type: str  # 'Established', 'Strong_Research', etc.
    source_db: str  # 'PubMed', 'NCBI', 'WHO', etc.
    abstract: Optional[str] = None
    embedding: Optional[List[float]] = Field(
        default=None, sa_column=Column(FloatArray)
    )
    is_deleted: bool = Field(default=False)
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class AIModel(SQLModel, table=True):
    __tablename__ = "ai_models"
    id: str = Field(default_factory=lambda: str(uuid.uuid4()), primary_key=True)
    model_name: str
    disease: Optional[str] = None
    architecture: Optional[str] = None
    dataset_name: Optional[str] = Field(
        default=None, sa_column=Column(String(255))
    )
    target_variable: Optional[str] = None
    features: Optional[List[str]] = Field(
        default=None, sa_column=Column(StringArray)
    )
    training_population: Optional[str] = None
    validation_population: Optional[str] = None
    sensitivity: Optional[Decimal] = Field(
        default=None, sa_column=Column(Numeric(5, 4))
    )
    specificity: Optional[Decimal] = Field(
        default=None, sa_column=Column(Numeric(5, 4))
    )
    precision: Optional[Decimal] = Field(
        default=None, sa_column=Column(Numeric(5, 4))
    )
    recall: Optional[Decimal] = Field(
        default=None, sa_column=Column(Numeric(5, 4))
    )
    f1_score: Optional[Decimal] = Field(
        default=None, sa_column=Column(Numeric(5, 4))
    )
    auroc: Optional[Decimal] = Field(
        default=None, sa_column=Column(Numeric(5, 4))
    )
    auprc: Optional[Decimal] = Field(
        default=None, sa_column=Column(Numeric(5, 4))
    )
    calibration: Optional[str] = None
    model_version: Optional[str] = None
    training_date: Optional[datetime] = None
    validation_date: Optional[datetime] = None
    status: str = Field(default="draft")  # 'draft', 'validated', 'deployed', 'archived'
    limitations: Optional[str] = None
    is_deleted: bool = Field(default=False)
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    versions: List["ModelVersion"] = Relationship(back_populates="model")
    predictions: List["Prediction"] = Relationship(back_populates="model")


class ModelVersion(SQLModel, table=True):
    __tablename__ = "model_versions"
    id: str = Field(default_factory=lambda: str(uuid.uuid4()), primary_key=True)
    model_id: str = Field(foreign_key="ai_models.id", ondelete="CASCADE")
    version: str
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    model: AIModel = Relationship(back_populates="versions")
    predictions: List["Prediction"] = Relationship(back_populates="model_version")


class Prediction(SQLModel, table=True):
    __tablename__ = "predictions"
    id: str = Field(default_factory=lambda: str(uuid.uuid4()), primary_key=True)
    patient_profile_id: str = Field(foreign_key="patient_profiles.id", ondelete="CASCADE")
    model_id: str = Field(foreign_key="ai_models.id", ondelete="CASCADE")
    model_version_id: Optional[str] = Field(default=None, foreign_key="model_versions.id")
    value: Decimal  # The predicted value
    confidence: Decimal  # Confidence score (0-1)
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    request_data: Optional[Dict[str, Any]] = Field(default=None, sa_column=Column(JSON))
    status: str = Field(default="completed")  # 'pending', 'completed', 'failed'
    is_deleted: bool = Field(default=False)
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    patient_profile: PatientProfile = Relationship(back_populates="predictions")
    model: AIModel = Relationship(back_populates="predictions")
    model_version: Optional[ModelVersion] = Relationship(back_populates="predictions")


class PredictionExplanation(SQLModel, table=True):
    __tablename__ = "prediction_explanations"
    id: str = Field(default_factory=lambda: str(uuid.uuid4()), primary_key=True)
    prediction_id: str = Field(foreign_key="predictions.id", ondelete="CASCADE")
    explanation_type: ExplanationType
    explanation_data: Optional[Dict[str, Any]] = Field(default=None, sa_column=Column(JSON))
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    prediction: Prediction = Relationship()


class ClinicalScore(SQLModel, table=True):
    model_config = {"arbitrary_types_allowed": True}
    __tablename__ = "clinical_scores"
    id: str = Field(default_factory=lambda: str(uuid.uuid4()), primary_key=True)
    patient_profile_id: str = Field(foreign_key="patient_profiles.id", ondelete="CASCADE")
    score_type: ScoreType
    score_value: Optional[Decimal] = Field(default=None, sa_column=Column(Numeric))
    components: Optional[Dict[str, Any]] = Field(default=None, sa_column=Column(JSON))
    published_cutoffs: Optional[str] = Field(default=None, sa_column=Column(String(200)))
    computed_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    inputs: Optional[Dict[str, Any]] = Field(default=None, sa_column=Column(JSON))
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    patient_profile: PatientProfile = Relationship()


class ValidationReport(SQLModel, table=True):
    __tablename__ = "validation_reports"
    id: str = Field(default_factory=lambda: str(uuid.uuid4()), primary_key=True)
    model_id: Optional[str] = Field(
        default=None,
        foreign_key="ai_models.id",
        ondelete="CASCADE",
    )
    validation_type: Optional[str] = None
    dataset_source: Optional[str] = None
    population: Optional[str] = None
    sensitivity: Optional[Decimal] = Field(default=None, sa_column=Column(Numeric(5, 4)))
    specificity: Optional[Decimal] = Field(default=None, sa_column=Column(Numeric(5, 4)))
    auroc: Optional[Decimal] = Field(default=None, sa_column=Column(Numeric(5, 4)))
    auprc: Optional[Decimal] = Field(default=None, sa_column=Column(Numeric(5, 4)))
    report_url: Optional[str] = None
    status: Optional[str] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class RiskAssessment(SQLModel, table=True):
    __tablename__ = "risk_assessments"
    id: str = Field(default_factory=lambda: str(uuid.uuid4()), primary_key=True)
    patient_profile_id: Optional[str] = Field(
        default=None,
        foreign_key="patient_profiles.id",
        ondelete="CASCADE",
    )
    score_type: Optional[str] = None
    score_value: Optional[Decimal] = Field(default=None, sa_column=Column(Numeric))
    prediction_id: Optional[str] = Field(
        default=None,
        foreign_key="predictions.id",
        ondelete="SET NULL",
    )
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class AuditLog(SQLModel, table=True):
    __tablename__ = "audit_logs"
    id: str = Field(default_factory=lambda: str(uuid.uuid4()), primary_key=True)
    actor_id: Optional[str] = Field(default=None, foreign_key="users.id")
    actor_type: str
    action: str
    model_name: Optional[str] = None
    resource_type: Optional[str] = None
    resource_id: Optional[str] = None
    details: Optional[Dict[str, Any]] = Field(default=None, sa_column=Column(JSON))
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    user: Optional[User] = Relationship(back_populates="audit_logs")


class ConsentRecord(SQLModel, table=True):
    __tablename__ = "consent_records"
    id: str = Field(default_factory=lambda: str(uuid.uuid4()), primary_key=True)
    user_id: str = Field(foreign_key="users.id", ondelete="CASCADE")
    profile_id: str = Field(foreign_key="patient_profiles.id", ondelete="CASCADE")
    purpose: str
    version: Optional[str] = None
    consent_given: bool
    consent_text: Optional[str] = None
    consent_document: Optional[str] = None  # Reference to stored document
    consent_date: Optional[date] = None
    withdrawal_date: Optional[date] = None
    is_deleted: bool = Field(default=False)
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    user: User = Relationship(back_populates="consent_records")
    profile: PatientProfile = Relationship(back_populates="consent_records")


class Notification(SQLModel, table=True):
    __tablename__ = "notifications"
    id: str = Field(default_factory=lambda: str(uuid.uuid4()), primary_key=True)
    user_id: str = Field(foreign_key="users.id", ondelete="CASCADE")
    title: str
    message: str
    is_read: bool = Field(default=False)
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    user: User = Relationship(back_populates="notifications")


class ResearchProject(SQLModel, table=True):
    __tablename__ = "research_projects"
    id: str = Field(default_factory=lambda: str(uuid.uuid4()), primary_key=True)
    name: str
    principal_investigator_id: str = Field(
        foreign_key="users.id", ondelete="CASCADE"
    )
    description: Optional[str] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    principal_investigator: User = Relationship(back_populates="research_projects")


class AppState(SQLModel, table=True):
    """Server-side application snapshot for one authenticated user.

    The browser's existing local snapshot is migrated into this record. A
    monotonically increasing ``revision`` doubles as an ETag so two tabs cannot
    silently overwrite each other.
    """

    __tablename__ = "app_state"
    __table_args__ = (UniqueConstraint("user_id"),)

    id: str = Field(default_factory=lambda: str(uuid.uuid4()), primary_key=True)
    user_id: str = Field(foreign_key="users.id", ondelete="CASCADE")
    schema_version: int = Field(default=1)
    revision: int = Field(default=1)
    payload: Dict[str, Any] = Field(default_factory=dict, sa_column=Column(JSON, nullable=False))
    payload_sha256: Optional[str] = Field(default=None, sa_column=Column(String(64)))
    payload_bytes: int = Field(default=0)
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class RegistryEntry(SQLModel, table=True):
    """Persisted model/dataset/artifact governance record.

    This is deliberately separate from ``AIModel``: an AI model row is a
    model implementation, while a registry entry is the approval boundary that
    says which version may be used for which purpose. A model can exist without
    being registered, and the point-of-use guard must reject it.
    """

    __tablename__ = "registry_entries"
    __table_args__ = (UniqueConstraint("artifact_id"),)

    id: str = Field(default_factory=lambda: str(uuid.uuid4()), primary_key=True)
    artifact_id: str = Field(sa_column=Column(String(255), nullable=False))
    name: str
    version: str
    status: str = Field(default="research_benchmark")
    clinical_use: str = Field(default="prohibited")
    task: Optional[str] = None
    intended_use: Optional[str] = None
    prohibited_use: Optional[str] = None
    dataset_name: Optional[str] = None
    dataset_sha256: Optional[str] = Field(default=None, sa_column=Column(String(64)))
    metrics: Optional[Dict[str, Any]] = Field(default=None, sa_column=Column(JSON))
    validation: Optional[Dict[str, Any]] = Field(default=None, sa_column=Column(JSON))
    limitations: Optional[List[str]] = Field(default=None, sa_column=Column(JSON))
    evidence: Optional[List[Dict[str, Any]]] = Field(default=None, sa_column=Column(JSON))
    artifacts: Optional[List[Dict[str, Any]]] = Field(default=None, sa_column=Column(JSON))
    governance: Optional[Dict[str, Any]] = Field(default=None, sa_column=Column(JSON))
    schema_version: int = Field(default=1)
    is_stale: bool = Field(default=False)
    last_verified_at: Optional[datetime] = None
    owner_user_id: Optional[str] = Field(default=None, foreign_key="users.id")
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class WorkflowInstance(SQLModel, table=True):
    """A user-owned workflow instance with revision-checked updates."""

    __tablename__ = "workflows"
    __table_args__ = (
        Index("ix_workflows_owner_user_id", "owner_user_id"),
        Index("ix_workflows_assignee_user_id", "assignee_user_id"),
    )

    id: str = Field(default_factory=lambda: str(uuid.uuid4()), primary_key=True)
    template_id: str = Field(sa_column=Column(String(100), nullable=False))
    template_version: str = Field(default="1", sa_column=Column(String(32), nullable=False))
    title: str = Field(sa_column=Column(String(240), nullable=False))
    description: Optional[str] = Field(default=None, sa_column=Column(Text))
    workflow_type: str = Field(sa_column=Column(String(32), nullable=False))
    status: str = Field(default="active", sa_column=Column(String(24), nullable=False))
    priority: str = Field(default="normal", sa_column=Column(String(16), nullable=False))
    owner_user_id: str = Field(foreign_key="users.id", ondelete="CASCADE")
    assignee_user_id: Optional[str] = Field(
        default=None,
        foreign_key="users.id",
        ondelete="SET NULL",
    )
    patient_profile_id: Optional[str] = Field(
        default=None,
        foreign_key="patient_profiles.id",
        ondelete="SET NULL",
    )
    research_project_id: Optional[str] = Field(
        default=None,
        foreign_key="research_projects.id",
        ondelete="SET NULL",
    )
    related_refs: List[Dict[str, Any]] = Field(
        default_factory=list,
        sa_column=Column(JSON, nullable=False),
    )
    due_at: Optional[datetime] = None
    revision: int = Field(default=1)
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class WorkflowTask(SQLModel, table=True):
    """A reviewable task within a workflow."""

    __tablename__ = "workflow_tasks"
    __table_args__ = (
        Index("ix_workflow_tasks_workflow_id", "workflow_id"),
        Index("ix_workflow_tasks_assignee_user_id", "assignee_user_id"),
    )

    id: str = Field(default_factory=lambda: str(uuid.uuid4()), primary_key=True)
    workflow_id: str = Field(foreign_key="workflows.id", ondelete="CASCADE")
    title: str = Field(sa_column=Column(String(240), nullable=False))
    description: Optional[str] = Field(default=None, sa_column=Column(Text))
    task_type: str = Field(sa_column=Column(String(32), nullable=False))
    status: str = Field(default="open", sa_column=Column(String(24), nullable=False))
    priority: str = Field(default="normal", sa_column=Column(String(16), nullable=False))
    owner_user_id: str = Field(foreign_key="users.id", ondelete="CASCADE")
    assignee_user_id: Optional[str] = Field(
        default=None,
        foreign_key="users.id",
        ondelete="SET NULL",
    )
    related_refs: List[Dict[str, Any]] = Field(
        default_factory=list,
        sa_column=Column(JSON, nullable=False),
    )
    due_at: Optional[datetime] = None
    revision: int = Field(default=1)
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class OmniExecution(SQLModel, table=True):
    """Persistent server-owned OMNI execution and idempotency record."""

    __tablename__ = "omni_executions"
    __table_args__ = (
        UniqueConstraint("owner_user_id", "idempotency_key"),
        Index("ix_omni_executions_owner_created", "owner_user_id", "created_at"),
    )

    id: str = Field(default_factory=lambda: str(uuid.uuid4()), primary_key=True)
    owner_user_id: str = Field(foreign_key="users.id", ondelete="CASCADE")
    workflow_key: str = Field(sa_column=Column(String(80), nullable=False))
    idempotency_key: str = Field(sa_column=Column(String(120), nullable=False))
    request_sha256: str = Field(sa_column=Column(String(64), nullable=False))
    status: str = Field(default="queued", sa_column=Column(String(24), nullable=False))
    parameters: Dict[str, Any] = Field(default_factory=dict, sa_column=Column(JSON, nullable=False))
    plan: List[Dict[str, Any]] = Field(default_factory=list, sa_column=Column(JSON, nullable=False))
    trace: List[Dict[str, Any]] = Field(default_factory=list, sa_column=Column(JSON, nullable=False))
    workflow_id: Optional[str] = Field(default=None, foreign_key="workflows.id", ondelete="SET NULL")
    cancel_requested: bool = Field(default=False)
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    started_at: Optional[datetime] = None
    completed_at: Optional[datetime] = None
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
        