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
