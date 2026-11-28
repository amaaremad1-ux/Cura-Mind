# ARCHITECTURE & DATABASE DESIGN DOCUMENT
# Smart Health AI — Phase 2

## Document Version
- **Version:** 1.0
- **Date:** 2026-11-01
- **Status:** DRAFT — Approved for Sprint 1

---

## 1. CURRENT STATE SUMMARY

The existing application is a **fully client-side React SPA** (React 19 + Vite + Tailwind CSS 4 + React Router 7). All clinical logic lives in `src/lib/celine/` and `src/lib/celineClinicalEngine.js`, which implement 13 clinical modules as **rule-based heuristic engines** (SHAP decomposition, NEWS2/qSOFA, SOFA, APACHE II, Cockcroft-Gault, START triage, cryptographic SHA-256 audit). The application has no backend, no database, no authentication, no vector store, and no machine-learning inference pipeline.

### Build Status
| Check | Result |
|---|---|
| `npm run build` | ✅ PASSED (0 errors, ~2MB JS / 145KB CSS) |
| Vercel production | ✅ Deployed |
| Database connectivity | ❌ None |
| Python ML stack | ❌ Not installed (venv exists, packages installed) |

---

## 2. ARCHITECTURE OVERVIEW

```
FRONTEND (Vite + React 19 + Tailwind CSS 4 + React Router 7)
- Session SPA
- All 13 Celine modules + 30+ external specialized pages
- Client-side auth (JWT), state via React Context + localStorage

BACKEND (FastAPI + SQLAlchemy + Alembic)
- REST API for all clinical, genomic, research, admin resources
- JWT auth + RBAC + consent + data deletion
- PostgreSQL (primary), pgvector (vector), S3/MinIO (objects)

DATA LAYER
- PostgreSQL: 30 normalized tables (Users, Patients, Labs, Diseases,
  Genes, Variants, Documents, Datasets, AI Models, Predictions,
  Explanations, Validation Reports, Audits, etc.)
- pgvector: literature embeddings for Medical Knowledge Explorer
- Object storage: medical documents (PDFs, images, DICOM)

AI & ML SERVICE (Python FastAPI + PyTorch/Scikit-learn)
- Separate models per domain (not universal classifier)
- SHAP/calibration/explainability for every prediction
- Model registry + validation reports + drift monitoring
- Federated learning worker (optional)
```


--- PAGE BREAK ---

## 3. BACKEND TECHNOLOGY STACK

| Component | Technology | Purpose |
|---|---|---|
| Web framework | FastAPI 0.162 | Async REST API server |
| ORM | SQLAlchemy 2.1.6 | Database abstraction (PostgreSQL) |
| Migrations | Alembic 1.20.1 | Schema version control |
| Database | PostgreSQL 16 | Primary relational database |
| Vector store | pgvector (PostgreSQL extension) | Medical literature semantic search |
| Auth | python-jose + JWT | Token-based authentication, RBAC |
| Serialization | Pydantic 2.14 | Schema validation, request/response models |
| File uploads | python-multipart, Uvicorn | Secure document upload handling |
| Async server | Uvicorn 0.54 | ASGI server |

---

## 4. DATABASE SCHEMA — TABLES & RELATIONSHIPS

### Users
| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID | PK, default uuid4 | Primary key |
| `email` | VARCHAR(255) | UNIQUE NOT NULL | Login credential |
| `password_hash` | VARCHAR(255) | NOT NULL | Argon2/bcrypt hash |
| `role` | VARCHAR(20) | CHECK (role IN ('admin','clinician','researcher','patient','site_admin')) | RBAC role |
| `first_name` | VARCHAR(100) | | |
| `last_name` | VARCHAR(100) | | |
| `institution` | VARCHAR(255) | | |
| `created_at` | TIMESTAMP | DEFAULT now() | |
| `updated_at` | TIMESTAMP | ON UPDATE now() | |

### PatientProfiles
| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID | PK | |
| `user_id` | UUID | FK Users.id ON DELETE CASCADE | Owner |
| `profile_type` | VARCHAR(30) | ('self','family_member') | |
| `first_name` | VARCHAR(100) | NOT NULL | |
| `last_name` | VARCHAR(100) | | |
| `sex` | VARCHAR(20) | ('Male','Female','Other') | |
| `date_of_birth` | DATE | | |
| `height_cm` | NUMERIC(5,2) | | |
| `weight_kg` | NUMERIC(5,2) | | |
| `profile_data` | JSONB | | Extended demographics, family history, lifestyle |
| `consent_version` | VARCHAR(30) | | |
| `created_at` | TIMESTAMP | | |
| `updated_at` | TIMESTAMP | | |
| **INDEX:** `(user_id, created_at)` | | | |

### MedicalRecords
| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID | PK | |
| `patient_profile_id` | UUID | FK PatientProfiles.id ON DELETE CASCADE | |
| `record_type` | VARCHAR(30) | ('lab_result','imaging_report','discharge_summary','clinical_note','prescription','genomic_report','environmental_report') | |
| `title` | VARCHAR(255) | | |
| `raw_document` | TEXT | | Full original text (deprecated, for audit) |
| `content` | JSONB | | Structured extracted data |
| `source` | VARCHAR(100) | | Clinician / patient upload |
| `department` | VARCHAR(30) | | Routing label |
| `date_recorded` | TIMESTAMP | | |
| `date_extracted` | TIMESTAMP | | |
| `status` | VARCHAR(20) | ('pending','verified','approved','flagged') | |
| `created_at` | TIMESTAMP | | |
| `updated_at` | TIMESTAMP | | |

### LaboratoryTests
| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID | PK | |
| `patient_profile_id` | UUID | FK PatientProfiles.id ON DELETE CASCADE | |
| `test_name` | VARCHAR(200) | NOT NULL | LOINC concept |
| `value` | NUMERIC | | |
| `unit` | VARCHAR(20) | | |
| `reference_range` | VARCHAR(200) | | |
| `lab_code` | VARCHAR(50) | | |
| `date_performed` | TIMESTAMP | | |
| `source` | VARCHAR(200) | | |
| `notes` | TEXT | | |
| `created_at` | TIMESTAMP | | |

### Biomarkers
| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID | PK | |
| `patient_profile_id` | UUID | FK PatientProfiles.id ON DELETE CASCADE | |
| `name` | VARCHAR(100) | NOT NULL | e.g., HbA1c, ALT, AST |
| `value` | NUMERIC | NOT NULL | |
| `unit` | VARCHAR(20) | NOT NULL | |
| `reference_range` | VARCHAR(100) | | |
| `date_measured` | TIMESTAMP | NOT NULL | |
| `trend_index` | INTEGER | Reference baseline index | |
| `creator` | VARCHAR(100) | | |
| `created_at` | TIMESTAMP | | |


--- PAGE BREAK ---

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


--- PAGE BREAK ---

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


--- PAGE BREAK ---

### RiskAssessments
| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID | PK | |
| `patient_profile_id` | UUID | FK PatientProfiles.id ON DELETE CASCADE | |
| `score_type` | VARCHAR(30) | | |
| `score_value` | NUMERIC | | |
| `prediction_id` | UUID | FK Predictions.id ON DELETE SET NULL | |
| `created_at` | TIMESTAMP | | |
| `updated_at` | TIMESTAMP | | |

### Notifications
| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID | PK | |
| `user_id` | UUID | FK Users.id ON DELETE CASCADE | |
| `type` | VARCHAR(30) | | |
| `title` | VARCHAR(200) | | |
| `body` | TEXT | | |
| `is_read` | BOOLEAN | DEFAULT FALSE | |
| `created_at` | TIMESTAMP | | |

### AuditLogs
| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID | PK | |
| `actor_type` | VARCHAR(20) | ('user','system') | |
| `actor_id` | UUID | | |
| `action` | VARCHAR(100) | NOT NULL | |
| `model_name` | VARCHAR(120) | | |
| `resource_type` | VARCHAR(50) | | |
| `resource_id` | UUID | | |
| `ip_address` | INET | | |
| `user_agent` | TEXT | | |
| `payload` | JSONB | | |
| `timestamp` | TIMESTAMP | DEFAULT now() | |
| `created_at` | TIMESTAMP | | |

### ConsentRecords
| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID | PK | |
| `profile_id` | UUID | FK PatientProfiles.id ON DELETE CASCADE | |
| `type` | VARCHAR(30) | | ('research','data_sharing','secondary_use') |
| `version` | VARCHAR(30) | | |
| `consent_given` | BOOLEAN | | |
| `consent_text` | TEXT | | |
| `consent_document` | TEXT | | |
| `consent_date` | DATE | | |
| `withdrawal_date` | DATE | NULL | |
| `created_at` | TIMESTAMP | | |

### ResearchProjects
| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID | PK | |
| `name` | VARCHAR(200) | NOT NULL | |
| `principal_investigator` | VARCHAR(150) | | |
| `institution` | VARCHAR(200) | | |
| `status` | VARCHAR(20) | ('active','retired','on_hold') | |
| `principal_investigator_id` | UUID | FK Users.id ON DELETE SET NULL | |
| `ethical_approval` | VARCHAR(100) | | |
| `funding_source` | VARCHAR(200) | | |
| `created_at` | TIMESTAMP | | |

### MedicalDevices
| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID | PK | |
| `device_name` | VARCHAR(200) | NOT NULL | |
| `manufacturer` | VARCHAR(200) | | |
| `intended_purpose` | TEXT | | |
| `clinical_application` | TEXT | | |
| `regulatory_status` | VARCHAR(100) | | |
| `supporting_evidence` | TEXT | | |
| `limitations` | TEXT | | |
| `created_at` | TIMESTAMP | | |

### ClinicalTrials
| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID | PK | |
| `nct_id` | VARCHAR(50) | UNIQUE | |
| `title` | VARCHAR(500) | | |
| `conditions` | TEXT[] | | |
| `interventions` | TEXT[] | | |
| `sponsor` | VARCHAR(200) | | |
| `phase` | VARCHAR(20) | | |
| `status` | VARCHAR(30) | | |
| `locations` | JSONB | | |
| `url` | TEXT | | |
| `created_at` | TIMESTAMP | | |

### DataCleaningLogs
| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID | PK | |
| `dataset_id` | UUID | FK Datasets.id ON DELETE SET NULL | |
| `source` | VARCHAR(100) | | e.g., 'duplicate_removal' |
| `original_value` | TEXT | | |
| `cleaned_value` | TEXT | | |
| `rule_name` | VARCHAR(100) | | |
| `timestamp` | TIMESTAMP | NOT NULL | |
| `reason` | TEXT | | |
| `process_responsible` | VARCHAR(100) | | |
| `created_at` | TIMESTAMP | | |


--- PAGE BREAK ---

## 9. IMPLEMENTATION PRIORITIES

| Priority | Component | Est. Time |
|---|---|---|
| **P0** | Database schema + Alembic migrations | 1 day |
| **P0** | REST API with auth (register, login, JWT, RBAC) | 2 days |
| **P1** | Lab results + biomarker endpoints + scoring endpoints (FIB4, APRI, Child-Pugh, MELD, SOFA, qSOFA, APACHE-II, NEWS2, FAB) | 2 days |
| **P1** | Disease + gene + variant endpoints + PGx | 3 days |
| **P2** | Document upload + extraction status endpoints | 2 days |
| **P2** | Dataset registry + quality endpoints | 2 days |
| **P3** | Research search (pgvector) endpoints | 3 days |
| **P3** | AI model registry + predict + explain endpoints | 3 days |
| **P3** | Audit logging + consent endpoints | 1 day |

**Total estimated backend time:** ~19 days

---

## 10. SECURITY REQUIREMENTS

| Requirement | Implementation |
|---|---|
| Secure password storage | Argon2/bcrypt hashing |
| JWT token authentication | Access + refresh token pair |
| Rate limiting | Per-user IP/endpoint limits |
| SQL injection prevention | SQLAlchemy parameterized queries |
| XSS prevention | React escaping + CSP header |
| Input validation | Pydantic v2 schemas |
| Audit logs | All sensitive actions logged |
| Consent management | Explicit consent records in DB |
| Data deletion (GDPR) | Cascade delete on consent request |
| Encryption at rest | PostgreSQL TDE |
| Encryption in transit | TLS/HTTPS only |
| File upload security | MIME check, virus scan, extension allowlist |
| Patient data isolation | RBAC + per-user tenant isolation |
| No PHI in logs | Sanitize log output |

---

## 11. FRONTEND-BACKEND INTEGRATION PLAN

| Existing Frontend Component | Backend Integration |
|---|---|
| `src/components/ui/` (StatCard, Panel, Slider, etc.) | Keep as-is; consume via new API |
| `src/pages/PatientDashboard.jsx` | Fetch via `/api/patients/{id}` + risk scores |
| `src/pages/PatientsRiskBoard.jsx` | Integrate FAB risk index API + live vitals |
| `src/pages/ClinicalNotesSOAP.jsx` | Store SOAP notes via `/api/patients/{id}/notes` |
| `src/pages/MedicalRecords.jsx` | Medical documents via `/api/patients/{id}/documents` |
| `src/pages/BloodLabData.jsx` | Labs via `/api/patients/{id}/labs` |
| `src/pages/GeneticProfile.jsx` | Variants via `/api/patients/{id}/genomic` + `/api/variants/*` |
| `src/pages/AIAssistant.jsx` | Research search + model predictions via `/api/research/*` |
| `src/pages/XAIExplainability.jsx` | SHAP explanations via `/api/models/{id}/explain` |
| `src/pages/SmartPharmacy.jsx` | Medication scheduling + PGx via `/api/models/{id}/pgx` |
| `src/components/celine/` (13 modules) | Clinical scores via `/api/patients/{id}/scores/*` |

---

## 12. CHECKLIST — PHASE 2 COMPLETION

- [ ] Architecture document filled (draft above)
- [ ] PostgreSQL database schema (30 tables) designed
- [ ] Alembic migrations written (001_initial_schema.py)
- [ ] FastAPI app factory created (main.py)
- [ ] JWT auth endpoints (register, login, refresh)
- [ ] RBAC middleware created
- [ ] ORM models defined (all 30 tables)
- [ ] Alembic version 001 completed
- [ ] Health-check endpoint
- [ ] Connection to local database verified

---

## 13. NEXT PHASE (PHASE 3)

After Phase 2:
1. Run Alembic migrations
2. Implement remaining auth endpoints
3. Build patient/lab/biomarker CRUD APIs
4. Connect frontend to backend APIs
