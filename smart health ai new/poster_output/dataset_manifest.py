#!/usr/bin/env python3
"""Dataset manifest schema for CURA MIND."""

from dataclasses import dataclass, field
from enum import Enum
from datetime import datetime
from typing import Optional, List, Dict, Any


class DataSource(Enum):
    """Source type for dataset origin."""
    INTERNAL = "internal"
    EXTERNAL = "external"
    SYNTHETIC = "synthetic"
    SIMULATED = "simulated"
    DE_IDENTIFIED = "de-identified"
    ANONYMIZED = "anonymized"
    UNVERIFIED = "unverified"


class DataCategory(Enum):
    """Category of medical data."""
    DEMOGRAPHICS = "demographics"
    LABORATORY = "laboratory"
    BIOMARKER = "biomarker"
    CLINICAL_NOTE = "clinical_note"
    RESEARCH_PUBLICATION = "research_publication"
    MODEL_EVALUATION = "model_evaluation"


class DataStatus:
    """Status values for dataset and evaluation."""
    PENDING = "pending"
    IN_PROGRESS = "in_progress"
    COMPLETED = "completed"
    FAILED = "failed"
    EXTERNAL = "external"


@dataclass
class DatasetMetadata:
    """Metadata for a dataset."""
    dataset_id: str
    name: str
    description: str
    source: DataSource
    category: DataCategory
    retrieval_path: str
    retrieval_date: datetime
    verification_status: str = "pending"
    verification_method: Optional[str] = None
    license: Optional[str] = None
    official_url: Optional[str] = None
    doi: Optional[str] = None
    pmcid: Optional[str] = None
    citation_count: Optional[int] = None
    version: str = "1.0"
    supersedes: Optional[str] = None
    superseded_by: Optional[str] = None


@dataclass
class DatasetRecord:
    """Individual record in a dataset."""
    record_id: str
    patient_id: Optional[str] = None
    dataset_id: str = ""
    source_id: Optional[str] = None
    timestamp: Optional[datetime] = None
    metadata: Dict[str, Any] = field(default_factory=dict)


@dataclass
class DatasetQualityMetrics:
    """Quality metrics for a dataset."""
    total_records: int = 0
    unique_patients: int = 0
    missing_values: int = 0
    missing_percentage: float = 0.0
    duplicate_records: int = 0
    duplicate_percentage: float = 0.0
    outlier_count: int = 0
    incomplete_records: int = 0
    quality_score: float = 1.0
    last_validated: Optional[datetime] = None


@dataclass
class DatasetSplit:
    """Train/validation/test split information."""
    train_count: int = 0
    validation_count: int = 0
    test_count: int = 0
    split_date: Optional[datetime] = None
    split_method: str = "patient_level"
    patient_ids: List[str] = field(default_factory=list)


@dataclass
class EvaluationMetrics:
    """Metrics for model evaluation."""
    accuracy: Optional[float] = None
    precision: Optional[float] = None
    recall: Optional[float] = None
    specificity: Optional[float] = None
    f1_score: Optional[float] = None
    auroc: Optional[float] = None
    auprc: Optional[float] = None
    confusion_matrix: Optional[Dict[str, Any]] = None
    calibration_score: Optional[float] = None
    confidence_interval: Optional[Dict[str, float]] = None


@dataclass
class EvaluationRun:
    """Record of an evaluation run."""
    run_id: str
    dataset_id: str
    model_id: str
    status: str = "pending"
    metrics: Optional[EvaluationMetrics] = None
    created_at: datetime = field(default_factory=datetime.now)
    completed_at: Optional[datetime] = None
    notes: Optional[str] = None


@dataclass
class DatasetImportJob:
    """Record of a dataset import job."""
    job_id: str
    dataset_id: str
    status: str = "pending"
    records_processed: int = 0
    records_valid: int = 0
    records_invalid: int = 0
    errors: List[str] = field(default_factory=list)
    started_at: Optional[datetime] = None
    completed_at: Optional[datetime] = None


@dataclass
class DatasetProvenance:
    """Provenance tracking for a dataset."""
    source: str
    retrieval_date: datetime
    retrieval_method: str
    verification_status: str
    verification_details: Optional[Dict[str, Any]] = None
    license_info: Optional[Dict[str, Any]] = None
    ethics_approval: Optional[Dict[str, Any]] = None


# Example usage:
# manifest = DatasetMetadata(
#     dataset_id="uuid4",
#     name="Example Clinical Dataset",
#     description="Clinical dataset with patient records",
#     source=DataSource.EXTERNAL,
#     category=DataCategory.CLINICAL,
#     retrieval_path="/path/to/dataset.csv",
#     verification_status="pending"
# )
#
# manifest.quality = {
#     "total_records": 1000,
#     "unique_patients": 800,
#     "missing_percentage": 5.2,
# }
#
# print(f"Manifest created: {manifest.dataset_id}")
# print(f"Quality: {manifest.quality.total_records} records, missing%={manifest.quality.missing_percentage}")

# Example usage:
# manifest = create_manifest("my_dataset", "Clinical Data", "Patient clinical data",
#                            DataSource.EXTERNAL, DataCategory.CLINICAL,
#             "/path/to/dataset.csv")
# print(f"Manifest ID: {manifest.dataset_id}")
# print(f"Manifest version: {manifest.manifest_version}")

import json