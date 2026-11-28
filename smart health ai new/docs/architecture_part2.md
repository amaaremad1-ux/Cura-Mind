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
