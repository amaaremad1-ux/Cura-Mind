# UCI 30-Day Readmission Experiment

Generated: 2026-11-19T04:40:56Z

## Task

Predict 30-day hospital readmission after discharge (binary classification, positive class readmitted == '<30'). This is not a general diabetes diagnostic model.

## Dataset and cohort

- Raw encounters: 101,766
- Raw patients: 71,518
- Excluded (death/hospice): 2,423
- Analysis encounters: 99,343
- Analysis patients: 69,990
- 30-day positive rate (analysis cohort): 11.389%
- SHA-256: `0689e7ec031237dc63031b938805c48377748761a3b26acab621567afa24df97`

## Split

- Method: Patient-level random split by patient_nbr (70/15/15); all encounters for a patient are in one partition.
- Seed: 20261118
- Train: 69,621 encounters, 48,993 patients, 11.449% positive
- Validation: 14,845 encounters, 10,498 patients, 11.398% positive
- Test: 14,877 encounters, 10,499 patients, 11.098% positive

## Held-out test metrics

| Model | AUROC (95% CI) | AUPRC (95% CI) | Balanced acc. | F1 | Sensitivity | Specificity | Threshold |
|---|---|---|---|---|---|---|---|
| Prevalence baseline | 0.500 | 0.111 | 0.500 | 0.000 | 0.000 | 1.000 | 0.50 |
| Clinical baseline (6 features) | 0.634 (0.619-0.648) | 0.196 (0.181-0.215) | 0.589 | 0.246 | 0.495 | 0.683 | 0.49 |
| Logistic regression (L2) | 0.656 (0.641-0.669) | 0.205 (0.190-0.224) | 0.608 | 0.268 | 0.474 | 0.741 | 0.52 |
| Histogram gradient boosting | 0.663 (0.648-0.677) | 0.225 (0.208-0.243) | 0.608 | 0.280 | 0.394 | 0.822 | 0.15 |

## Calibration

| Model | Method | Brier raw | Brier calibrated | ECE raw | ECE calibrated |
|---|---|---|---|---|---|
| clinical_baseline | Platt scaling fitted on the validation partition | 0.2300 | 0.0956 | 0.3640 | 0.0045 |
| logistic_l2 | Platt scaling fitted on the validation partition | 0.2247 | 0.0950 | 0.3529 | 0.0037 |
| hist_gradient_boosting | Platt scaling fitted on the validation partition | 0.0941 | 0.0944 | 0.0054 | 0.0098 |

## Feature importance (permutation, validation)

- discharge_disposition_id: 0.06170 (± 0.00183)
- number_inpatient: 0.04016 (± 0.00134)
- diag_1_group: 0.01802 (± 0.00154)
- medical_specialty: 0.01258 (± 0.00390)
- num_medications: 0.01102 (± 0.00135)
- number_diagnoses: 0.01041 (± 0.00156)
- payer_code: 0.01040 (± 0.00072)
- insulin: 0.00964 (± 0.00061)
- labs_per_day: 0.00929 (± 0.00230)
- admission_type_id: 0.00921 (± 0.00053)
- time_in_hospital: 0.00906 (± 0.00086)
- total_prior_visits: 0.00820 (± 0.00147)

## Provenance

- python: 3.12.10
- scikit_learn: 1.9.1
- pandas: 3.1.0
- numpy: 2.5.4
- git_commit: 2bd1fa9931ef5ed1a9f351de63baee1cf2d8a1e9
- random_seed: 20261118
- dataset_sha256: `0689e7ec031237dc63031b938805c48377748761a3b26acab621567afa24df97`
- retrieval: The official UCI archive ZIP could not be downloaded completely from this environment (the upstream transfer stalled and the UCI endpoint does not honour HTTP Range requests). The CSV was fetched byte-for-byte from the public GitHub mirror https://raw.githubusercontent.com/KatherineEvers/698/main/diabetic_data.csv using HTTP Range requests, then validated against the official UCI schema (50 columns) and row count (101,766). The SHA-256 above is of the exact file used. Re-download with research/uci_readmission/download_mirror.py.

## Limitations

- Single dataset from 130 US hospitals from 1999-2008. Practice patterns, coding and readmission risk have changed since; transportability to another health system or country is not established.
- The split is patient-disjoint but random across years, not temporal. A temporal split would better estimate performance under future practice.
- 30-day readmission is a proxy outcome. It is influenced by documentation, coding, social factors and post-discharge care that this dataset does not measure.
- Encounters ending in death or hospice were excluded, which changes cohort prevalence and excludes the sickest patients.
- Hyperparameters were fixed a priori and not extensively tuned; the results are a reproducible benchmark, not a claim of state-of-the-art performance.
- AUROC and AUPRC measure discrimination, not clinical utility. Calibration is reported separately, and decision-curve analysis was not performed.
- The dataset contains no post-discharge variables (follow-up, social support, medication adherence), so the model cannot capture the strongest drivers of readmission.
- The prevalence baseline and the six-feature clinical baseline are deliberately simple; a model that does not beat them has not demonstrated added value.
- No external validation, no fairness audit across protected groups, and no prospective evaluation were performed.
- This is a research artifact. It is not a diagnosis, a treatment recommendation, or a validated clinical decision tool.
