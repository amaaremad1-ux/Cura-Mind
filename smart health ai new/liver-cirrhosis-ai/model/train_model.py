"""
Non-invasive liver cirrhosis detection — dataset simulation and model training.

WHAT THIS SCRIPT DOES
    1. Simulates a synthetic hepatology-referral cohort of `N_SAMPLES` patients.
    2. Derives eight routine laboratory / demographic features from a latent
       fibrosis-severity variable, so the features carry real physiological
       structure rather than random noise.
    3. Trains a RandomForestClassifier on 80% and evaluates it on the held-out
       20%.
    4. Saves the fitted scikit-learn Pipeline to `model/model.pkl` (joblib) and
       writes an honest model card to `model/model_card.json`.

IMPORTANT — READ BEFORE USING THE OUTPUT
    The training data is SIMULATED. It is generated from textbook relationships
    between liver-synthetic function, portal hypertension and routine bloods.
    No real patient contributed to it. The resulting model therefore
    demonstrates a pipeline; it is not validated against any real cohort, it
    has no regulatory status, and it must not be used to make a clinical
    decision about a real person. Real non-invasive fibrosis assessment uses
    validated instruments (FIB-4, APRI, ELF, transient elastography) interpreted
    by a clinician.

Run with:
    python model/train_model.py
"""

from __future__ import annotations

import json
import platform
import sys
from datetime import datetime, timezone
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
import sklearn
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import (
    accuracy_score,
    average_precision_score,
    brier_score_loss,
    classification_report,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
    roc_auc_score,
)
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline

# --------------------------------------------------------------------------- #
# Configuration
# --------------------------------------------------------------------------- #

RNG_SEED = 20261027
N_SAMPLES = 4000
CIRRHOSIS_PREVALENCE = 0.38
TEST_SIZE = 0.20

HERE = Path(__file__).resolve().parent
MODEL_PATH = HERE / "model.pkl"
CARD_PATH = HERE / "model_card.json"

#: Canonical feature order. The backend and the dashboard must match this exactly.
FEATURES = ["Age", "Gender", "Bilirubin", "Albumin", "AST", "ALT", "Platelets", "INR"]

UNITS = {
    "Age": "years",
    "Gender": "1 = male, 0 = female",
    "Bilirubin": "mg/dL (total)",
    "Albumin": "g/dL",
    "AST": "U/L",
    "ALT": "U/L",
    "Platelets": "x10^9/L",
    "INR": "ratio",
}

#: Reference intervals for a healthy adult, used only for the printed report.
REFERENCE = {
    "Age": (18, 90),
    "Bilirubin": (0.1, 1.2),
    "Albumin": (3.5, 5.0),
    "AST": (10, 40),
    "ALT": (7, 56),
    "Platelets": (150, 400),
    "INR": (0.8, 1.2),
}


# --------------------------------------------------------------------------- #
# Synthetic cohort
# --------------------------------------------------------------------------- #

def _clip(series: np.ndarray, lo: float, hi: float) -> np.ndarray:
    return np.clip(series, lo, hi)


def simulate_cohort(n: int, seed: int = RNG_SEED) -> pd.DataFrame:
    """Build a synthetic cohort whose labs follow known hepatic pathophysiology.

    A single latent severity variable `sev` in [0, 1] drives every feature:

        Bilirubin   rises  — impaired conjugation and excretion
        Albumin     falls  — loss of hepatic synthetic capacity
        INR         rises  — loss of clotting-factor synthesis (factor VII first)
        Platelets   fall   — portal hypertension -> splenic sequestration
        AST, ALT    rise   — hepatocyte injury; AST overtakes ALT as fibrosis
                             advances (the De Ritis ratio inverts past ~1.0)
        Age         rises  — cumulative exposure
        Gender      skews male — alcohol-related and viral cirrhosis predominate

    Deliberate confounders keep the task from being trivially separable, because
    a model that scores 1.00 AUC on simulated data is a model that has learned
    the generator rather than the disease:
      * ~9% of non-cirrhotic patients carry NAFLD or alcohol use with raised
        transaminases and mildly low platelets from unrelated causes.
      * ~14% of cirrhotic patients are well compensated, with near-normal
        albumin, INR and platelets at the time of the blood draw.
    """
    rng = np.random.default_rng(seed)

    # Latent severity. Cases spread towards 1, controls concentrate near 0, but
    # the two distributions overlap — that overlap is the realistic part.
    y = (rng.random(n) < CIRRHOSIS_PREVALENCE).astype(int)
    sev = np.where(y == 1, rng.beta(3.2, 1.7, n), rng.beta(1.1, 3.2, n))

    # -- well-compensated cirrhosis: severity is suppressed for a slice of cases
    compensated = (y == 1) & (rng.random(n) < 0.14)
    sev = np.where(compensated, sev * rng.uniform(0.15, 0.45, n), sev)

    # -- confounded controls: another liver problem raises the same markers
    confounded = (y == 0) & (rng.random(n) < 0.09)
    conf_boost = np.where(confounded, rng.uniform(0.25, 0.60, n), 0.0)

    eff = _clip(sev + conf_boost * 0.8, 0.0, 1.0)

    # Multiplicative biological noise (log-normal keeps values positive).
    def noisy(scale: float) -> np.ndarray:
        return rng.lognormal(mean=0.0, sigma=scale, size=n)

    age = _clip(np.round(rng.normal(46 + 16 * eff, 11.0)), 18, 92)
    p_male = _clip(0.42 + 0.22 * eff, 0.05, 0.95)
    gender = (rng.random(n) < p_male).astype(int)

    bilirubin = _clip((0.55 + 3.60 * eff ** 1.25) * noisy(0.22), 0.15, 28.0)
    albumin = _clip((4.45 - 1.55 * eff) * noisy(0.045), 1.4, 5.6)
    inr = _clip((1.00 + 0.78 * eff ** 1.10) * noisy(0.055), 0.80, 4.20)

    ast = _clip((24.0 + 105.0 * eff ** 1.15) * noisy(0.30), 6.0, 900.0)
    alt = _clip((23.0 + 62.0 * eff ** 1.30) * noisy(0.32), 4.0, 800.0)

    platelets = _clip(np.round((292.0 - 205.0 * eff) * noisy(0.13)), 18.0, 520.0)

    df = pd.DataFrame(
        {
            "Age": age.astype(float),
            "Gender": gender.astype(float),
            "Bilirubin": np.round(bilirubin, 2),
            "Albumin": np.round(albumin, 2),
            "AST": np.round(ast, 1),
            "ALT": np.round(alt, 1),
            "Platelets": platelets.astype(float),
            "INR": np.round(inr, 2),
            "Cirrhosis": y.astype(int),
        }
    )
    return df


def add_guideline_indices(df: pd.DataFrame) -> pd.DataFrame:
    """Append FIB-4 and APRI — the two indices guidelines actually recommend.

    These are computed, not learned, and are reported alongside the model so the
    reader can compare a black-box classifier against transparent arithmetic.

        FIB-4 = (Age x AST) / (Platelets x sqrt(ALT))
        APRI  = (AST / AST upper-limit-of-normal) / Platelets x 100
    """
    out = df.copy()
    ast_uln = 40.0  # institutional upper limit of normal for AST, U/L

    fib4 = (out["Age"] * out["AST"]) / (out["Platelets"] * np.sqrt(out["ALT"]))
    apri = (out["AST"] / ast_uln) / out["Platelets"] * 100.0

    out["FIB4"] = np.round(fib4.replace([np.inf, -np.inf], np.nan), 3)
    out["APRI"] = np.round(apri.replace([np.inf, -np.inf], np.nan), 3)
    return out


# --------------------------------------------------------------------------- #
# Training
# --------------------------------------------------------------------------- #

def build_model() -> Pipeline:
    """Random forest in a Pipeline so the saved artifact is self-describing."""
    return Pipeline(
        steps=[
            (
                "classifier",
                RandomForestClassifier(
                    n_estimators=600,
                    criterion="gini",
                    max_depth=None,
                    min_samples_split=4,
                    min_samples_leaf=2,
                    max_features="sqrt",
                    class_weight="balanced_subsample",
                    bootstrap=True,
                    oob_score=True,
                    n_jobs=-1,
                    random_state=RNG_SEED,
                ),
            )
        ]
    )


def evaluate(model: Pipeline, X_test: pd.DataFrame, y_test: np.ndarray) -> dict:
    proba = model.predict_proba(X_test)[:, 1]
    pred = (proba >= 0.5).astype(int)
    tn, fp, fn, tp = confusion_matrix(y_test, pred, labels=[0, 1]).ravel()

    return {
        "n_test": int(len(y_test)),
        "accuracy": round(float(accuracy_score(y_test, pred)), 4),
        "precision": round(float(precision_score(y_test, pred, zero_division=0)), 4),
        "recall_sensitivity": round(float(recall_score(y_test, pred, zero_division=0)), 4),
        "f1": round(float(f1_score(y_test, pred, zero_division=0)), 4),
        "specificity": round(float(tn / (tn + fp)) if (tn + fp) else 0.0, 4),
        "roc_auc": round(float(roc_auc_score(y_test, proba)), 4),
        "average_precision": round(float(average_precision_score(y_test, proba)), 4),
        "brier_score": round(float(brier_score_loss(y_test, proba)), 4),
        "confusion_matrix": {"tn": int(tn), "fp": int(fp), "fn": int(fn), "tp": int(tp)},
    }


def main() -> int:
    print("=" * 74)
    print(" NON-INVASIVE LIVER CIRRHOSIS DETECTION — MODEL TRAINING")
    print("=" * 74)
    print(f" Python {sys.version.split()[0]} · numpy {np.__version__} · "
          f"pandas {pd.__version__} · scikit-learn {sklearn.__version__}")
    print(f" Platform: {platform.system()} {platform.release()} ({platform.machine()})")
    print()
    print(" [!] The cohort below is SIMULATED from textbook hepatic physiology.")
    print("     The trained model is a pipeline demonstration, NOT a clinical tool.")
    print()

    # -- 1. simulate -------------------------------------------------------- #
    print(f" 1/5  Simulating {N_SAMPLES} synthetic patients "
          f"(target cirrhosis prevalence {CIRRHOSIS_PREVALENCE:.0%}) ...")
    df = add_guideline_indices(simulate_cohort(N_SAMPLES))
    achieved = float(df["Cirrhosis"].mean())
    print(f"      achieved prevalence {achieved:.1%}  "
          f"(cases {int(df['Cirrhosis'].sum())}, controls {int((df['Cirrhosis'] == 0).sum())})")

    # -- 2. describe -------------------------------------------------------- #
    print("\n 2/5  Cohort summary (mean +/- SD by class):")
    summary = (
        df.groupby("Cirrhosis")[FEATURES + ["FIB4", "APRI"]]
        .agg(["mean", "std"])
        .round(2)
    )
    with pd.option_context("display.max_columns", None, "display.width", 200):
        print(summary.to_string())

    print("\n      Reference intervals used for the synthetic generator:")
    for k, (lo, hi) in REFERENCE.items():
        print(f"        {k:<11} {lo} - {hi} {UNITS.get(k, '')}")

    print("\n      Guideline indices on the same cohort (computed, not learned):")
    for label, sub in (("cirrhosis", df[df["Cirrhosis"] == 1]), ("no cirrhosis", df[df["Cirrhosis"] == 0])):
        print(f"        {label:<14} FIB-4 median {sub['FIB4'].median():.2f}   "
              f"APRI median {sub['APRI'].median():.2f}")

    # -- 3. split ----------------------------------------------------------- #
    X = df[FEATURES].astype(float)
    y = df["Cirrhosis"].to_numpy(dtype=int)
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=TEST_SIZE, random_state=RNG_SEED, stratify=y
    )
    print(f"\n 3/5  Split: {len(X_train)} train / {len(X_test)} test (stratified)")

    # -- 4. fit ------------------------------------------------------------- #
    print("\n 4/5  Fitting RandomForestClassifier (600 trees, balanced_subsample) ...")
    model = build_model()
    model.fit(X_train, y_train)
    oob = float(model.named_steps["classifier"].oob_score_)
    print(f"      out-of-bag score {oob:.4f}")

    metrics = evaluate(model, X_test, y_test)
    print("\n      Held-out performance:")
    for k, v in metrics.items():
        if k != "confusion_matrix":
            print(f"        {k:<20} {v}")
    cm = metrics["confusion_matrix"]
    print(f"        confusion matrix   TN {cm['tn']}  FP {cm['fp']}  FN {cm['fn']}  TP {cm['tp']}")

    print("\n      Classification report:")
    print(classification_report(y_test, (model.predict_proba(X_test)[:, 1] >= 0.5).astype(int),
                                target_names=["no cirrhosis", "cirrhosis"], digits=3))

    importances = pd.Series(
        model.named_steps["classifier"].feature_importances_, index=FEATURES
    ).sort_values(ascending=False)
    print("      Permutation-free (impurity) feature importances:")
    for name, val in importances.items():
        bar = "#" * int(round(val * 40))
        print(f"        {name:<11} {val:.4f}  {bar}")

    # -- 5. persist --------------------------------------------------------- #
    print(f"\n 5/5  Saving artefacts to {HERE}")
    joblib.dump(model, MODEL_PATH, compress=3)
    print(f"      wrote {MODEL_PATH.name}  ({MODEL_PATH.stat().st_size / 1024:.1f} KB)")

    card = {
        "name": "synthetic-cirrhosis-random-forest",
        "version": "1.0.0",
        "created_utc": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "task": "Binary classification — presence of liver cirrhosis",
        "algorithm": "sklearn.ensemble.RandomForestClassifier inside a sklearn.pipeline.Pipeline",
        "features": FEATURES,
        "feature_units": UNITS,
        "reference_intervals": {k: list(v) for k, v in REFERENCE.items()},
        "decision_threshold": 0.5,
        "label": {"name": "Cirrhosis", "positive": 1, "negative": 0},
        "training_data": {
            "source": "SIMULATED — generated by simulate_cohort() in this file",
            "n_total": int(len(df)),
            "n_train": int(len(X_train)),
            "n_test": int(len(X_test)),
            "prevalence_target": CIRRHOSIS_PREVALENCE,
            "prevalence_achieved": round(achieved, 4),
            "random_seed": RNG_SEED,
            "known_confounders_modelled": [
                "9% of controls carry NAFLD or alcohol use with raised transaminases",
                "14% of cases are well-compensated with near-normal synthetic function",
            ],
        },
        "metrics_holdout": metrics,
        "out_of_bag_score": round(oob, 4),
        "feature_importances": {k: round(float(v), 4) for k, v in importances.items()},
        "guideline_indices_reported_not_learned": {
            "FIB4": "(Age x AST) / (Platelets x sqrt(ALT)); >2.67 suggests advanced fibrosis, <1.30 argues against it (<2.0 if age >= 65)",
            "APRI": "(AST / AST_ULN) / Platelets x 100; >1.5 suggests advanced fibrosis, >2.0 is suggestive of cirrhosis (WHO 2015)",
        },
        "limitations": [
            "Trained entirely on simulated data. No real patient contributed.",
            "Not validated on any external or real-world cohort.",
            "No regulatory clearance. Not a medical device.",
            "Cannot distinguish cirrhosis aetiology, decompensation state or fibrosis stage.",
            "Omits variables that matter clinically: BMI, diabetes, alcohol intake, viral serology, elastography.",
            "A probability from this model is not a diagnosis.",
        ],
        "intended_use": "Demonstration of an end-to-end ML pipeline (train -> serve -> UI) for a teaching prototype.",
        "environment": {
            "python": sys.version.split()[0],
            "scikit_learn": sklearn.__version__,
            "numpy": np.__version__,
            "pandas": pd.__version__,
        },
    }
    CARD_PATH.write_text(json.dumps(card, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"      wrote {CARD_PATH.name}")

    # round-trip check: the artifact must reload and reproduce the prediction
    reloaded = joblib.load(MODEL_PATH)
    sample = X_test.iloc[[0]]
    if not np.allclose(reloaded.predict_proba(sample), model.predict_proba(sample)):
        print("\n [X] Round-trip verification FAILED — saved model disagrees with the fitted model.")
        return 1
    print("\n      round-trip verification OK (reloaded model reproduces predictions)")

    print("\n" + "=" * 74)
    print(" TRAINING COMPLETE")
    print("=" * 74)
    print(" Next, start the two services in separate terminals:\n")
    print("   # terminal 1 — API")
    print("   uvicorn backend.main:app --host 127.0.0.1 --port 8000 --reload\n")
    print("   # terminal 2 — dashboard")
    print("   streamlit run frontend/app.py\n")
    print(" Then open http://127.0.0.1:8000/docs for the interactive API schema.")
    print("=" * 74)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
