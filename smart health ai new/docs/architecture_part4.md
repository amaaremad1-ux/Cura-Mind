### MedicalReferences
| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID | PK | |
| `title` | VARCHAR(500) | NOT NULL | |
| `authors` | TEXT | | |
| `journal` | VARCHAR(150) | | |
| `year` | INTEGER | | |
| `doi` | VARCHAR(100) | UNIQUE | |
| `pmid` | VARCHAR(20) | | PubMed |
| `pmcid` | VARCHAR(20) | | |
| `url` | TEXT | | |
| `evidence_type` | VARCHAR(50) | ('Established','Strong_Research','Preliminary','Observational','Experimental','Unverified') | |
| `source_db` | VARCHAR(50) | ('PubMed','NCBI','NIH','WHO','CDC','FDA','Europe_PMC','EMBL-EBI','Ensembl','ClinVar','UniProt','GWAS_Catalog','ClinGen') | |
| `abstract` | TEXT | | |
| `embedding` | VECTOR(768) | | For semantic search via pgvector |
| `created_at` | TIMESTAMP | | |

### AIModels
| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID | PK | |
| `model_name` | VARCHAR(120) | NOT NULL | |
| `disease` | VARCHAR(150) | | |
| `architecture` | VARCHAR(100) | | |
| `dataset_name` | VARCHAR(255) | FK Datasets.name | |
| `target_variable` | VARCHAR(150) | | |
| `features` | TEXT[] | | |
| `training_population` | VARCHAR(255) | | |
| `validation_population` | VARCHAR(255) | | |
| `sensitivity` | NUMERIC(5,4) | | |
| `specificity` | NUMERIC(5,4) | | |
| `precision` | NUMERIC(5,4) | | |
| `recall` | NUMERIC(5,4) | | |
| `f1_score` | NUMERIC(5,4) | | |
| `auroc` | NUMERIC(5,4) | | |
| `auprc` | NUMERIC(5,4) | | |
| `calibration` | TEXT | | |
| `model_version` | VARCHAR(30) | | |
| `training_date` | TIMESTAMP | | |
| `validation_date` | TIMESTAMP | | |
| `status` | VARCHAR(20) | ('draft','validated','deployed','archived') | |
| `limitations` | TEXT | | |
| `created_at` | TIMESTAMP | | |
| `updated_at` | TIMESTAMP | | |

### ModelVersions
| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID | PK | |
| `model_id` | UUID | FK AIModels.id ON DELETE CASCADE | |
| `version` | VARCHAR(30) | NOT NULL | |
| `architecture` | VARCHAR(100) | | |
| `hyperparameters` | JSONB | | |
| `training_date` | TIMESTAMP | | |
| `random_seed` | INTEGER | | |
| `created_at` | TIMESTAMP | | |

### Predictions
| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID | PK | |
| `patient_profile_id` | UUID | FK PatientProfiles.id ON DELETE CASCADE | |
| `model_id` | UUID | FK AIModels.id ON DELETE SET NULL | |
| `model_version_id` | UUID | FK ModelVersions.id ON DELETE SET NULL | |
| `prediction_type` | VARCHAR(50) | NOT NULL | e.g., 'liver_fibrosis_risk','mortality_6h' |
| `value` | NUMERIC | NOT NULL | |
| `confidence` | NUMERIC(5,4) | NOT NULL | |
| `timestamp` | TIMESTAMP | NOT NULL | |
| `request_data` | JSONB | | Input snapshot |
| `status` | VARCHAR(20) | ('pending','completed','failed') | |

### PredictionExplanations
| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID | PK | |
| `prediction_id` | UUID | FK Predictions.id ON DELETE CASCADE | |
| `model_version_id` | UUID | FK ModelVersions.id ON DELETE SET NULL | |
| `explanation_type` | VARCHAR(30) | ('SHAP','feature_importance','calibration') | |
| `contribution_scores` | JSONB | NOT NULL | Per-feature attribution |
| `variables` | JSONB | | Key biomarkers |
| `confidence_intervals` | JSONB | | CI bounds |
| `model_version` | VARCHAR(30) | | |
| `dataset_provenance` | VARCHAR(255) | | |
| `validation_info` | JSONB | | |
| `limitations` | TEXT | | |
| `created_at` | TIMESTAMP | | |

### ValidationReports
| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID | PK | |
| `model_id` | UUID | FK AIModels.id ON DELETE CASCADE | |
| `validation_type` | VARCHAR(30) | ('internal','external','prospective') | |
| `dataset_source` | VARCHAR(255) | | |
| `population` | VARCHAR(255) | | |
| `sensitivity` | NUMERIC(5,4) | | |
| `specificity` | NUMERIC(5,4) | | |
| `auroc` | NUMERIC(5,4) | | |
| `auprc` | NUMERIC(5,4) | | |
| `report_url` | TEXT | | |
| `status` | VARCHAR(20) | ('pending','passed','failed','reviewed') | |
| `created_at` | TIMESTAMP | | |

### ClinicalScores
| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID | PK | |
| `patient_profile_id` | UUID | FK PatientProfiles.id ON DELETE CASCADE | |
| `score_type` | VARCHAR(30) | ('FIB4','APRI','NAFLD_FIBROSIS_SCORE','Child_Pugh','MELD','SOFA','qSOFA','APACHE_II','NEWS2','FAB_risk_index') | |
| `score_value` | NUMERIC | | |
| `components` | JSONB | | Domain breakdown |
| `published_cutoffs` | VARCHAR(200) | | e.g., FIB-4 <1.3 -> low |
| `computed_at` | TIMESTAMP | NOT NULL | |
| `inputs` | JSONB | | Feature snapshot used |
| `created_at` | TIMESTAMP | | |
