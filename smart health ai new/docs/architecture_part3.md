### Diseases
| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID | PK | |
| `name` | VARCHAR(150) | UNIQUE NOT NULL | |
| `icd10_code` | VARCHAR(20) | UNIQUE | |
| `omim_id` | VARCHAR(20) | | |
| `meSH_terms` | TEXT[] | | |
| `category` | VARCHAR(50) | ('infectious','cardiovascular','metabolic','hepatic','oncology','neurological','renal','respiratory','genetic','environmental') | |
| `created_at` | TIMESTAMP | | |

### Genes
| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID | PK | |
| `symbol` | VARCHAR(50) | UNIQUE NOT NULL | e.g., BRCA1, CYP2D6 |
| `name` | VARCHAR(255) | | |
| `chromosome` | VARCHAR(20) | | |
| `start_pos` | BIGINT | | |
| `end_pos` | BIGINT | | |
| `source` | VARCHAR(50) | ('Ensembl','NCBI_Gene') | |
| `created_at` | TIMESTAMP | | |

### GeneticVariants
| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID | PK | |
| `gene_id` | UUID | FK Genes.id ON DELETE SET NULL | |
| `variant_id` | VARCHAR(100) | NOT NULL | e.g., rsID, chr:pos:ref:alt |
| `clinvar_id` | VARCHAR(50) | | |
| `clinical_significance` | VARCHAR(30) | ('Pathogenic','Likely_Pathogenic','VUS','Likely_Benign','Benign') | |
| `genotype` | VARCHAR(50) | | e.g., *2/*2 |
| `allele_frequency` | NUMERIC(5,6) | | From gnomAD |
| `phenotype_or_disease` | TEXT[] | | OMIM/Phenotype links |
| `drug_interactions` | JSONB | | PGx drug list |
| `source` | VARCHAR(50) | ('ClinVar','gnomAD','PharmGKB') | |
| `created_at` | TIMESTAMP | | |

### FamilyHistory
| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID | PK | |
| `patient_profile_id` | UUID | FK PatientProfiles.id ON DELETE CASCADE | |
| `relative_name` | VARCHAR(100) | | |
| `relationship` | VARCHAR(30) | ('Father','Mother','Sibling','Child','Spouse') | |
| `condition` | VARCHAR(150) | FK Diseases.name | |
| `age_diagnosed` | INTEGER | | |
| `notes` | TEXT | | |
| `created_at` | TIMESTAMP | | |

### EnvironmentalExposures
| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID | PK | |
| `patient_profile_id` | UUID | FK PatientProfiles.id ON DELETE CASCADE | |
| `exposure_type` | VARCHAR(50) | ('air_quality','pesticide','mold','asbestos','lead','occupational','other') | |
| `location` | VARCHAR(200) | | |
| `start_date` | DATE | | |
| `end_date` | DATE | | |
| `duration_months` | INTEGER | | |
| `severity` | VARCHAR(20) | ('low','moderate','high','unknown') | |
| `notes` | TEXT | | |
| `created_at` | TIMESTAMP | | |

### MedicalDocuments
| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID | PK | |
| `patient_profile_id` | UUID | FK PatientProfiles.id ON DELETE CASCADE | |
| `document_type` | VARCHAR(30) | | |
| `file_name` | VARCHAR(255) | NOT NULL | |
| `content_type` | VARCHAR(100) | | |
| `object_key` | VARCHAR(500) | | S3/MinIO key |
| `file_size_bytes` | BIGINT | | |
| `sha256` | VARCHAR(64) | | Integrity checksum |
| `extraction_status` | VARCHAR(20) | ('pending','extracted','flagged','rejected') | |
| `extraction_notes` | TEXT | | |
| `created_at` | TIMESTAMP | | |
| `updated_at` | TIMESTAMP | | |

### Datasets
| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID | PK | |
| `name` | VARCHAR(255) | UNIQUE NOT NULL | |
| `source` | VARCHAR(150) | NOT NULL | e.g., MIMIC-IV, ClinVar |
| `official_url` | TEXT | | |
| `license` | VARCHAR(100) | | |
| `access_requirements` | TEXT | | |
| `record_count` | BIGINT | | |
| `patient_count` | BIGINT | | |
| `feature_count` | INTEGER | | |
| `disease_category` | VARCHAR(50) | | |
| `collection_period` | VARCHAR(100) | | |
| `geographic_representation` | VARCHAR(200) | | |
| `missing_value_pct` | NUMERIC(5,2) | | |
| `duplicate_pct` | NUMERIC(5,2) | | |
| `quality_score` | NUMERIC(3,2) | | |
| `intended_use` | TEXT | | |
| `limitations` | TEXT | | |
| `version` | VARCHAR(30) | | |
| `created_at` | TIMESTAMP | | |

### DatasetRecords
| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID | PK | |
| `dataset_id` | UUID | FK Datasets.id ON DELETE CASCADE | |
| `record_id` | VARCHAR(100) | NOT NULL | |
| `patient_id` | VARCHAR(100) | | |
| `visit_id` | VARCHAR(100) | | |
| `measurement_ids` | TEXT[] | | |
| `source_row` | JSONB | | Original row |
| `created_at` | TIMESTAMP | | |
