# Dataset Intelligence

## Implemented

CSV and TSV analyses now add a dataset-quality report that derives:

- Column types and missing counts.
- Exact duplicate rows.
- IQR outlier counts.
- Pairwise descriptive numeric correlations.
- Possible target columns.
- Patient/group and temporal leakage warnings.
- Explicit exploratory limitations.

## Conservative Boundaries

The report does not impute values, infer causality, train a model, create a test split or claim predictive validity. Training and independent evaluation require a real labelled workflow, a declared split strategy and recorded preprocessing/model configuration.

## Batch 1 UI Integration

- CSV/TSV file overview displays duplicate count, missing-column count, target candidates and leakage warnings.
- Target, missingness and leakage details remain exploratory and do not train or predict.
- Chronological and grouped split helpers block missing group/date fields and prevent group-key overlap.
