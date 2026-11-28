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
