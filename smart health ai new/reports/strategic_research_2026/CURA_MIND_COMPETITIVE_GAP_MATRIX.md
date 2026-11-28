# CURA MIND — Competitive Gap Matrix

**Prepared for:** CURA MIND additive intelligence programme  
**Research access date:** 2026-11-19  
**Repository baseline:** `feat/t0-foundation` (uncommitted T0 work on `cf80b40`), post-T0 review 2026-11-19  
**Phase:** T0 foundation implemented and verified locally. This document records the post-T0 review. No merge, push, migration, or deployment was performed.

**T0 update (2026-11-19):** F-01–F-04 are implemented and verified locally on `feat/t0-foundation` (uncommitted, on top of `cf80b40`). Verified: backend import succeeds and serves `/api/v1/health`; 16 pytest, 28 Vitest, and 3 Playwright smoke tests pass; lint exits 0; the production build passes; the configured provider key value is absent from the production bundle. `src/lib/dataStore.js` is the persistence seam (local default; server mode exposes health and patient profiles only); `src/lib/registry.js` registers the checksum-backed UCI benchmark and separates unregistered demo models; the unsupported `~25%` readmission claim is removed. No merge, push, database migration, or deployment was performed. T1 remains gated on explicit approval. Details: `CURA_MIND_POST_T0_30_PLATFORM_CHECKPOINT.md`.

**Purpose.** This matrix converts the 30-platform research and the repository audit into a ranked register of **verified gaps**. A gap is recorded only when three conditions hold: (1) a documented competitor capability or peer-reviewed requirement establishes that the capability matters, (2) the repository audit confirms CURA MIND does not have it or has only a weaker version, and (3) the gap is technically addressable without rebuilding the application.

A capability that CURA MIND deliberately should not build (imaging diagnosis, ASR, population data networks) is recorded as a **declined gap**, not as a deficiency.

---

## 1. Gap taxonomy

| Code | Domain | Rationale |
|---|---|---|
| **FND** | Foundational engineering | A defect that blocks trust in every other capability |
| **EVD** | Evidence and trust | Whether a conclusion can be traced, graded, and challenged |
| **DAT** | Data quality and interoperability | Whether inputs are normalized, complete, and honestly bounded |
| **MDL** | Model and dataset governance | Whether models and datasets have versions, intended use, and validation status |
| **WFW** | Clinical/research workflow | Whether the platform supports an end-to-end task rather than a display |
| **SEC** | Security and privacy | Whether access, secrets, and audit are controlled |
| **QAV** | Quality assurance | Whether changes can be verified and regressions caught |

---

## 2. Gap register

### 2.1 Foundational engineering

#### G-01 — Backend cannot start

| Field | Value |
|---|---|
| Domain | FND |
| Severity | **Critical** |
| Baseline current state | `backend/app/core/config.py` fails on Pydantic v2; `backend/app/api/v1.py` never exports `api_router` and defines `router` twice; `backend/app/core/security.py` lacks `get_current_active_user`; `backend/app/main.py` defines the FastAPI app twice; `app.db.models` is referenced but the package path does not exist |
| Baseline evidence | `PYTHONPATH=backend python -c "import app.main"` fails; line-level inspection of all five files |
| Competitor evidence | Every serious platform (Truveta, TriNetX, Aetion, Google, Oracle, Epic) runs a server-side service with authentication and audit. A backend is table stakes, not a differentiator. |
| Why it matters | No server persistence, no multi-user access, no audit integrity, no protected health information controls, and no path to research reproducibility across sessions |
| Proposed response | Phase 3 Batch B0: repair imports, restore a single app/router definition, add the missing dependency function, align config to Pydantic v2; no schema migration in the first batch |
| Feasibility | High — the defects are structural and local |
| Dependencies | Python environment with `pydantic-settings`, `fastapi`, `sqlmodel`, `pyjwt` |
| Validation | `python -c "import app.main"` succeeds; `/api/v1/health` returns 200; OpenAPI schema renders; existing frontend build unchanged |
| **T0 status (2026-11-19)** | **Closed for SQLite/local verification.** Import succeeds; 16 pytest tests pass; `/api/v1/health` 200; OpenAPI 19 paths. PostgreSQL/Alembic parity remains open (checkpoint N-01). |
| Priority | **P0** |

#### G-02 — No frontend–backend integration

| Field | Value |
|---|---|
| Domain | FND |
| Severity | **Critical** |
| Baseline current state | `src/context/AppDataContext.jsx` persisted only to localStorage (`sha_appdata_v2`); no API client existed; `vercel.json` deploys a static SPA |
| Baseline evidence | Repository-wide search for `fetch` finds only OpenAI and Europe PMC; no `src/api` or service layer; Vercel config is Vite-only |
| Competitor evidence | Truveta, TriNetX, Aetion, Google, Oracle, Epic, and every enterprise platform persist data server-side with access control |
| Why it matters | Local-only data cannot support multi-user review, durable research records, or an auditable evidence chain |
| Proposed response | Optional API adapter behind a feature flag; localStorage remains the default so the live app is unchanged; server mode enables auth, audit, and shared records |
| Feasibility | Medium — requires an API contract, error handling, and migration of the existing shape |
| Dependencies | G-01, G-03 |
| Validation | With the flag off, every existing route behaves exactly as today; with the flag on, a record created in one browser is visible in another after login |
| **T0 status (2026-11-19)** | **Partially closed.** `src/lib/dataStore.js` provides a local default and a server store for health and patient profiles; the app snapshot remains local; no `/app-state` contract exists (checkpoint N-02). |
| Priority | **P0 (design) / P1 (enable)** |

#### G-03 — No authentication or authorization

| Field | Value |
|---|---|
| Domain | SEC |
| Severity | **Critical** |
| Baseline current state | `src/context/RoleContext.jsx` is a UI toggle; no login; backend auth was unreachable |
| Baseline evidence | Role is read from localStorage; no token issuance path worked; no route guard |
| Competitor evidence | Oracle, Epic, Google, Truveta, and Aetion all enforce identity and role-based access; HIPAA/GDPR expectations require it |
| Why it matters | Any user can view any profile and switch roles; medical data has no access boundary |
| Proposed response | JWT-based login on the repaired backend; role claims; route guards; keep the UI toggle only as a demo-mode affordance clearly labelled |
| Feasibility | Medium |
| Dependencies | G-01, G-02 |
| Validation | Unauthenticated API calls return 401; patient role cannot access clinician-only endpoints; audit records the actor |
| **T0 status (2026-11-19)** | **Partially closed.** Backend JWT register/login/me and role dependencies verified; self-registration restricted to patient/researcher. Frontend login, token storage, and route guards remain absent (checkpoint N-03). |
| Priority | **P0** |

#### G-04 — No automated tests or CI

| Field | Value |
|---|---|
| Domain | QAV |
| Severity | **Critical** |
| Baseline current state | Zero test files outside `node_modules`; no `.github/` workflows; only `oxlint` was configured |
| Baseline evidence | Recursive search for `*.test.*`, `*.spec.*`, `test_*.py`, `*_test.py` returned nothing |
| Competitor evidence | Not a competitor feature, but a prerequisite for the expanded directive's test requirements and for any credible validation claim |
| Why it matters | Every change is unverified; regressions cannot be detected; scientific claims cannot be reproduced in CI |
| Proposed response | Add Vitest unit tests for deterministic libs, Playwright smoke tests for critical routes, pytest for backend, and a CI workflow; start with the 10 highest-risk modules |
| Feasibility | High |
| Dependencies | None for frontend; G-01 for backend tests |
| Validation | CI fails on a deliberately broken assertion; all tests pass on the baseline |
| **T0 status (2026-11-19)** | **Closed.** 16 pytest, 28 Vitest, and 3 Playwright smoke tests; lint and build pass. CI workflow added but not yet executed on GitHub. |
| Priority | **P0** |

### 2.2 Evidence and trust

#### G-05 — No claim-level evidence traceability

| Field | Value |
|---|---|
| Domain | EVD |
| Severity | **Critical** |
| Current state | `src/lib/omni/omniEvidence.js` returns curated source links and live Europe PMC results; OMNI answers are not decomposed into claims with per-claim sources |
| Verified evidence | Evidence objects contain source metadata; no claim ID, no span binding, no per-claim verification |
| Competitor evidence | Google Gemini for Healthcare advertises cited timelines; Abridge publishes confabulation-elimination work; OpenEvidence grades evidence; Regard advertises traceability |
| Why it matters | A user cannot tell which sentence is supported by which source, or whether a source actually supports the claim |
| Proposed response | IS-1 Evidence Ledger: every AI/tool output produces claim objects with `{claim, sourceId, sourceSpan, grade, retrievedAt, verification}`; unsupported claims are marked "no source" |
| Feasibility | High for structured outputs; medium for free-text model outputs |
| Dependencies | Existing OMNI evidence layer; optional LLM output parser |
| Validation | A test fixture with a known claim/source pair produces a linked claim; an unsupported claim produces an explicit `no-source` status |
| Priority | **P1** (highest product priority) |

#### G-06 — No evidence grading or conflict detection

| Field | Value |
|---|---|
| Domain | EVD |
| Severity | High |
| Current state | `SOURCE_QUALITY` labels sources as guideline/index; no per-claim grade and no conflict detection |
| Verified evidence | `omniEvidence.js` has weights and notes but no grading algorithm or conflict logic |
| Competitor evidence | OpenEvidence has EvidenceGrade; Aetion emphasizes transparent assumptions and negative controls |
| Why it matters | Conflicting evidence is common; a single confident answer is misleading |
| Proposed response | Add a deterministic grading rubric (study type, recency, directness, consistency) and a conflict detector that groups claims by topic and flags disagreement |
| Feasibility | High (rule-based); the rubric must be documented as a heuristic, not a validated GRADE implementation |
| Dependencies | G-05 |
| Validation | Two sources with opposite conclusions produce a conflict flag; a guideline source outranks a single observational study in the documented rubric |
| Priority | **P1** |

#### G-07 — No note provenance or persistence

| Field | Value |
|---|---|
| Domain | EVD / WFW |
| Severity | High |
| Current state | `ClinicalNotesSOAP.jsx` keeps notes in component state; "AI Auto-Draft" inserts fixed template text; notes are lost on navigation |
| Verified evidence | No `addNote` call to `AppDataContext`; no note object in the persistence schema |
| Competitor evidence | Abridge, Ambience, Oracle, and Suki all attach source and review state to generated notes |
| Why it matters | A clinical note without authorship, source, and version is not auditable |
| Proposed response | Add a note record type to the existing store (local first), with author, timestamp, source, template vs model flag, and review status; do not claim model generation |
| Feasibility | High |
| Dependencies | G-05 for source links |
| Validation | A note survives navigation and reload; it shows author, source, and "template" label |
| Priority | **P1** |

#### G-08 — No review queue for AI suggestions

| Field | Value |
|---|---|
| Domain | WFW / EVD |
| Severity | High |
| Current state | AI outputs are displayed; there is no accept/reject/edit workflow with rationale |
| Verified evidence | `AIAssistant.jsx`, `OmniAI.jsx`, and demo pages render results without a decision record |
| Competitor evidence | Regard, Suki, and Abridge keep a clinician in the loop with review actions |
| Why it matters | Human oversight is a stated requirement; a display is not oversight |
| Proposed response | A generic suggestion object `{id, type, content, rationale, sources, status, reviewer, decidedAt}` rendered by a shared review panel; wire to OMNI and risk pages |
| Feasibility | High |
| Dependencies | G-05 |
| Validation | Accept/reject/edit changes status; the decision is persisted and appears in the audit trail |
| Priority | **P1** |

### 2.3 Data quality and interoperability

#### G-09 — No terminology normalization

| Field | Value |
|---|---|
| Domain | DAT |
| Severity | High |
| Current state | Analyte names and conditions are free text; unit normalization exists only inside `liverFibrosis.js` |
| Verified evidence | No LOINC/SNOMED/RxNorm mapping table in `src/` or `backend/` |
| Competitor evidence | Truveta normalizes to SNOMED CT, RxNorm, and LOINC with traceability |
| Why it matters | Without normalization, cohort queries, deduplication, and cross-source comparison are unreliable |
| Proposed response | A versioned mapping table for the analytes and conditions CURA MIND actually uses; unmapped terms are flagged, never guessed |
| Feasibility | Medium — scope must be limited to the existing vocabulary |
| Dependencies | G-10 |
| Validation | Every imported analyte either maps to a code with a version or is flagged "unmapped"; the mapping table has a source and version |
| Priority | **P1** |

#### G-10 — No cohort-level data quality and missingness report

| Field | Value |
|---|---|
| Domain | DAT |
| Severity | High |
| Current state | `appDataSelectors.js` has completeness helpers; there is no cohort-level scorecard |
| Verified evidence | Completeness is used for the assistant snapshot, not exposed as a dataset quality report |
| Competitor evidence | Truveta markets audit-ready, normalized data; TriNetX exposes data quality per site |
| Why it matters | Research conclusions are bounded by missingness; users cannot see it |
| Proposed response | IS-2 scorecard: per-field completeness, missingness pattern, duplicate rate, date coverage, unit conflicts, and unmapped terms |
| Feasibility | High |
| Dependencies | G-09 |
| Validation | A fixture with known missingness produces the exact expected percentages; the report is attached to dataset manifests |
| Priority | **P1** |

#### G-11 — No standardized interoperability export

| Field | Value |
|---|---|
| Domain | DAT |
| Severity | Medium |
| Current state | CSV/JSON export paths exist in some pages; no FHIR, HL7, or DICOM |
| Verified evidence | No FHIR/HL7/DICOM dependency or serializer |
| Competitor evidence | Enterprise EHR platforms exchange FHIR; imaging platforms use DICOM |
| Why it matters | Without an export standard, integration requires custom work |
| Proposed response | Start with a documented JSON schema and a FHIR-inspired bundle export for the local record; do not claim certified FHIR |
| Feasibility | Medium |
| Dependencies | G-02 |
| Validation | Exported bundle validates against the published schema; the UI labels it "FHIR-inspired, not certified" |
| Priority | **P2** |

### 2.4 Model and dataset governance

#### G-12 — No enforced model and dataset registry

| Field | Value |
|---|---|
| Domain | MDL |
| Severity | **Critical** |
| Baseline current state | `ModelRegistry.jsx` was a demo catalog; `researchOps.js` builds local manifests; no single registry enforced intended use, validation status, or artifact links |
| Baseline evidence | Registry page header said "Placeholder research models"; manifests are localStorage objects |
| Competitor evidence | GE Edison governs model deployment; NVIDIA MONAI Model Zoo versions models; Epic and Truveta govern datasets |
| Why it matters | A model without a version, intended use, and validation record cannot be safely used or cited |
| Proposed response | IS-3 registry with records for models and datasets: ID, version, hash, owner, intended use, training data, validation status, limitations, artifact path, supersedes |
| Feasibility | High for metadata; medium for enforcement |
| Dependencies | G-04 (tests), G-05 |
| Validation | The UCI model is registered with its artifact hash and metrics; an unregistered model cannot be selected by OMNI |
| **T0 status (2026-11-19)** | **Partially closed.** `src/lib/registry.js` registers the UCI benchmark with checksum, metrics, intended/prohibited use, limitations, and artifacts; demo models are visibly separated. No backend persistence or OMNI enforcement (checkpoint N-04). |
| Priority | **P0/P1** |

#### G-13 — No calibration, subgroup, or external validation tooling

| Field | Value |
|---|---|
| Domain | MDL |
| Severity | High |
| Current state | `benchmark.js` computes discrimination and detection latency; no calibration curve, Brier decomposition, subgroup audit, or external validation runner |
| Verified evidence | Function inventory of `benchmark.js` |
| Competitor evidence | Aetion, Flatiron, and clinical AI vendors emphasize validation; the UCI model card itself lists these as missing |
| Why it matters | Discrimination alone is insufficient for clinical or research claims |
| Proposed response | Extend IS-4 to compute calibration intercept/slope, Brier, subgroup metrics, and a temporal split option; refuse when labels or groups are missing |
| Feasibility | Medium |
| Dependencies | G-04, G-12 |
| Validation | Recomputing the UCI artifact's calibration matches the model card within tolerance; a missing subgroup returns "insufficient data", not a fabricated value |
| Priority | **P1** |

#### G-14 — No model comparison fairness controls

| Field | Value |
|---|---|
| Domain | MDL |
| Severity | Medium |
| Current state | `models.compare` and `Experiments.jsx` compare simulated metrics; no identical-split, identical-preprocessing guarantee |
| Verified evidence | `experimentStore.js` is simulated; benchmark takes supplied rows |
| Competitor evidence | Aetion and Flatiron emphasize pre-specified, reproducible analyses |
| Why it matters | Comparing models trained on different splits is misleading |
| Proposed response | A comparison contract that requires the same dataset hash, split manifest, and metric definitions; refuse otherwise |
| Feasibility | High |
| Dependencies | G-12 |
| Validation | A comparison with mismatched dataset hashes is blocked with an explicit reason |
| Priority | **P2** |

### 2.5 Clinical and research workflow

#### G-15 — No transition-of-care packet

| Field | Value |
|---|---|
| Domain | WFW |
| Severity | High |
| Current state | `ClinicalReportPDF.jsx` prints a report; `ClinicalPdfExportEngine.jsx` exports synthetic content; no structured transition packet |
| Verified evidence | Both pages inspected; neither produces a medication/follow-up/appointment packet with completeness checks |
| Competitor evidence | Ambience generates discharge summaries; Oracle and Epic support handoff workflows; peer-reviewed literature documents discharge communication deficits |
| Why it matters | This is the demonstrator for the primary problem: an evidence-linked handoff is only useful if it is complete and auditable |
| Proposed response | IS-6 packet assembled from existing records: diagnoses, medications, allergies, follow-up, red flags, pending results, source per item, missing-item list; export as print/JSON, not a clinical device |
| Feasibility | High |
| Dependencies | G-07, G-09, G-10 |
| Validation | A fixture patient produces a packet with every section either populated or explicitly marked missing; no invented values |
| Priority | **P1** |

#### G-16 — No medication reconciliation loop

| Field | Value |
|---|---|
| Domain | WFW |
| Severity | High |
| Current state | `SmartPharmacy.jsx` displays medication views; no reconciliation between sources |
| Verified evidence | Page inspection; no reconciliation function in `src/lib/` |
| Competitor evidence | Ambience and Oracle support medication order assist; discharge medication errors are a documented patient-safety problem |
| Why it matters | Medication discrepancies are a leading cause of preventable harm at transitions |
| Proposed response | A deterministic reconciliation table: source A vs source B, match/mismatch/unknown, reviewer decision; no automatic therapeutic recommendation |
| Feasibility | Medium |
| Dependencies | G-15 |
| Validation | Known duplicate and conflict fixtures produce the expected match/mismatch status; reviewer decisions persist |
| Priority | **P1** |

#### G-17 — No reproducible research report manifest

| Field | Value |
|---|---|
| Domain | WFW / EVD |
| Severity | High |
| Current state | `researchReports.js` assembles descriptive reports; no manifest binding data hash, method, code version, and statistics |
| Verified evidence | Report generator inspection |
| Competitor evidence | Aetion separates analysis specification from execution; Flatiron validates endpoints |
| Why it matters | A report without its data and method manifest is not reproducible |
| Proposed response | IS-7 report envelope: dataset hash, cohort definition, method, code commit, random seed, statistics, limitations, and evidence links |
| Feasibility | High |
| Dependencies | G-10, G-12 |
| Validation | Re-running the report on the same manifest produces the same statistics; changing the data hash invalidates the report |
| Priority | **P1** |

### 2.6 Security and quality assurance

#### G-18 — Insecure optional secret handling

| Field | Value |
|---|---|
| Domain | SEC |
| Severity | High |
| Baseline current state | The OpenAI key could be supplied via `VITE_OPENAI_API_KEY` (build-time public) or localStorage |
| Baseline evidence | `aiService.js` key resolution chain at `cf80b40` |
| Competitor evidence | Enterprise platforms proxy model calls server-side and never expose provider keys to the browser |
| Why it matters | A browser-exposed key can be exfiltrated by any script on the origin |
| Proposed response | Move model calls behind the repaired backend when server mode is enabled; keep the browser key path clearly labelled as development-only |
| Feasibility | Medium |
| Dependencies | G-01, G-02, G-03 |
| Validation | Production build contains no provider key; server proxy enforces auth and rate limits |
| **T0 status (2026-11-19)** | **Reduced.** `VITE_*` provider keys removed; runtime-only key or backend proxy; the configured provider key value is absent from the bundle. No server proxy; the localStorage key remains a risk (checkpoint N-05 is the regression gate). |
| Priority | **P0** |

#### G-19 — No tamper-evident audit

| Field | Value |
|---|---|
| Domain | SEC / EVD |
| Severity | High |
| Current state | `audit.js` appends localStorage events and seeds demo rows; the PDF engine has a real hash chain but only for synthetic content |
| Verified evidence | `SEED_EVENTS`; no chain over audit events |
| Competitor evidence | Aetion aligns with 21 CFR Part 11; enterprise platforms maintain server-side audit |
| Why it matters | An audit that can be edited in devtools is not an audit |
| Proposed response | Server-side append-only audit with a SHA-256 hash chain (reuse the pattern already proven in `ClinicalPdfExportEngine.jsx`); local mode keeps a clearly labelled demo trail |
| Feasibility | Medium |
| Dependencies | G-01, G-02 |
| Validation | Modifying one event breaks chain verification; the verifier reports the first broken index |
| Priority | **P1** |

#### G-20 — No CI quality gate or regression baseline

| Field | Value |
|---|---|
| Domain | QAV |
| Severity | High |
| Baseline current state | No CI; build passed locally; no route smoke test |
| Baseline evidence | `.github/` absent; no test files at `cf80b40` |
| Competitor evidence | Not a competitor feature; required by the expanded directive |
| Why it matters | Without a gate, "preserve existing functionality" cannot be demonstrated |
| Proposed response | CI running lint, unit tests, build, and a Playwright route smoke test; publish the baseline results |
| Feasibility | High |
| Dependencies | G-04 |
| Validation | A pull request that breaks a route fails CI; the baseline route set passes |
| **T0 status (2026-11-19)** | **Partially closed.** `.github/workflows/ci.yml` adds backend, frontend, and Playwright jobs; not yet executed on GitHub; the smoke suite is 3 routes, not 15. |
| Priority | **P0** |

---

## 3. Declined gaps (not deficiencies)

| Capability | Why declined | Recorded as |
|---|---|---|
| Radiology/pathology diagnosis | Requires clearances, imaging pipelines, clinical evidence, and device integration that CURA MIND does not have and should not fake | Not applicable |
| Ambient speech recognition | Requires audio capture, ASR models, language coverage, and EHR integration; CURA MIND should consume structured text | Not applicable |
| Population data network | Requires contracts, governance, and multi-site data; cannot be replicated locally | Not applicable |
| EHR-native write-back | Requires EHR vendor partnership and governance | Not applicable |
| Autonomous diagnosis or coding | Unsafe without regulatory clearance and clinician oversight | Not applicable |
| Licensed guideline content (NCCN, UpToDate, NEJM) | Copyright and licensing; use public functional patterns and independently authored content | Not applicable |
| Federated training at scale | Requires multi-site infrastructure and governance; retain as labelled architecture concept | P3 future |

---

## 4. Gap severity summary

| Severity | Count | Gap IDs | Post-T0 status (2026-11-19) |
|---|---|---|---|
| Critical | 6 | G-01, G-02, G-03, G-04, G-05, G-12 | G-01 closed for SQLite; G-04 closed; G-02, G-03, G-12 partially closed; G-05 open |
| High | 12 | G-06, G-07, G-08, G-09, G-10, G-13, G-15, G-16, G-17, G-18, G-19, G-20 | G-18 reduced; G-20 partially closed; the rest open |
| Medium | 2 | G-11, G-14 | Unchanged |
| Declined | 7 | Section 3 | Unchanged; no new imaging/ASR/population scope |

---

## 5. What this matrix does not claim

- It does not claim that CURA MIND is inferior to the 30 platforms in their own domains. Most of those domains are deliberately out of scope.
- It does not treat access restrictions as technical weaknesses.
- It does not recommend closing every gap. The selected primary problem determines which gaps matter first.
- It does not assume that a competitor's marketing claim is a validated capability.

The next document, `CURA_MIND_REAL_PROBLEM_STUDY.md`, uses this register to select the problem that the first implementation phase should address.
