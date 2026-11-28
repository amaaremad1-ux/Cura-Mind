# CURA MIND — Prioritized Implementation Roadmap

**Prepared for:** CURA MIND additive intelligence programme  
**Research access date:** 2026-11-19  
**Repository baseline:** `feat/t0-foundation` (uncommitted T0 work on `cf80b40`), post-T0 review 2026-11-19  
**Phase:** T0 foundation implemented and verified locally. This document records the post-T0 review. No merge, push, migration, or deployment was performed.

**T0 update (2026-11-19):** F-01–F-04 are implemented and verified locally on `feat/t0-foundation` (uncommitted, on top of `cf80b40`). Verified: backend import succeeds and serves `/api/v1/health`; 16 pytest, 28 Vitest, and 3 Playwright smoke tests pass; lint exits 0; the production build passes; the configured provider key value is absent from the production bundle. `src/lib/dataStore.js` is the persistence seam (local default; server mode exposes health and patient profiles only); `src/lib/registry.js` registers the checksum-backed UCI benchmark and separates unregistered demo models; the unsupported `~25%` readmission claim is removed. No merge, push, database migration, or deployment was performed. T1 remains gated on explicit approval. Details: `CURA_MIND_POST_T0_30_PLATFORM_CHECKPOINT.md`.

**Tiers (required distinction):**

| Tier | Meaning | Features |
|---|---|---|
| **T0 — Critical foundational repairs** | Reliability, security, data integrity, scientific correctness | F-01, F-02, F-03, F-04 |
| **T1 — High-value capability adoption** | Directly addresses the selected primary problem | F-05, F-06, F-07, F-08, F-09, F-10, F-11, F-12 |
| **T2 — Cross-platform innovation** | Combines capabilities into original integrated systems | F-13, F-14, F-15 |
| **T3 — Optional future** | Requires data, partners, or validation not available now | F-16, F-17, F-18 |

**Estimation key:** S = up to 1 week · M = 1–3 weeks · L = 3–5 weeks · XL = multi-month.

**T0 execution record (2026-11-19).** F-01–F-04 are implemented and verified locally on `feat/t0-foundation` (uncommitted, on top of `cf80b40`). No merge, push, migration, or deployment was performed.

| Feature | Status | Verified evidence | Remaining boundary |
|---|---|---|---|
| F-01 Backend recovery | **Implemented and verified** | Import succeeds; `/api/v1/health` 200; OpenAPI 19 paths; auth and profile CRUD pass; 16 pytest tests | PostgreSQL/Alembic parity unverified; backend not deployed |
| F-02 Test/CI baseline | **Implemented and verified locally** | 16 pytest, 28 Vitest, 3 Playwright smoke tests; lint exit 0; build passes; CI workflow added | CI not yet executed on GitHub; route coverage is smoke-level |
| F-03 Secure config/persistence adapter | **Implemented (partial server mode)** | `src/lib/dataStore.js`; configured provider key absent from bundle; adapter tests | No server app-state contract; no frontend auth; localStorage runtime key remains a risk |
| F-04 Registry foundation/claims hygiene | **Implemented (static registry)** | `src/lib/registry.js`; UCI checksum/metrics/limitations; demo models separated; `~25%` claim removed; registry tests | No backend registry persistence/enforcement; no deployment status |

---

## T0 — Critical foundational repairs

### F-01 — Backend recovery

| Field | Detail |
|---|---|
| **Priority** | P0 |
| **Baseline problem** | The FastAPI service could not import, so there was no server persistence, authentication, or auditable storage. |
| **Inspiration / sources** | Expanded directive §9; baseline architecture of every enterprise platform reviewed. Not a competitor feature. |
| **Current CURA MIND status** | **Implemented and verified in T0 (2026-11-19).** Backend imports, serves `/api/v1/health`, and passes auth/profile CRUD tests. |
| **Affected files / modules** | `backend/app/core/config.py`, `backend/app/core/security.py`, `backend/app/api/v1.py`, `backend/app/main.py`, `backend/app/db/session.py`, `backend/app/models.py` |
| **Proposed implementation** | Use `pydantic_settings.BaseSettings`; keep one `app`; one `router` exported as `api_router`; add `get_current_active_user`; align model imports; expose only `/api/v1/health` and OpenAPI in this batch. |
| **Backend requirements** | Python 3.12 env with `fastapi`, `pydantic-settings`, `sqlmodel`, `PyJWT`, `bcrypt` (passlib is intentionally absent; passlib 1.7.4 is incompatible with bcrypt 5.x). |
| **Frontend requirements** | None. |
| **Database requirements** | None in this batch; no migration. |
| **AI/model requirements** | None. |
| **Dependencies** | None. |
| **Security / privacy** | Do not expose record endpoints until auth is verified. Keep debug off. |
| **Complexity** | M |
| **Expected measurable outcome** | `import app.main` succeeds; `/api/v1/health` returns 200; OpenAPI renders; frontend build unchanged. |
| **Acceptance criteria** | Import exits 0; health 200; OpenAPI valid; `git diff` limited to `backend/` and tests. |
| **Test plan** | pytest import test; httpx health test; OpenAPI schema test; frontend build regression. |
| **Risks / rollback** | Risk: repairing imports exposes an untested route. Rollback: revert `backend/` commit; frontend is untouched. |

### F-02 — Test harness and CI baseline

| Field | Detail |
|---|---|
| **Priority** | P0 |
| **Baseline problem** | Zero tests and no CI meant no change could be shown to preserve existing behaviour. |
| **Inspiration / sources** | Expanded directive §13; standard engineering practice. |
| **Current CURA MIND status** | **Implemented and verified locally in T0 (2026-11-19).** 16 pytest, 28 Vitest, and 3 Playwright tests pass; lint and build pass. |
| **Affected files / modules** | `package.json`; new `src/lib/__tests__/`, `src/__tests__/`, `backend/tests/`, `playwright.config.js`, `.github/workflows/ci.yml` |
| **Proposed implementation** | Add Vitest, Playwright, pytest; write unit tests for deterministic libs; write a 15-route smoke suite; add CI. |
| **Backend requirements** | pytest + httpx once F-01 passes. |
| **Frontend requirements** | Vitest + jsdom; Playwright. |
| **Database requirements** | None. |
| **AI/model requirements** | UCI reproduction test optional. |
| **Dependencies** | F-01 for backend tests. |
| **Security / privacy** | CI must not use real patient data or production secrets. |
| **Complexity** | M |
| **Expected measurable outcome** | CI green on baseline; a deliberate failure is detected; route smoke suite under 5 minutes. |
| **Acceptance criteria** | CI fails on a broken assertion; all baseline tests pass; test report separates passed/failed/blocked/not-tested. |
| **Test plan** | Meta-test: introduce a failing assertion, confirm CI red; revert. |
| **Risks / rollback** | Risk: flaky tests. Rollback: revert test commit; no app change. |

### F-03 — Secure configuration and persistence adapter

| Field | Detail |
|---|---|
| **Priority** | P0 |
| **Problem solved** | Provider keys can be exposed in the browser; there is no server persistence path; `.env.example` mismatches the backend. |
| **Inspiration / sources** | Expanded directive §9; enterprise secret-handling practice. |
| **Current CURA MIND status** | **Implemented in T0 (2026-11-19), with server mode intentionally partial.** `src/lib/dataStore.js` is the seam; local remains the default; server mode exposes health and patient profiles only. |
| **Affected files / modules** | `src/context/AppDataContext.jsx`, new `src/data/store/*`, `src/lib/aiService.js`, `.env.example`, `vite.config.js` |
| **Proposed implementation** | Introduce a `DataStore` interface; keep `LocalStore` as the default; add `ApiStore` behind `VITE_DATA_MODE`; proxy model calls in server mode; fix `.env.example`. |
| **Backend requirements** | F-01; auth for server mode. |
| **Frontend requirements** | Adapter, flag, error surfaces. |
| **Database requirements** | Only if server mode is enabled; defer migration. |
| **AI/model requirements** | Server-side proxy when server mode is on. |
| **Dependencies** | F-01, F-02. |
| **Security / privacy** | No provider key in the production bundle; document the threat model. |
| **Complexity** | M |
| **Expected measurable outcome** | Flag off = identical behaviour; flag on = authenticated CRUD; no key in bundle. |
| **Acceptance criteria** | Existing localStorage loads; no data loss on corrupted values; server mode requires login. |
| **Test plan** | Adapter unit tests; migration fixture; bundle grep for key; Playwright with flag off. |
| **Risks / rollback** | Risk: schema data loss. Rollback: disable flag; old key retained. |

### F-04 — Registry foundation and claims hygiene

| Field | Detail |
|---|---|
| **Priority** | P0 |
| **Problem solved** | Models/datasets lack governed identity; unsupported claims remain in the UI. |
| **Inspiration / sources** | GE Edison, MONAI Model Zoo, Truveta; expanded directive §9. |
| **Current CURA MIND status** | **Implemented as a static registry in T0 (2026-11-19).** `src/lib/registry.js` registers the UCI benchmark with checksum, metrics, intended/prohibited use, and limitations; demo models are separated; the `~25%` claim is removed. Backend persistence/enforcement remains open. |
| **Affected files / modules** | New `src/lib/registry.js`; `src/pages/ModelRegistry.jsx`; `src/lib/readmissionRisk.js`; `src/pages/ReadmissionForecast.jsx`; `src/data/uciReadmissionEvidence.json` |
| **Proposed implementation** | **Implemented in T0:** registry schema and static store; UCI model registered with checksum and metrics; demo models labelled; "~25%" claim removed. **Remaining:** backend registry persistence and OMNI enforcement. |
| **Backend requirements** | Optional registry endpoint in server mode. |
| **Frontend requirements** | Registry view; status badges. |
| **Database requirements** | None in local mode. |
| **AI/model requirements** | None. |
| **Dependencies** | F-02. |
| **Security / privacy** | Registry metadata is not patient data; restrict writes in server mode. |
| **Complexity** | M |
| **Expected measurable outcome** | UCI record with hash and metrics; unregistered model marked; unsupported claim removed. |
| **Acceptance criteria** | Registry tests pass; UI shows intended use and validation status; no "~25%" claim remains. |
| **Test plan** | Unit tests for `listRegistryEntries/getRegistryEntry/registrySummary/scanClaims`, metric and checksum assertions; UI test for demo-model separation; text scan for the removed claim. |
| **Risks / rollback** | Risk: stale records. Rollback: revert registry files; demo catalog restored. |

---

## T1 — High-value capability adoption

### F-05 — Claim-level Evidence Ledger

| Field | Detail |
|---|---|
| **Priority** | P1 |
| **Problem solved** | Users cannot tell which statement is supported by which source. |
| **Inspiration / sources** | Google cited timelines; Abridge confabulation work; OpenEvidence EvidenceGrade; Regard traceability; WHO 2024; Ji 2023. |
| **Current CURA MIND status** | Partially implemented (links only). |
| **Affected files / modules** | New `src/lib/evidence/claimLedger.js`, `grading.js`, `conflicts.js`; `src/lib/omni/omniTools.js`; `src/lib/omni/omniOrchestrator.js`; `src/pages/OmniAI.jsx`; `src/pages/UciReadmissionEvidence.jsx` |
| **Proposed implementation** | Claim schema; adapters for OMNI outputs; ledger store; UI badges and side panel; export. |
| **Backend requirements** | Optional ledger endpoint in server mode. |
| **Frontend requirements** | Claim badges, ledger panel, filter by verification status. |
| **Database requirements** | None in local mode. |
| **AI/model requirements** | None for structured tools; optional text decomposition behind a flag. |
| **Dependencies** | F-04, F-02. |
| **Security / privacy** | No patient data in external calls; claim text stays local by default. |
| **Complexity** | L |
| **Expected measurable outcome** | Percentage of claims with a source; percentage `no-source`; time to trace. |
| **Acceptance criteria** | Supported/unsupported/conflict fixtures pass; click-through works; export validates. |
| **Test plan** | Unit fixtures; Playwright click-through; schema validation. |
| **Risks / rollback** | Risk: free-text decomposition unreliable. Rollback: disable ledger for that tool; keep links. |

### F-06 — Evidence grading and conflict detection

| Field | Detail |
|---|---|
| **Priority** | P1 |
| **Problem solved** | A single confident answer hides disagreement and weak evidence. |
| **Inspiration / sources** | OpenEvidence EvidenceGrade; Aetion transparent assumptions; systematic-review practice. |
| **Current CURA MIND status** | Partially implemented (`SOURCE_QUALITY` labels only). |
| **Affected files / modules** | `src/lib/evidence/grading.js`, `conflicts.js`, ledger UI |
| **Proposed implementation** | Documented rubric; topic grouping; direction comparison; visible factors. |
| **Backend requirements** | None. |
| **Frontend requirements** | Grade badge; conflict panel. |
| **Database requirements** | None. |
| **AI/model requirements** | None; deterministic. |
| **Dependencies** | F-05. |
| **Security / privacy** | No new data exposure. |
| **Complexity** | M |
| **Expected measurable outcome** | Conflicts surfaced; grade distribution; false-conflict rate on fixtures. |
| **Acceptance criteria** | Contradictory fixtures flag; guideline outranks observational under the rubric; rubric visible. |
| **Test plan** | Fixture matrix; UI snapshot. |
| **Risks / rollback** | Risk: rubric mistaken for GRADE. Rollback: label "heuristic rubric v1"; disable conflict view. |

### F-07 — Review queue and note persistence/provenance

| Field | Detail |
|---|---|
| **Priority** | P1 |
| **Problem solved** | AI suggestions have no decision record; notes are lost and unattributed. |
| **Inspiration / sources** | Regard, Suki, Abridge, Oracle; human-oversight requirement. |
| **Current CURA MIND status** | Demo or placeholder only. |
| **Affected files / modules** | `src/context/AppDataContext.jsx`; `src/pages/ClinicalNotesSOAP.jsx`; new `src/components/review/ReviewQueue.jsx`; `src/lib/audit.js` |
| **Proposed implementation** | Add `notes` and `suggestions` to the store; review actions; note metadata; audit events. |
| **Backend requirements** | Optional persistence in server mode. |
| **Frontend requirements** | Review panel; note metadata display. |
| **Database requirements** | None in local mode. |
| **AI/model requirements** | None; template draft labelled. |
| **Dependencies** | F-05, F-03. |
| **Security / privacy** | Notes stay local; author and timestamp recorded. |
| **Complexity** | M |
| **Expected measurable outcome** | Notes survive reload; 100% of decisions audited. |
| **Acceptance criteria** | Note persists; decision persists; audit event written; template draft labelled. |
| **Test plan** | Unit store tests; Playwright navigation; audit assertion. |
| **Risks / rollback** | Risk: quota. Rollback: revert store fields; notes remain local. |

### F-08 — Data quality and normalization scorecard

| Field | Detail |
|---|---|
| **Priority** | P1 |
| **Problem solved** | Users cannot see completeness, missingness, duplicates, unit conflicts, or unmapped terms. |
| **Inspiration / sources** | Truveta, TriNetX, Weiskopf & Weng 2013, Sterne 2009. |
| **Current CURA MIND status** | Partially implemented (completeness helpers only). |
| **Affected files / modules** | New `src/lib/quality/normalization.js`, `scorecard.js`, `src/data/terminology.json`; `src/pages/ResearchDataHub.jsx`; `src/lib/researchOps.js` |
| **Proposed implementation** | Versioned map; per-field metrics; duplicate/unit checks; manifest attachment. |
| **Backend requirements** | None in local mode. |
| **Frontend requirements** | Quality panel; unmapped-term list. |
| **Database requirements** | None. |
| **AI/model requirements** | None. |
| **Dependencies** | F-04, F-02. |
| **Security / privacy** | Local processing; no external terminology calls. |
| **Complexity** | M |
| **Expected measurable outcome** | Mapped percentage; unmapped count; missingness disclosed. |
| **Acceptance criteria** | Fixture values exact; every term mapped or flagged; scorecard in manifests. |
| **Test plan** | Fixture unit tests; UI snapshot. |
| **Risks / rollback** | Risk: partial map implies coverage. Rollback: show mapped/unmapped counts; disable map. |

### F-09 — Verification Workbench

| Field | Detail |
|---|---|
| **Priority** | P1 |
| **Problem solved** | Discrimination alone is treated as sufficient; comparisons are unfair; dataset shift is ignored. |
| **Inspiration / sources** | Aetion; TRIPOD+AI; PROBAST; Van Calster 2019; Finlayson 2021. |
| **Current CURA MIND status** | Partially implemented (`benchmark.js` only). |
| **Affected files / modules** | `src/lib/benchmark.js`; new `src/lib/verification/comparison.js`; `src/pages/ResearchLab.jsx`; `src/pages/Experiments.jsx`; `research/uci_readmission/run_experiment.py` |
| **Proposed implementation** | Calibration, Brier decomposition, subgroup gates, temporal split, comparison contract. |
| **Backend requirements** | None; pure JS functions. |
| **Frontend requirements** | Workbench panel; refusal reasons. |
| **Database requirements** | None. |
| **AI/model requirements** | Evaluate supplied predictions; no new training. |
| **Dependencies** | F-04, F-02. |
| **Security / privacy** | Minimum-n aggregation; no re-identification fields. |
| **Complexity** | L |
| **Expected measurable outcome** | Calibration records; blocked mismatches; subgroup gaps disclosed. |
| **Acceptance criteria** | UCI calibration matches artifact; subgroup below minimum returns `insufficient-data`; mismatch blocked. |
| **Test plan** | Python reproduction; JS fixtures; Playwright. |
| **Risks / rollback** | Risk: unstable small subgroups. Rollback: disable subgroup view; keep calibration. |

### F-10 — Reproducible Report Envelope

| Field | Detail |
|---|---|
| **Priority** | P1 |
| **Problem solved** | Reports do not bind data, method, seed, code version, and statistics. |
| **Inspiration / sources** | Aetion; Flatiron; TRIPOD+AI; Ioannidis 2005; Open Science Collaboration 2015. |
| **Current CURA MIND status** | Partially implemented (`researchReports.js`). |
| **Affected files / modules** | New `src/lib/reports/envelope.js`; `src/lib/researchReports.js`; `src/pages/ResearchReportsPage.jsx` |
| **Proposed implementation** | Envelope schema; hash binding; stale detection; export. |
| **Backend requirements** | Optional persistence. |
| **Frontend requirements** | Manifest panel; stale badge. |
| **Database requirements** | None in local mode. |
| **AI/model requirements** | None. |
| **Dependencies** | F-08, F-04. |
| **Security / privacy** | No identifiers in exported manifests by default. |
| **Complexity** | M |
| **Expected measurable outcome** | Envelope completeness; identical re-runs; stale detection. |
| **Acceptance criteria** | Same manifest → identical stats; changed hash → stale. |
| **Test plan** | Unit schema tests; re-run fixture; Playwright. |
| **Risks / rollback** | Risk: code version unknown. Rollback: record "unknown"; keep report. |

### F-11 — Transition Packet with completeness audit

| Field | Detail |
|---|---|
| **Priority** | P1 |
| **Problem solved** | No structured, evidence-linked handoff artifact exists. |
| **Inspiration / sources** | Ambience; Oracle; Epic; Kripalani 2007; Jencks 2009; Coleman 2006. |
| **Current CURA MIND status** | Partially implemented (print and synthetic export only). |
| **Affected files / modules** | New `src/lib/transition/packet.js`; `src/pages/ClinicalReportPDF.jsx`; `src/pages/ClinicalPdfExportEngine.jsx` (retained, labelled) |
| **Proposed implementation** | Section assembler; per-item source; missing list; print/JSON; non-clinical label. |
| **Backend requirements** | None. |
| **Frontend requirements** | Packet page; completeness display. |
| **Database requirements** | None. |
| **AI/model requirements** | None. |
| **Dependencies** | F-07, F-08. |
| **Security / privacy** | Local only; prominent label; no orders/prescribing. |
| **Complexity** | L |
| **Expected measurable outcome** | Completeness percentage; missing-item count; sourced items. |
| **Acceptance criteria** | Every section populated or missing; no invented values; print/JSON work. |
| **Test plan** | Fixture patient; completeness assertion; Playwright themes. |
| **Risks / rollback** | Risk: misuse as clinical document. Rollback: disable export; keep view. |

### F-12 — Note provenance in the Evidence Ledger

| Field | Detail |
|---|---|
| **Priority** | P1 |
| **Problem solved** | Notes and generated text are not linked to the ledger. |
| **Inspiration / sources** | Abridge linked evidence; Google cited timeline. |
| **Current CURA MIND status** | Missing as a ledger integration. |
| **Affected files / modules** | `src/context/AppDataContext.jsx`; `src/pages/ClinicalNotesSOAP.jsx`; `src/lib/evidence/claimLedger.js` |
| **Proposed implementation** | Add `claims[]` to note blocks; render badges; link to ledger. |
| **Backend requirements** | None. |
| **Frontend requirements** | Claim badges in notes. |
| **Database requirements** | None. |
| **AI/model requirements** | None. |
| **Dependencies** | F-05, F-07. |
| **Security / privacy** | Author-entered text marked as such. |
| **Complexity** | S |
| **Expected measurable outcome** | Percentage of note blocks with a source status. |
| **Acceptance criteria** | Linked claim badge; manual text marked "author-entered, no source". |
| **Test plan** | Unit + Playwright. |
| **Risks / rollback** | Risk: clutter. Rollback: hide badges; keep data. |

---

## T2 — Cross-platform innovation

### F-13 — Medication reconciliation loop

| Field | Detail |
|---|---|
| **Priority** | P2 |
| **Problem solved** | Medication discrepancies between sources are not surfaced. |
| **Inspiration / sources** | Ambience/Oracle medication assist; discharge medication error literature. |
| **Current CURA MIND status** | Missing. |
| **Affected files / modules** | New `src/lib/medication/reconcile.js`; `src/pages/SmartPharmacy.jsx` |
| **Proposed implementation** | Source A vs B table; match/mismatch/unknown; reviewer decision. |
| **Backend requirements** | None in local mode. |
| **Frontend requirements** | Reconciliation table. |
| **Database requirements** | None. |
| **AI/model requirements** | None; exact/normalized matching only. |
| **Dependencies** | F-11. |
| **Security / privacy** | No therapeutic advice; decisions audited. |
| **Complexity** | M |
| **Expected measurable outcome** | Mismatches surfaced; decision rate. |
| **Acceptance criteria** | Duplicate/conflict fixtures correct; no recommendation generated. |
| **Test plan** | Unit fixtures; Playwright. |
| **Risks / rollback** | Risk: name matching errors. Rollback: disable matching; keep manual view. |

### F-14 — Cohort quality gates

| Field | Detail |
|---|---|
| **Priority** | P2 |
| **Problem solved** | Cohort results do not disclose quality or size limits. |
| **Inspiration / sources** | TriNetX feasibility; Truveta verify. |
| **Current CURA MIND status** | Partially implemented (`cohortExplorer.js`). |
| **Affected files / modules** | `src/lib/cohortExplorer.js`; `src/pages/ClinicalDataExplorer.jsx` |
| **Proposed implementation** | Minimum-n and completeness gates; single-site label; definition export. |
| **Backend requirements** | None. |
| **Frontend requirements** | Gate badges. |
| **Database requirements** | None. |
| **AI/model requirements** | None. |
| **Dependencies** | F-08. |
| **Security / privacy** | Aggregate-only output. |
| **Complexity** | S–M |
| **Expected measurable outcome** | Gate pass rate; definition reproducibility. |
| **Acceptance criteria** | Below-minimum labelled descriptive-only; same definition same count. |
| **Test plan** | Unit + Playwright. |
| **Risks / rollback** | Risk: blocks small research. Rollback: warn-only mode. |

### F-15 — Interoperability export

| Field | Detail |
|---|---|
| **Priority** | P2 |
| **Problem solved** | Records cannot leave in a documented format. |
| **Inspiration / sources** | FHIR exchange in enterprise platforms. |
| **Current CURA MIND status** | Missing. |
| **Affected files / modules** | New `src/lib/interop/export.js`; schema; UI action |
| **Proposed implementation** | Documented JSON schema; FHIR-inspired bundle; validation; "not certified FHIR" label. |
| **Backend requirements** | None. |
| **Frontend requirements** | Export action. |
| **Database requirements** | None. |
| **AI/model requirements** | None. |
| **Dependencies** | F-08. |
| **Security / privacy** | Explicit user action; no automatic transmission. |
| **Complexity** | M |
| **Expected measurable outcome** | Export validates; label visible. |
| **Acceptance criteria** | Schema validation passes; label present. |
| **Test plan** | Schema tests; Playwright. |
| **Risks / rollback** | Risk: mistaken for certified FHIR. Rollback: disable export. |

---

## T3 — Optional future

### F-16 — External validation dataset

| Field | Detail |
|---|---|
| **Priority** | P3 |
| **Problem solved** | No external or temporal validation. |
| **Inspiration / sources** | TRIPOD+AI; PROBAST; Finlayson 2021. |
| **Current CURA MIND status** | Missing. |
| **Affected files / modules** | `research/uci_readmission/`; new validation scripts |
| **Proposed implementation** | Pre-registered protocol; compatible dataset; calibration and subgroup reporting. |
| **Backend requirements** | None. |
| **Frontend requirements** | Evidence page update. |
| **Database requirements** | None. |
| **AI/model requirements** | Re-fit or recalibrate as pre-specified. |
| **Dependencies** | Data access, legal review, F-09. |
| **Security / privacy** | Data-use agreement; de-identification review. |
| **Complexity** | L |
| **Expected measurable outcome** | External AUROC/AUPRC/calibration with CIs. |
| **Acceptance criteria** | Pre-registered analysis complete; limitations documented. |
| **Test plan** | Reproducibility run; artifact hash. |
| **Risks / rollback** | Risk: no dataset. Rollback: keep internal benchmark; no claim. |

### F-17 — Registry enforcement everywhere

| Field | Detail |
|---|---|
| **Priority** | P3 |
| **Problem solved** | Registry records exist but are not consulted everywhere. |
| **Inspiration / sources** | GE Edison governed deployment. |
| **Current CURA MIND status** | Missing enforcement. |
| **Affected files / modules** | `src/lib/registry.js`; `src/lib/omni/omniOrchestrator.js`; `src/lib/reports/envelope.js` |
| **Proposed implementation** | Guard middleware; warn-only for demo routes. |
| **Backend requirements** | Optional. |
| **Frontend requirements** | Warnings. |
| **Database requirements** | None. |
| **AI/model requirements** | None. |
| **Dependencies** | F-04, F-05, F-10. |
| **Security / privacy** | Restrict registry writes. |
| **Complexity** | M |
| **Expected measurable outcome** | Blocked unregistered uses. |
| **Acceptance criteria** | OMNI/report use blocked; demo warns. |
| **Test plan** | Unit + Playwright. |
| **Risks / rollback** | Risk: breaks demo pages. Rollback: warn-only globally. |

### F-18 — Federated research infrastructure

| Field | Detail |
|---|---|
| **Priority** | P3 |
| **Problem solved** | Multi-site training without pooling. |
| **Inspiration / sources** | Owkin, NVIDIA FLARE, TriNetX. |
| **Current CURA MIND status** | Demo or placeholder only. |
| **Affected files / modules** | `src/pages/FederatedResearch.jsx` (retained as simulation); future infrastructure |
| **Proposed implementation** | Not recommended now. Requires partners, secure aggregation, governance. |
| **Backend requirements** | Multi-site infrastructure. |
| **Frontend requirements** | None until real. |
| **Database requirements** | Multi-site governance. |
| **AI/model requirements** | Federated training stack. |
| **Dependencies** | External partners, legal, security. |
| **Security / privacy** | High risk; requires formal review. |
| **Complexity** | XL |
| **Expected measurable outcome** | Not applicable until a real agreement exists. |
| **Acceptance criteria** | Not defined; do not build. |
| **Test plan** | Not applicable. |
| **Risks / rollback** | Risk: overclaim. Rollback: keep the page labelled simulation. |

---

## Roadmap summary

| Tier | Features | Indicative effort |
|---|---|---|
| T0 | F-01…F-04 | 4–8 weeks |
| T1 | F-05…F-12 | 15–26 weeks |
| T2 | F-13…F-15 | 5–8 weeks |
| T3 | F-16…F-18 | Not scheduled |

**Recommended first programme:** T0 + F-05 + F-07 + F-11. This combination delivers the foundation, the ledger, the review workflow, and the demonstrator packet — the smallest coherent slice that proves the primary problem is addressable.

**What is not in the roadmap:** imaging diagnosis, pathology, ASR, EHR write-back, population data, autonomous coding, licensed content. These are declined in the gap matrix and adoption matrix.

---

## Approval status

No feature in this roadmap has been implemented. Implementation begins only after explicit user approval, per the original brief §6 and the expanded directive §12.
