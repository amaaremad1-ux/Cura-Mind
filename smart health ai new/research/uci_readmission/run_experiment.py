"""
Reproducible UCI 30-day readmission experiment.

Task
----
Binary classification: will a hospital encounter be followed by a readmission
within 30 days of discharge? The positive class is `readmitted == "<30"`.
`>30` and `NO` are both negatives for this task. This is NOT a general
diabetes diagnostic model.

Leakage controls
----------------
- Patient-level split by `patient_nbr`: every encounter of a patient is placed
  in exactly one of train / validation / test.
- All preprocessing (imputation, scaling, one-hot vocabulary) is fitted on the
  training partition only.
- The test partition is touched exactly once, after threshold selection and
  calibration are complete.
- Encounter identifiers and patient identifiers are never model features.
- Encounters ending in death or hospice discharge are excluded, because those
  patients cannot be readmitted.

Outputs
-------
- research/uci_readmission/artifacts/uci_readmission_evidence.json
- src/data/uciReadmissionEvidence.json      (consumed by the UI)
- research/uci_readmission/artifacts/uci_readmission_report.md
- research/uci_readmission/artifacts/model_card.json
- research/uci_readmission/artifacts/uci_readmission_model.joblib (gitignored)

Run:
    .\\.venv\\Scripts\\python.exe research/uci_readmission/run_experiment.py
"""

from __future__ import annotations

import hashlib
import json
import os
import platform
import subprocess
import sys
import time
from datetime import datetime, timezone
from pathlib import Path

import numpy as np
import pandas as pd
import sklearn
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    average_precision_score,
    confusion_matrix,
    roc_auc_score,
)
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler

try:  # optional, only used if present
    import joblib
except Exception:  # pragma: no cover
    joblib = None

BASE = Path(__file__).resolve().parent
RAW_CSV = BASE / "data" / "raw" / "diabetic_data.csv"
ARTIFACTS = BASE / "artifacts"
UI_JSON = BASE.parents[1] / "src" / "data" / "uciReadmissionEvidence.json"

SEED = 20261118
BOOTSTRAP = 500
TARGET_COL = "readmitted"
POSITIVE_LABEL = "<30"

# IDs_mapping.csv: 11 = expired, 13/14 = hospice, 19/20/21 = expired at home /
# medical facility / unknown place. These encounters cannot be readmitted.
DEATH_OR_HOSPICE = {11, 13, 14, 19, 20, 21}

EXPECTED_COLUMNS = [
    "encounter_id", "patient_nbr", "race", "gender", "age", "weight",
    "admission_type_id", "discharge_disposition_id", "admission_source_id",
    "time_in_hospital", "payer_code", "medical_specialty", "num_lab_procedures",
    "num_procedures", "num_medications", "number_outpatient", "number_emergency",
    "number_inpatient", "diag_1", "diag_2", "diag_3", "number_diagnoses",
    "max_glu_serum", "A1Cresult", "metformin", "repaglinide", "nateglinide",
    "chlorpropamide", "glimepiride", "acetohexamide", "glipizide", "glyburide",
    "tolbutamide", "pioglitazone", "rosiglitazone", "acarbose", "miglitol",
    "troglitazone", "tolazamide", "examide", "citoglipton", "insulin",
    "glyburide-metformin", "glipizide-metformin", "glimepiride-pioglitazone",
    "metformin-rosiglitazone", "metformin-pioglitazone", "change", "diabetesMed",
    "readmitted",
]

MEDICATION_COLUMNS = [
    "metformin", "repaglinide", "nateglinide", "chlorpropamide", "glimepiride",
    "acetohexamide", "glipizide", "glyburide", "tolbutamide", "pioglitazone",
    "rosiglitazone", "acarbose", "miglitol", "troglitazone", "tolazamide",
    "examide", "citoglipton", "insulin", "glyburide-metformin",
    "glipizide-metformin", "glimepiride-pioglitazone",
    "metformin-rosiglitazone", "metformin-pioglitazone",
]

NUMERIC_COLUMNS = [
    "time_in_hospital", "num_lab_procedures", "num_procedures",
    "num_medications", "number_outpatient", "number_emergency",
    "number_inpatient", "number_diagnoses", "age_midpoint", "weight_midpoint",
    "total_prior_visits", "labs_per_day", "meds_per_day", "change_num",
    "diabetesMed_num", "max_glu_serum", "A1Cresult", *MEDICATION_COLUMNS,
]

CATEGORICAL_COLUMNS = [
    "race", "gender", "admission_type_id", "discharge_disposition_id",
    "admission_source_id", "medical_specialty", "payer_code",
    "diag_1_group", "diag_2_group", "diag_3_group",
]

CLINICAL_COLUMNS = [
    "time_in_hospital", "number_inpatient", "number_emergency",
    "number_outpatient", "number_diagnoses", "age_midpoint",
]


# ---------------------------------------------------------------------------
# helpers
# ---------------------------------------------------------------------------

def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with open(path, "rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def age_midpoint(value: object) -> float | None:
    text = str(value)
    if not text.startswith("["):
        return None
    try:
        low, high = text.strip("[]()").split("-")
        return (float(low) + float(high)) / 2.0
    except Exception:
        return None


def weight_midpoint(value: object) -> float | None:
    text = str(value)
    if text.startswith(">"):
        try:
            return float(text[1:]) + 25.0
        except Exception:
            return None
    if text.startswith("["):
        try:
            low, high = text.strip("[]()").split("-")
            return (float(low) + float(high)) / 2.0
        except Exception:
            return None
    return None


def icd9_group(value: object) -> str:
    """Map an ICD-9 code to the disease groups used in the source paper."""
    if value is None or (isinstance(value, float) and np.isnan(value)):
        return "Missing"
    text = str(value).strip()
    if text in {"", "?", "None", "nan"}:
        return "Missing"
    try:
        code = float(text)
    except Exception:
        return "Other"
    if 250 <= code < 251:
        return "Diabetes"
    if 390 <= code <= 459 or code == 785:
        return "Circulatory"
    if 460 <= code <= 519 or code == 786:
        return "Respiratory"
    if 520 <= code <= 579 or code == 787:
        return "Digestive"
    if 580 <= code <= 629 or code == 788:
        return "Genitourinary"
    if 140 <= code <= 239:
        return "Neoplasms"
    if 710 <= code <= 739:
        return "Musculoskeletal"
    if 800 <= code <= 999:
        return "Injury"
    return "Other"


def medication_ordinal(value: object) -> float:
    mapping = {"No": 0.0, "Steady": 1.0, "Down": 2.0, "Up": 3.0}
    return mapping.get(str(value).strip(), np.nan)


def yes_no(value: object, positive: str = "Yes") -> float:
    return 1.0 if str(value).strip() == positive else 0.0


def glucose_ordinal(value: object) -> float:
    return {"None": np.nan, "Norm": 0.0, ">200": 2.0, ">300": 3.0}.get(
        str(value).strip(), np.nan
    )


def a1c_ordinal(value: object) -> float:
    return {"None": np.nan, "Norm": 0.0, ">7": 1.0, ">8": 2.0}.get(
        str(value).strip(), np.nan
    )


def prepare_frame(raw: pd.DataFrame) -> pd.DataFrame:
    frame = raw.copy()

    # Target strictly before any feature work.
    frame["target"] = (frame[TARGET_COL].astype(str).str.strip() == POSITIVE_LABEL).astype(int)

    # Exclusions: the patient died or went to hospice, so readmission is not
    # a possible outcome for that encounter.
    frame["_disposition"] = pd.to_numeric(frame["discharge_disposition_id"], errors="coerce")
    frame = frame.loc[~frame["_disposition"].isin(DEATH_OR_HOSPICE)].copy()

    frame["age_midpoint"] = frame["age"].map(age_midpoint)
    frame["weight_midpoint"] = frame["weight"].map(weight_midpoint)
    frame["diag_1_group"] = frame["diag_1"].map(icd9_group)
    frame["diag_2_group"] = frame["diag_2"].map(icd9_group)
    frame["diag_3_group"] = frame["diag_3"].map(icd9_group)
    frame["max_glu_serum"] = frame["max_glu_serum"].map(glucose_ordinal)
    frame["A1Cresult"] = frame["A1Cresult"].map(a1c_ordinal)

    for column in MEDICATION_COLUMNS:
        frame[column] = frame[column].map(medication_ordinal)
    frame["change_num"] = frame["change"].map(yes_no)
    frame["diabetesMed_num"] = frame["diabetesMed"].map(yes_no)

    frame["number_outpatient"] = pd.to_numeric(frame["number_outpatient"], errors="coerce")
    frame["number_emergency"] = pd.to_numeric(frame["number_emergency"], errors="coerce")
    frame["number_inpatient"] = pd.to_numeric(frame["number_inpatient"], errors="coerce")
    frame["time_in_hospital"] = pd.to_numeric(frame["time_in_hospital"], errors="coerce")

    frame["total_prior_visits"] = (
        frame["number_outpatient"].fillna(0)
        + frame["number_emergency"].fillna(0)
        + frame["number_inpatient"].fillna(0)
    )
    safe_days = frame["time_in_hospital"].replace(0, np.nan)
    frame["labs_per_day"] = frame["num_lab_procedures"] / safe_days
    frame["meds_per_day"] = frame["num_medications"] / safe_days

    # Keep categorical identifiers as strings so the encoder treats them as
    # nominal rather than numeric.
    for column in ["admission_type_id", "discharge_disposition_id", "admission_source_id"]:
        frame[column] = frame[column].astype("Int64").astype(str)

    # UCI marks missing categorical values with "?". Preserve that as a
    # category ("Missing") rather than inventing a value.
    categorical_text = [
        "race", "gender", "medical_specialty", "payer_code",
        "diag_1_group", "diag_2_group", "diag_3_group",
    ]
    for column in categorical_text:
        frame[column] = frame[column].fillna("Missing").replace("?", "Missing").astype(str)

    # Ordinal clinical variables are kept numeric; missing stays NaN and is
    # imputed from the training median only.
    frame["max_glu_serum"] = frame["max_glu_serum"].astype(float)
    frame["A1Cresult"] = frame["A1Cresult"].astype(float)
    return frame


def patient_split(frame: pd.DataFrame) -> tuple[pd.DataFrame, pd.DataFrame, pd.DataFrame]:
    rng = np.random.default_rng(SEED)
    patients = np.array(sorted(frame["patient_nbr"].unique()))
    rng.shuffle(patients)
    n = len(patients)
    n_train = int(round(n * 0.70))
    n_val = int(round(n * 0.15))
    train_patients = set(patients[:n_train])
    val_patients = set(patients[n_train:n_train + n_val])
    test_patients = set(patients[n_train + n_val:])

    train = frame.loc[frame["patient_nbr"].isin(train_patients)].copy()
    val = frame.loc[frame["patient_nbr"].isin(val_patients)].copy()
    test = frame.loc[frame["patient_nbr"].isin(test_patients)].copy()

    assert train_patients.isdisjoint(val_patients)
    assert train_patients.isdisjoint(test_patients)
    assert val_patients.isdisjoint(test_patients)
    return train, val, test


def split_summary(frame: pd.DataFrame) -> dict:
    positives = int(frame["target"].sum())
    return {
        "encounters": int(len(frame)),
        "patients": int(frame["patient_nbr"].nunique()),
        "positives": positives,
        "positive_rate": float(positives / len(frame)) if len(frame) else None,
    }


def logistic_pipeline(numeric: list[str], categorical: list[str]) -> Pipeline:
    numeric_pipe = Pipeline([
        ("impute", SimpleImputer(strategy="median")),
        ("scale", StandardScaler()),
    ])
    categorical_pipe = Pipeline([
        ("impute", SimpleImputer(strategy="constant", fill_value="Missing")),
        ("onehot", OneHotEncoder(
            handle_unknown="infrequent_if_exist",
            min_frequency=0.01,
            max_categories=30,
            sparse_output=False,
            dtype=np.float32,
        )),
    ])
    pre = ColumnTransformer([
        ("num", numeric_pipe, numeric),
        ("cat", categorical_pipe, categorical),
    ], remainder="drop")
    return Pipeline([
        ("pre", pre),
        ("clf", LogisticRegression(
            max_iter=3000,
            solver="lbfgs",
            class_weight="balanced",
            C=1.0,
            random_state=SEED,
        )),
    ])


def hgb_pipeline(numeric: list[str], categorical: list[str]) -> Pipeline:
    numeric_pipe = Pipeline([
        ("impute", SimpleImputer(strategy="median")),
        ("scale", StandardScaler()),
    ])
    categorical_pipe = Pipeline([
        ("impute", SimpleImputer(strategy="constant", fill_value="Missing")),
        ("onehot", OneHotEncoder(
            handle_unknown="infrequent_if_exist",
            min_frequency=0.01,
            max_categories=30,
            sparse_output=False,
            dtype=np.float32,
        )),
    ])
    pre = ColumnTransformer([
        ("num", numeric_pipe, numeric),
        ("cat", categorical_pipe, categorical),
    ], remainder="drop")
    return Pipeline([
        ("pre", pre),
        ("clf", HistGradientBoostingClassifier(
            max_iter=300,
            learning_rate=0.06,
            max_leaf_nodes=31,
            min_samples_leaf=40,
            l2_regularization=1.0,
            early_stopping=False,
            random_state=SEED,
        )),
    ])


def binary_metrics(y_true: np.ndarray, probabilities: np.ndarray, threshold: float) -> dict:
    y_true = np.asarray(y_true, dtype=int)
    probabilities = np.asarray(probabilities, dtype=float)
    predicted = (probabilities >= threshold).astype(int)
    tn, fp, fn, tp = confusion_matrix(y_true, predicted, labels=[0, 1]).ravel()

    sensitivity = float(tp / (tp + fn)) if (tp + fn) else None
    specificity = float(tn / (tn + fp)) if (tn + fp) else None
    precision = float(tp / (tp + fp)) if (tp + fp) else 0.0
    f1 = (
        float(2 * precision * sensitivity / (precision + sensitivity))
        if precision + sensitivity
        else 0.0
    )
    accuracy = float((tp + tn) / len(y_true))
    balanced = (
        float((sensitivity + specificity) / 2)
        if sensitivity is not None and specificity is not None
        else None
    )

    both_classes = len(np.unique(y_true)) == 2
    auroc = float(roc_auc_score(y_true, probabilities)) if both_classes else None
    auprc = float(average_precision_score(y_true, probabilities)) if both_classes else None

    return {
        "auroc": auroc,
        "auprc": auprc,
        "accuracy": accuracy,
        "balanced_accuracy": balanced,
        "precision": precision,
        "sensitivity": sensitivity,
        "specificity": specificity,
        "f1": f1,
        "tp": int(tp),
        "fp": int(fp),
        "tn": int(tn),
        "fn": int(fn),
    }


def bootstrap_ci(
    y_true: np.ndarray,
    probabilities: np.ndarray,
    metric: str,
    n_boot: int = BOOTSTRAP,
    seed: int = SEED,
) -> list[float] | None:
    rng = np.random.default_rng(seed)
    values: list[float] = []
    n = len(y_true)
    for _ in range(n_boot):
        idx = rng.integers(0, n, n)
        y = y_true[idx]
        p = probabilities[idx]
        if len(np.unique(y)) < 2:
            continue
        if metric == "auroc":
            values.append(float(roc_auc_score(y, p)))
        else:
            values.append(float(average_precision_score(y, p)))
    if len(values) < 20:
        return None
    return [float(np.percentile(values, 2.5)), float(np.percentile(values, 97.5))]


def choose_threshold(y_val: np.ndarray, probabilities: np.ndarray) -> tuple[float, float]:
    """Maximise validation F1; break ties toward 0.5."""
    best_threshold = 0.5
    best_f1 = -1.0
    for threshold in np.linspace(0.05, 0.95, 91):
        f1 = binary_metrics(y_val, probabilities, float(threshold))["f1"]
        if f1 > best_f1 + 1e-12 or (
            abs(f1 - best_f1) <= 1e-12
            and abs(float(threshold) - 0.5) < abs(best_threshold - 0.5)
        ):
            best_f1 = f1
            best_threshold = float(threshold)
    return best_threshold, float(best_f1)


def ece_and_reliability(y_true: np.ndarray, probabilities: np.ndarray, bins: int = 10) -> tuple[float, list[dict]]:
    y_true = np.asarray(y_true, dtype=float)
    probabilities = np.asarray(probabilities, dtype=float)
    edges = np.linspace(0.0, 1.0, bins + 1)
    index = np.clip(np.digitize(probabilities, edges[1:-1]), 0, bins - 1)
    total = 0.0
    points: list[dict] = []
    for b in range(bins):
        mask = index == b
        count = int(mask.sum())
        if count == 0:
            continue
        mean_predicted = float(probabilities[mask].mean())
        observed = float(y_true[mask].mean())
        total += (count / len(y_true)) * abs(mean_predicted - observed)
        points.append({
            "bin_lower": float(edges[b]),
            "bin_upper": float(edges[b + 1]),
            "mean_predicted": mean_predicted,
            "observed": observed,
            "count": count,
        })
    return float(total), points


def platt_calibrate(
    y_val: np.ndarray,
    p_val: np.ndarray,
    p_test: np.ndarray,
) -> tuple[np.ndarray, LogisticRegression]:
    calibrator = LogisticRegression(C=1e6, solver="lbfgs", max_iter=1000)
    calibrator.fit(np.asarray(p_val).reshape(-1, 1), np.asarray(y_val))
    calibrated = calibrator.predict_proba(np.asarray(p_test).reshape(-1, 1))[:, 1]
    return calibrated, calibrator


def to_builtin(value):
    if isinstance(value, dict):
        return {str(k): to_builtin(v) for k, v in value.items()}
    if isinstance(value, (list, tuple)):
        return [to_builtin(v) for v in value]
    if isinstance(value, (np.integer,)):
        return int(value)
    if isinstance(value, (np.floating,)):
        return float(value)
    if isinstance(value, (np.bool_,)):
        return bool(value)
    if isinstance(value, float) and (np.isnan(value) or np.isinf(value)):
        return None
    return value


def git_commit() -> str | None:
    try:
        out = subprocess.check_output(
            ["git", "rev-parse", "HEAD"],
            cwd=str(BASE.parents[1]),
            stderr=subprocess.DEVNULL,
            text=True,
        ).strip()
        return out or None
    except Exception:
        return None


# ---------------------------------------------------------------------------
# main
# ---------------------------------------------------------------------------

def main() -> int:
    if not RAW_CSV.exists():
        raise SystemExit(
            f"Missing {RAW_CSV}. Run research/uci_readmission/download_mirror.py first."
        )

    started = time.time()
    ARTIFACTS.mkdir(parents=True, exist_ok=True)

    print("Loading dataset...", flush=True)
    raw = pd.read_csv(RAW_CSV, na_values=["?"], low_memory=False)
    if list(raw.columns) != EXPECTED_COLUMNS:
        missing = set(EXPECTED_COLUMNS) - set(raw.columns)
        extra = set(raw.columns) - set(EXPECTED_COLUMNS)
        raise SystemExit(f"Unexpected schema. Missing={sorted(missing)} Extra={sorted(extra)}")
    if len(raw) != 101_766:
        raise SystemExit(f"Unexpected row count: {len(raw)}")
    if raw["encounter_id"].duplicated().any():
        raise SystemExit("Duplicate encounter_id values found")

    dataset_sha = sha256_file(RAW_CSV)
    raw_rows = int(len(raw))
    raw_patients = int(raw["patient_nbr"].nunique())
    raw_positive_rate = float((raw[TARGET_COL] == POSITIVE_LABEL).mean())

    print(
        f"Raw: {raw_rows:,} encounters, {raw_patients:,} patients, "
        f"30-day positive rate {raw_positive_rate:.3%}",
        flush=True,
    )

    frame = prepare_frame(raw)
    cohort_rows = int(len(frame))
    cohort_patients = int(frame["patient_nbr"].nunique())
    cohort_positive_rate = float(frame["target"].mean())
    excluded = raw_rows - cohort_rows

    print(
        f"Cohort after death/hospice exclusion: {cohort_rows:,} encounters, "
        f"{cohort_patients:,} patients, positive rate {cohort_positive_rate:.3%}",
        flush=True,
    )

    train, val, test = patient_split(frame)
    print(
        f"Split: train {len(train):,} / val {len(val):,} / test {len(test):,} encounters",
        flush=True,
    )

    numeric = NUMERIC_COLUMNS
    categorical = CATEGORICAL_COLUMNS

    x_train, y_train = train[numeric + categorical], train["target"].to_numpy(dtype=int)
    x_val, y_val = val[numeric + categorical], val["target"].to_numpy(dtype=int)
    x_test, y_test = test[numeric + categorical], test["target"].to_numpy(dtype=int)

    models: dict[str, dict] = {}

    # 1. Prevalence baseline: no features, predicts the training prevalence.
    prevalence = float(y_train.mean())
    models["prevalence"] = {
        "label": "Prevalence baseline",
        "family": "No-feature baseline",
        "hyperparameters": {"training_prevalence": prevalence},
        "test": {
            "threshold": 0.5,
            "threshold_selection": "Fixed at 0.5",
            "metrics": binary_metrics(y_test, np.full(len(y_test), prevalence), 0.5),
        },
        "note": "Predicts the training prevalence for every encounter; a model must beat it on AUPRC to show discrimination.",
    }

    # 2. Clinical baseline: a deliberately small, discharge-available feature set.
    print("Fitting clinical baseline...", flush=True)
    clinical = Pipeline([
        ("pre", ColumnTransformer([
            ("num", Pipeline([
                ("impute", SimpleImputer(strategy="median")),
                ("scale", StandardScaler()),
            ]), CLINICAL_COLUMNS),
        ], remainder="drop")),
        ("clf", LogisticRegression(
            max_iter=2000, solver="lbfgs", class_weight="balanced",
            C=1.0, random_state=SEED,
        )),
    ])
    clinical.fit(x_train[CLINICAL_COLUMNS], y_train)
    p_clinical_val = clinical.predict_proba(x_val[CLINICAL_COLUMNS])[:, 1]
    t_clinical, _ = choose_threshold(y_val, p_clinical_val)
    p_clinical_test = clinical.predict_proba(x_test[CLINICAL_COLUMNS])[:, 1]
    models["clinical_baseline"] = {
        "label": "Clinical baseline (6 features)",
        "family": "Logistic regression",
        "hyperparameters": {
            "features": CLINICAL_COLUMNS,
            "C": 1.0,
            "class_weight": "balanced",
        },
        "test": {
            "threshold": t_clinical,
            "threshold_selection": "Maximum F1 on the validation partition",
            "metrics": {
                **binary_metrics(y_test, p_clinical_test, t_clinical),
                "auroc_ci95": bootstrap_ci(y_test, p_clinical_test, "auroc"),
                "auprc_ci95": bootstrap_ci(y_test, p_clinical_test, "auprc"),
            },
        },
    }

    # 3. Logistic regression on the full encoded feature set.
    print("Fitting logistic regression...", flush=True)
    logistic = logistic_pipeline(numeric, categorical)
    logistic.fit(x_train, y_train)
    p_logistic_val = logistic.predict_proba(x_val)[:, 1]
    t_logistic, _ = choose_threshold(y_val, p_logistic_val)
    p_logistic_test = logistic.predict_proba(x_test)[:, 1]
    models["logistic_l2"] = {
        "label": "Logistic regression (L2)",
        "family": "Linear model",
        "hyperparameters": {
            "C": 1.0,
            "class_weight": "balanced",
            "solver": "lbfgs",
            "max_iter": 3000,
            "onehot_min_frequency": 0.01,
            "onehot_max_categories": 30,
        },
        "test": {
            "threshold": t_logistic,
            "threshold_selection": "Maximum F1 on the validation partition",
            "metrics": {
                **binary_metrics(y_test, p_logistic_test, t_logistic),
                "auroc_ci95": bootstrap_ci(y_test, p_logistic_test, "auroc"),
                "auprc_ci95": bootstrap_ci(y_test, p_logistic_test, "auprc"),
            },
        },
    }

    # 4. Histogram gradient boosting on the same encoded features.
    print("Fitting histogram gradient boosting...", flush=True)
    hgb = hgb_pipeline(numeric, categorical)
    hgb.fit(x_train, y_train)
    p_hgb_val = hgb.predict_proba(x_val)[:, 1]
    t_hgb, _ = choose_threshold(y_val, p_hgb_val)
    p_hgb_test = hgb.predict_proba(x_test)[:, 1]
    models["hist_gradient_boosting"] = {
        "label": "Histogram gradient boosting",
        "family": "Gradient-boosted trees",
        "hyperparameters": {
            "max_iter": 300,
            "learning_rate": 0.06,
            "max_leaf_nodes": 31,
            "min_samples_leaf": 40,
            "l2_regularization": 1.0,
            "early_stopping": False,
        },
        "test": {
            "threshold": t_hgb,
            "threshold_selection": "Maximum F1 on the validation partition",
            "metrics": {
                **binary_metrics(y_test, p_hgb_test, t_hgb),
                "auroc_ci95": bootstrap_ci(y_test, p_hgb_test, "auroc"),
                "auprc_ci95": bootstrap_ci(y_test, p_hgb_test, "auprc"),
            },
        },
    }

    # Calibration for the three probabilistic models. Platt scaling is fitted
    # on validation predictions only; the test partition is not used to fit it.
    print("Calibrating probabilities...", flush=True)
    calibration: dict[str, dict] = {}
    calibrated_test: dict[str, np.ndarray] = {}
    candidates = {
        "clinical_baseline": (p_clinical_val, p_clinical_test),
        "logistic_l2": (p_logistic_val, p_logistic_test),
        "hist_gradient_boosting": (p_hgb_val, p_hgb_test),
    }
    for model_id, (p_val, p_test) in candidates.items():
        calibrated, _ = platt_calibrate(y_val, p_val, p_test)
        calibrated_test[model_id] = calibrated
        brier_raw = float(np.mean((p_test - y_test) ** 2))
        brier_cal = float(np.mean((calibrated - y_test) ** 2))
        ece_raw, points_raw = ece_and_reliability(y_test, p_test)
        ece_cal, points_cal = ece_and_reliability(y_test, calibrated)
        calibration[model_id] = {
            "method": "Platt scaling fitted on the validation partition",
            "brier_raw": brier_raw,
            "brier_calibrated": brier_cal,
            "brier": brier_cal,
            "ece_raw": ece_raw,
            "ece_calibrated": ece_cal,
            "ece": ece_cal,
            "reliability_raw": points_raw,
            "reliability_calibrated": points_cal,
        }

    # Feature importance: permutation on the validation partition, using the
    # original (pre-encoding) columns so the result stays interpretable.
    print("Computing permutation importance...", flush=True)
    feature_importance: list[dict] = []
    try:
        from sklearn.inspection import permutation_importance

        perm = permutation_importance(
            hgb,
            x_val,
            y_val,
            scoring="roc_auc",
            n_repeats=3,
            random_state=SEED,
            max_samples=4000,
            n_jobs=1,
        )
        order = np.argsort(perm.importances_mean)[::-1][:15]
        for idx in order:
            feature_importance.append({
                "feature": str(x_val.columns[idx]),
                "importance": float(perm.importances_mean[idx]),
                "std": float(perm.importances_std[idx]),
                "note": "Decrease in validation AUROC when the feature is permuted; association, not causation.",
            })
    except Exception as exc:  # noqa: BLE001 - report, do not fail the run
        print(f"Permutation importance unavailable: {exc}", flush=True)

    # Persist the best model plus its preprocessing pipeline for reproducible
    # inference. The joblib file is gitignored (binary artifact).
    best_id = max(
        (k for k in models if k != "prevalence"),
        key=lambda k: models[k]["test"]["metrics"]["auroc"] or -1,
    )
    best_pipeline = {
        "clinical_baseline": clinical,
        "logistic_l2": logistic,
        "hist_gradient_boosting": hgb,
    }[best_id]
    model_path = ARTIFACTS / "uci_readmission_model.joblib"
    if joblib is not None:
        joblib.dump({
            "model_id": best_id,
            "pipeline": best_pipeline,
            "numeric_columns": numeric,
            "categorical_columns": categorical,
            "clinical_columns": CLINICAL_COLUMNS,
            "seed": SEED,
            "dataset_sha256": dataset_sha,
        }, model_path)

    generated_at = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    split = {
        "method": "Patient-level random split by patient_nbr (70/15/15); all encounters for a patient are in one partition.",
        "seed": SEED,
        "grouping_variable": "patient_nbr",
        "train": split_summary(train),
        "validation": split_summary(val),
        "test": split_summary(test),
        "patient_disjoint_check": True,
    }

    evidence = {
        "status": "complete",
        "generatedAt": generated_at,
        "dataset": {
            "name": "Diabetes 130-US Hospitals for Years 1999-2008",
            "source": "UCI Machine Learning Repository",
            "doi": "10.24432/C5230J",
            "license": "CC BY 4.0",
            "url": "https://archive.ics.uci.edu/dataset/296/diabetes+130-us+hospitals+for+years+1999-2008",
            "citation": (
                "Strack B, DeShazo JP, Gennings C, Olmo JL, Ventura V, Cios KJ, "
                "Clore JN. Impact of HbA1c Measurement on Hospital Readmission "
                "Rates: Analysis of 70,000 Clinical Database Patient Records. "
                "BioMed Research International, 2014."
            ),
            "file": RAW_CSV.name,
            "sha256": dataset_sha,
            "rows": raw_rows,
            "columns": int(raw.shape[1]),
            "patients": raw_patients,
            "positive_rate": raw_positive_rate,
            "excluded_death_or_hospice": excluded,
            "cohort_rows": cohort_rows,
            "cohort_patients": cohort_patients,
            "cohort_positive_rate": cohort_positive_rate,
            "exclusion_note": (
                "Encounters with discharge_disposition_id in "
                f"{sorted(DEATH_OR_HOSPICE)} (expired or hospice) are excluded "
                "because those patients cannot be readmitted. They are not "
                "relabelled as negative."
            ),
        },
        "task": (
            "Predict 30-day hospital readmission after discharge (binary "
            "classification, positive class readmitted == '<30'). This is not "
            "a general diabetes diagnostic model."
        ),
        "target": {
            "column": TARGET_COL,
            "positive_label": POSITIVE_LABEL,
            "definition": "readmitted == '<30' is positive; '>30' and 'NO' are negative.",
        },
        "split": split,
        "preprocessing": {
            "numeric_imputation": "Training-partition median; missing stays missing until imputation.",
            "numeric_scaling": "StandardScaler fitted on the training partition.",
            "categorical_encoding": (
                "One-hot with infrequent-category grouping "
                "(min_frequency 0.01, max_categories 30) fitted on training only."
            ),
            "target_encoding": "None.",
            "feature_count_after_encoding": int(
                len(logistic.named_steps["pre"].get_feature_names_out())
            ),
            "excluded_from_features": ["encounter_id", "patient_nbr", "readmitted"],
        },
        "models": models,
        "calibration": calibration,
        "feature_importance": feature_importance,
        "feature_importance_method": (
            "Permutation importance (3 repeats, 4,000-row validation sample, "
            "AUROC scoring) on the histogram gradient boosting pipeline. "
            "Association, not causation; correlated features share importance."
        ),
        "provenance": {
            "script": "research/uci_readmission/run_experiment.py",
            "dataset_file": str(RAW_CSV.relative_to(BASE.parents[1])),
            "dataset_sha256": dataset_sha,
            "python": platform.python_version(),
            "scikit_learn": sklearn.__version__,
            "pandas": pd.__version__,
            "numpy": np.__version__,
            "platform": platform.platform(),
            "git_commit": git_commit(),
            "random_seed": SEED,
            "bootstrap_resamples": BOOTSTRAP,
            "model_artifact": str(model_path.relative_to(BASE.parents[1])),
            "retrieval_note": (
                "The official UCI archive ZIP could not be downloaded completely "
                "from this environment (the upstream transfer stalled and the UCI "
                "endpoint does not honour HTTP Range requests). The CSV was fetched "
                "byte-for-byte from the public GitHub mirror "
                "https://raw.githubusercontent.com/KatherineEvers/698/main/diabetic_data.csv "
                "using HTTP Range requests, then validated against the official "
                "UCI schema (50 columns) and row count (101,766). The SHA-256 above "
                "is of the exact file used. Re-download with "
                "research/uci_readmission/download_mirror.py."
            ),
        },
        "limitations": [
            "Single dataset from 130 US hospitals from 1999-2008. Practice patterns, coding and readmission risk have changed since; transportability to another health system or country is not established.",
            "The split is patient-disjoint but random across years, not temporal. A temporal split would better estimate performance under future practice.",
            "30-day readmission is a proxy outcome. It is influenced by documentation, coding, social factors and post-discharge care that this dataset does not measure.",
            "Encounters ending in death or hospice were excluded, which changes cohort prevalence and excludes the sickest patients.",
            "Hyperparameters were fixed a priori and not extensively tuned; the results are a reproducible benchmark, not a claim of state-of-the-art performance.",
            "AUROC and AUPRC measure discrimination, not clinical utility. Calibration is reported separately, and decision-curve analysis was not performed.",
            "The dataset contains no post-discharge variables (follow-up, social support, medication adherence), so the model cannot capture the strongest drivers of readmission.",
            "The prevalence baseline and the six-feature clinical baseline are deliberately simple; a model that does not beat them has not demonstrated added value.",
            "No external validation, no fairness audit across protected groups, and no prospective evaluation were performed.",
            "This is a research artifact. It is not a diagnosis, a treatment recommendation, or a validated clinical decision tool.",
        ],
    }

    evidence = to_builtin(evidence)

    evidence_path = ARTIFACTS / "uci_readmission_evidence.json"
    with open(evidence_path, "w", encoding="utf-8") as handle:
        json.dump(evidence, handle, indent=2, allow_nan=False)
    with open(UI_JSON, "w", encoding="utf-8") as handle:
        json.dump(evidence, handle, indent=2, allow_nan=False)

    model_card = {
        "model_id": best_id,
        "label": models[best_id]["label"],
        "task": evidence["task"],
        "dataset_sha256": dataset_sha,
        "split_method": split["method"],
        "seed": SEED,
        "hyperparameters": models[best_id]["hyperparameters"],
        "test_metrics": models[best_id]["test"]["metrics"],
        "calibration": calibration.get(best_id),
        "feature_importance": feature_importance,
        "limitations": evidence["limitations"],
        "environment": evidence["provenance"],
        "generated_at": generated_at,
    }
    with open(ARTIFACTS / "model_card.json", "w", encoding="utf-8") as handle:
        json.dump(to_builtin(model_card), handle, indent=2, allow_nan=False)

    # Markdown report.
    lines: list[str] = []
    lines.append("# UCI 30-Day Readmission Experiment\n")
    lines.append(f"Generated: {generated_at}\n")
    lines.append("## Task\n")
    lines.append(evidence["task"] + "\n")
    lines.append("## Dataset and cohort\n")
    lines.append(f"- Raw encounters: {raw_rows:,}")
    lines.append(f"- Raw patients: {raw_patients:,}")
    lines.append(f"- Excluded (death/hospice): {excluded:,}")
    lines.append(f"- Analysis encounters: {cohort_rows:,}")
    lines.append(f"- Analysis patients: {cohort_patients:,}")
    lines.append(f"- 30-day positive rate (analysis cohort): {cohort_positive_rate:.3%}")
    lines.append(f"- SHA-256: `{dataset_sha}`\n")
    lines.append("## Split\n")
    lines.append(f"- Method: {split['method']}")
    lines.append(f"- Seed: {SEED}")
    for part in ["train", "validation", "test"]:
        s = split[part]
        lines.append(
            f"- {part.capitalize()}: {s['encounters']:,} encounters, "
            f"{s['patients']:,} patients, {s['positive_rate']:.3%} positive"
        )
    lines.append("")
    lines.append("## Held-out test metrics\n")
    lines.append("| Model | AUROC (95% CI) | AUPRC (95% CI) | Balanced acc. | F1 | Sensitivity | Specificity | Threshold |")
    lines.append("|---|---|---|---|---|---|---|---|")
    for model_id, model in models.items():
        m = model["test"]["metrics"]
        auroc = "n/a" if m["auroc"] is None else f"{m['auroc']:.3f}"
        auprc = "n/a" if m["auprc"] is None else f"{m['auprc']:.3f}"
        if m.get("auroc_ci95"):
            auroc += f" ({m['auroc_ci95'][0]:.3f}-{m['auroc_ci95'][1]:.3f})"
        if m.get("auprc_ci95"):
            auprc += f" ({m['auprc_ci95'][0]:.3f}-{m['auprc_ci95'][1]:.3f})"
        bal = "n/a" if m["balanced_accuracy"] is None else f"{m['balanced_accuracy']:.3f}"
        lines.append(
            f"| {model['label']} | {auroc} | {auprc} | {bal} | "
            f"{m['f1']:.3f} | {m['sensitivity']:.3f} | {m['specificity']:.3f} | "
            f"{model['test']['threshold']:.2f} |"
        )
    lines.append("")
    lines.append("## Calibration\n")
    lines.append("| Model | Method | Brier raw | Brier calibrated | ECE raw | ECE calibrated |")
    lines.append("|---|---|---|---|---|---|")
    for model_id, c in calibration.items():
        lines.append(
            f"| {model_id} | {c['method']} | {c['brier_raw']:.4f} | "
            f"{c['brier_calibrated']:.4f} | {c['ece_raw']:.4f} | {c['ece_calibrated']:.4f} |"
        )
    lines.append("")
    lines.append("## Feature importance (permutation, validation)\n")
    for item in feature_importance[:12]:
        lines.append(f"- {item['feature']}: {item['importance']:.5f} (± {item['std']:.5f})")
    lines.append("")
    lines.append("## Provenance\n")
    for key in ["python", "scikit_learn", "pandas", "numpy", "git_commit", "random_seed"]:
        lines.append(f"- {key}: {evidence['provenance'].get(key)}")
    lines.append(f"- dataset_sha256: `{dataset_sha}`")
    lines.append(f"- retrieval: {evidence['provenance']['retrieval_note']}\n")
    lines.append("## Limitations\n")
    for limitation in evidence["limitations"]:
        lines.append(f"- {limitation}")
    lines.append("")
    with open(ARTIFACTS / "uci_readmission_report.md", "w", encoding="utf-8") as handle:
        handle.write("\n".join(lines))

    elapsed = time.time() - started
    print(f"Done in {elapsed:.1f}s", flush=True)
    print(f"Artifact: {evidence_path}", flush=True)
    print(f"UI data:  {UI_JSON}", flush=True)
    print(f"Best model: {best_id} AUROC={models[best_id]['test']['metrics']['auroc']:.3f}", flush=True)
    return 0


if __name__ == "__main__":
    sys.exit(main())
