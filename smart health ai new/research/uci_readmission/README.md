# UCI 30-Day Readmission Experiment

Reproducible benchmark for **30-day hospital readmission after discharge** on the public
UCI *Diabetes 130-US Hospitals for Years 1999–2008* dataset. It is **not** a general
diabetes diagnostic model and not a clinical device.

## Environment

Recorded in the generated artifact and in `requirements.txt`:

- Python 3.12.10
- numpy 2.5.4
- pandas 3.1.0
- scikit-learn 1.9.1

```powershell
.\\.venv\\Scripts\\python.exe -m pip install -r research\\uci_readmission\\requirements.txt
```

## Data

The official UCI archive ZIP could not be downloaded completely from the build
environment (the transfer stalled around 2 MB and the endpoint did not honour HTTP
Range requests). `download_mirror.py` fetches the CSV byte-for-byte from the public
mirror below using Range requests, then validates schema and row count:

- Mirror: `https://raw.githubusercontent.com/KatherineEvers/698/main/diabetic_data.csv`
- Expected: 19,159,383 bytes, 50 columns, 101,766 rows
- SHA-256: `0689e7ec031237dc63031b938805c48377748761a3b26acab621567afa24df97`
- Official dataset: DOI `10.24432/C5230J`, licence CC BY 4.0

The mirror and retrieval method are disclosed in the artifact and on the
`/uci-readmission-evidence` page. The raw CSV is gitignored (`research/**/data/raw/`);
re-download it with the command below.

## Run

```powershell
# from the repository root
.\\.venv\\Scripts\\python.exe research\\uci_readmission\\download_mirror.py
.\\.venv\\Scripts\\python.exe research\\uci_readmission\\run_experiment.py
```

## Outputs

- `artifacts/uci_readmission_evidence.json` — full metrics, calibration, importance, provenance
- `artifacts/model_card.json` — best-model card
- `artifacts/uci_readmission_report.md` — human-readable summary
- `artifacts/uci_readmission_model.joblib` — fitted model (gitignored)
- `src/data/uciReadmissionEvidence.json` — artifact consumed by the UI

The UI page renders metrics only when the artifact `status` is `complete`.

## Method summary

- Cohort: 101,766 raw encounters → 99,343 after excluding 2,423 death/hospice discharges.
- Split: patient-disjoint 70/15/15 by `patient_nbr`, seed `20261118`; disjointness asserted in code.
- Preprocessing, imputation, scaling and one-hot vocabulary fitted on training only.
- Threshold selection and Platt calibration fitted on validation only.
- Test set evaluated once.
- Models: prevalence baseline, 6-feature clinical baseline, L2 logistic regression,
  histogram gradient boosting.
- Uncertainty: 500 bootstrap resamples for AUROC/AUPRC confidence intervals.
- Importance: permutation importance on a validation sample (association, not causation).

## Limitations

One US dataset from 1999–2008; random patient split (not temporal); no external
validation; no fairness audit; no decision-curve or prospective evaluation. See the
artifact and `competition/scientific_proof.md` for the full list.
