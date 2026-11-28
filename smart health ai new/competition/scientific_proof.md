# Scientific Proof — UCI 30-Day Readmission Experiment

**Status:** complete, reproducible, artifact-backed.
**Dataset:** UCI Diabetes 130-US Hospitals for Years 1999–2008.
**Task:** predict 30-day hospital readmission after discharge. **Not** general diabetes diagnosis.
**Artifact:** `src/data/uciReadmissionEvidence.json` (generated 2026-11-18T21:59:01Z).
**Pipeline:** `research/uci_readmission/run_experiment.py`.

## 1. Why this experiment exists

The application makes risk and research claims. A claim without a held-out benchmark is marketing. This experiment provides a real, inspectable result on a public dataset, including where the model is weak. It is deliberately reported as a modest benchmark, not as state-of-the-art.

## 2. Dataset provenance

| Item | Value |
|---|---|
| Name | Diabetes 130-US Hospitals for Years 1999–2008 |
| Source | UCI Machine Learning Repository, dataset 296 |
| DOI | 10.24432/C5230J |
| Licence | CC BY 4.0 |
| Official URL | https://archive.ics.uci.edu/dataset/296/diabetes+130-us+hospitals+for+years+1999-2008 |
| File used | `diabetic_data.csv` |
| Rows | 101,766 encounters |
| Columns | 50 |
| Unique patients | 71,518 |
| SHA-256 | `0689e7ec031237dc63031b938805c48377748761a3b26acab621567afa24df97` |
| Retrieval | Public GitHub mirror via HTTP Range, validated against the official schema and row count |

**Retrieval disclosure:** the official UCI ZIP could not be downloaded completely from this environment — the upstream transfer stalled around 2 MB and the endpoint did not honour HTTP Range requests. The CSV was fetched byte-for-byte from the public mirror `https://raw.githubusercontent.com/KatherineEvers/698/main/diabetic_data.csv` using Range requests, then validated: 19,159,383 bytes, 50 columns, 101,766 rows, no duplicate encounter IDs. The SHA-256 above is of the exact file used. The mirror is disclosed in the artifact and on the evidence page. This is a limitation, not a hidden substitution.

**De-identification:** the dataset is de-identified; `encounter_id` and `patient_nbr` are study identifiers, not direct identifiers. Neither is used as a model feature.

## 3. Cohort construction

- Raw: 101,766 encounters, 71,518 patients, 30-day positive rate **11.160%**.
- Excluded: **2,423** encounters with `discharge_disposition_id` in {11, 13, 14, 19, 20, 21} (expired or hospice). These patients cannot be readmitted; they are removed, not relabelled negative.
- Analysis cohort: **99,343 encounters, 69,990 patients**, positive rate **11.389%**.

## 4. Split (leakage control)

| Partition | Encounters | Patients | 30-day positives | Positive rate |
|---|---|---|---|---|
| Train | 69,621 | 48,993 | 7,971 | 11.449% |
| Validation | 14,845 | 10,498 | 1,692 | 11.398% |
| Test | 14,877 | 10,499 | 1,651 | 11.098% |

- Split by `patient_nbr`: all encounters for a patient are in exactly one partition.
- 70/15/15 by patient, seed **20261118**.
- All imputation, scaling and one-hot vocabulary are fitted on the training partition only.
- Threshold selection and probability calibration use the validation partition only.
- The test partition is evaluated once.
- Patient-disjointness is asserted in code.

**Limitation:** the split is random across years, not temporal. A temporal split would better estimate future performance.

## 5. Models

1. **Prevalence baseline** — predicts the training positive rate for every encounter.
2. **Clinical baseline** — logistic regression on 6 discharge-available variables: time in hospital, prior inpatient/emergency/outpatient visits, number of diagnoses, age midpoint.
3. **Logistic regression (L2)** — full encoded feature set, balanced class weights.
4. **Histogram gradient boosting** — full encoded feature set, 300 iterations, learning rate 0.06, 31 leaves, min 40 samples/leaf, L2 1.0.

All models use the same patient-disjoint test set. Thresholds maximise validation F1.

## 6. Held-out test metrics (actual)

| Model | AUROC (95% CI) | AUPRC (95% CI) | Balanced accuracy | F1 | Sensitivity | Specificity | Accuracy | Threshold |
|---|---|---|---|---|---|---|---|---|
| Prevalence baseline | 0.500 | 0.111 | 0.500 | 0.000 | 0.000 | 1.000 | 0.889 | 0.50 |
| Clinical baseline (6 features) | 0.6339 (0.6194–0.6478) | 0.1960 (0.1807–0.2147) | 0.5893 | 0.2457 | 0.4955 | 0.6832 | 0.6624 | 0.49 |
| Logistic regression (L2) | 0.6557 (0.6408–0.6691) | 0.2048 (0.1898–0.2245) | 0.6078 | 0.2675 | 0.4743 | 0.7414 | 0.7118 | 0.52 |
| Histogram gradient boosting | **0.6627** (0.6476–0.6767) | **0.2249** (0.2083–0.2432) | **0.6084** | **0.2799** | 0.3943 | 0.8224 | 0.7749 | 0.15 |

Confusion matrix for the best model (HGB) at threshold 0.15: TP 651, FP 2,349, TN 10,877, FN 1,000.

**Interpretation:** the best model beats the prevalence baseline on AUPRC (0.225 vs 0.111) and the clinical baseline on AUROC, but the absolute performance is modest. At the selected threshold, sensitivity is 0.394 — it misses most 30-day readmissions in exchange for high specificity. This is not a deployable clinical rule; it demonstrates discrimination and the importance of reporting the operating point.

## 7. Calibration (validation-fitted Platt scaling)

| Model | Brier raw | Brier calibrated | ECE raw | ECE calibrated |
|---|---|---|---|---|
| Clinical baseline | 0.2300 | 0.0956 | 0.3640 | 0.0045 |
| Logistic regression | 0.2247 | 0.0950 | 0.3529 | 0.0037 |
| Histogram gradient boosting | 0.0941 | 0.0944 | 0.0054 | 0.0098 |

**Interpretation:** balanced class weights make the logistic models badly miscalibrated; Platt scaling corrects them without touching the test set. The gradient-boosted model is already well calibrated, so Platt scaling slightly worsens its ECE — a useful negative result. Calibration matters more than accuracy for a rare outcome.

## 8. Feature importance (permutation, validation AUROC)

| Feature | Importance | Std |
|---|---|---|
| discharge_disposition_id | 0.0617 | 0.0018 |
| number_inpatient | 0.0402 | 0.0013 |
| diag_1_group | 0.0180 | 0.0015 |
| medical_specialty | 0.0126 | 0.0039 |
| num_medications | 0.0110 | 0.0014 |
| number_diagnoses | 0.0104 | 0.0016 |
| payer_code | 0.0104 | 0.0007 |
| insulin | 0.0096 | 0.0006 |
| labs_per_day | 0.0093 | 0.0023 |
| admission_type_id | 0.0092 | 0.0005 |
| time_in_hospital | 0.0091 | 0.0009 |
| total_prior_visits | 0.0082 | 0.0015 |

**Interpretation:** prior inpatient utilisation and discharge disposition dominate. This is consistent with readmission literature, but the features are associational, not causal. Correlated features share importance. Discharge disposition is known at discharge, so it is available at prediction time; death/hospice dispositions were excluded.

## 9. Reproducibility

**Environment recorded in the artifact:** Python 3.12.10, scikit-learn 1.9.1, pandas 3.1.0, numpy 2.5.4, seed 20261118, 500 bootstrap resamples, 122 features after encoding.

**Commands:**

```powershell
# from the project root
.\.venv\Scripts\python.exe research\uci_readmission\download_mirror.py
.\.venv\Scripts\python.exe research\uci_readmission\run_experiment.py
```

**Outputs:**

- `research/uci_readmission/artifacts/uci_readmission_evidence.json`
- `research/uci_readmission/artifacts/uci_readmission_report.md`
- `research/uci_readmission/artifacts/model_card.json`
- `research/uci_readmission/artifacts/uci_readmission_model.joblib` (gitignored)
- `src/data/uciReadmissionEvidence.json` (consumed by the UI)

The UI page (`/uci-readmission-evidence`) renders metrics only when `status === "complete"`. A pending artifact shows no score.

## 10. What this proves

- The pipeline can produce a real held-out benchmark with leakage controls, calibration, confidence intervals and feature importance.
- The application can display an external, artifact-backed result without hand-typed numbers.
- A modest model can be reported honestly, with its operating point and limitations.
- The provenance chain (dataset hash, split, environment, model card) is reproducible by a third party with the same file.

## 11. What this does not prove

- **Clinical utility.** No decision-curve analysis, no prospective evaluation, no impact on readmissions.
- **Transportability.** One US dataset from 1999–2008; practice patterns and coding have changed.
- **Fairness.** No subgroup audit across race, sex, age or payer.
- **Temporal validity.** Random patient split, not a temporal split.
- **Causality.** Feature importance is associational.
- **Device status.** This is research software, not an FDA-cleared or CE-marked diagnostic.
- **State of the art.** 0.663 AUROC is modest; the value is the evidence chain, not superiority.

## 12. Scientific conclusion

The experiment meets the directive's requirement for a real dataset, patient-level splitting, leakage prevention, baselines, an independent held-out test, calibration and actual metrics. It does not meet a clinical-validation standard, and the documentation says so. That distinction is the scientific proof: the numbers are real, the limits are explicit, and the UI refuses to invent a result.
