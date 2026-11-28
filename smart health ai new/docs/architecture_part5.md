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
