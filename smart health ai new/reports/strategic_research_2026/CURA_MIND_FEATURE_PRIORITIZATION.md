# CURA MIND — Feature Prioritization

**Prepared for:** CURA MIND additive intelligence programme  
**Research access date:** 2026-11-19  
**Repository baseline:** `feat/t0-foundation` (uncommitted T0 work on `cf80b40`), post-T0 review 2026-11-19  
**Phase:** T0 foundation implemented and verified locally. This document records the post-T0 review. No merge, push, migration, or deployment was performed.

**T0 update (2026-11-19):** F-01–F-04 are implemented and verified locally on `feat/t0-foundation` (uncommitted, on top of `cf80b40`). Verified: backend import succeeds and serves `/api/v1/health`; 16 pytest, 28 Vitest, and 3 Playwright smoke tests pass; lint exits 0; the production build passes; the configured provider key value is absent from the production bundle. `src/lib/dataStore.js` is the persistence seam (local default; server mode exposes health and patient profiles only); `src/lib/registry.js` registers the checksum-backed UCI benchmark and separates unregistered demo models; the unsupported `~25%` readmission claim is removed. No merge, push, database migration, or deployment was performed. T1 remains gated on explicit approval. Details: `CURA_MIND_POST_T0_30_PLATFORM_CHECKPOINT.md`.

**Scope discipline.** The roadmap contains **15 core features** and **3 conditional future features**. The count is deliberately constrained because the expanded directive forbids inflating the feature list and because the audit found that CURA MIND's main problem is not a shortage of pages. Declined capabilities are listed in section 6 and are not counted as features.

**Priority definitions (required):**

| Priority | Meaning |
|---|---|
| **P0** | Reliability, security, data integrity, and scientific correctness. Must be completed before advanced expansion. |
| **P1** | Core competitive differentiation. Directly addresses the selected primary problem. |
| **P2** | Valuable additional capability. Adds depth after the P0/P1 foundation is stable. |
| **P3** | Future capability requiring resources, data, or validation that do not currently exist. |

---

## 1. P0 — Foundational correctness

### F-01 — Backend recovery

| Field | Detail |
|---|---|
| **Baseline problem** | The FastAPI service could not start, so there was no server persistence, authentication, or audit integrity. |
| **Inspiration / source** | Not a competitor feature; required by the expanded directive §9 and by every enterprise platform's baseline architecture. |
| **Does CURA MIND already have it?** | **Implemented and verified in T0 (2026-11-19).** Files were repaired; import, health, auth, and profile CRUD pass locally. PostgreSQL/Alembic parity is still unverified. |
| **What is actually missing** | Single app definition; a real `api_router` export; `get_current_active_user`; Pydantic v2-compatible config; consistent model/API imports; a health endpoint that returns 200. |
| **Technical requirements** | Repair `backend/app/core/config.py`, `backend/app/core/security.py`, `backend/app/api/v1.py`, `backend/app/main.py`; add `pydantic-settings` to the environment; verify OpenAPI generation. |
| **Dependencies** | Python environment; no frontend changes. |
| **Risks** | A repair could expose an untested endpoint; the schema may not match the ORM. Mitigation: expose only `/health` and `/openapi.json` in the first batch; no data writes. |
| **Complexity** | **M** (1–2 weeks) |
| **Validation method** | `python -c "import app.main"` succeeds; `/api/v1/health` returns 200; OpenAPI renders; existing frontend build is unchanged; no database migration in this batch. |

### F-02 — Test harness and CI baseline

| Field | Detail |
|---|---|
| **Baseline problem** | There were zero tests and no CI, so no change could be shown to preserve existing behaviour. |
| **Inspiration / source** | Expanded directive §13; not a competitor feature. |
| **Does CURA MIND already have it?** | **Implemented and verified locally in T0 (2026-11-19).** 16 pytest, 28 Vitest, and 3 Playwright tests pass; lint and build pass. CI is added but not yet executed on GitHub. |
| **What is actually missing** | Vitest unit tests, Playwright route smoke tests, pytest for the repaired backend, a CI workflow, and a published baseline. |
| **Technical requirements** | Add dev dependencies; create `src/lib/__tests__/` for deterministic modules; create a Playwright project for the 15 highest-risk routes; create `backend/tests/`; add `.github/workflows/ci.yml`. |
| **Dependencies** | F-01 for backend tests. |
| **Risks** | Test flakiness; Chromium download size in CI. Mitigation: pin versions, cache browsers, start with smoke tests only. |
| **Complexity** | **M** (1–2 weeks) |
| **Validation method** | CI fails on a deliberately broken assertion; baseline passes; the smoke suite runs in under 5 minutes and is expanded from 3 to 15 routes. |

### F-03 — Secure configuration and backward-compatible persistence adapter

| Field | Detail |
|---|---|
| **Problem solved** | Provider keys can be exposed in the browser; the app has no path to server persistence; `.env.example` does not match the actual backend. |
| **Inspiration / source** | Expanded directive §9; enterprise secret-handling practice. |
| **Does CURA MIND already have it?** | **Implemented in T0 (2026-11-19), with server mode intentionally partial.** `src/lib/dataStore.js` is the seam; local remains the default; server mode exposes health and patient profiles only. |
| **What is actually missing** | A data-layer interface with a localStorage implementation (default) and an optional server implementation; server-side model proxy when server mode is enabled; corrected `.env.example`; no provider key in the production bundle. |
| **Technical requirements** | Introduce `src/data/store` interface; keep `sha_appdata_v2` schema and migration-on-read; add a feature flag `VITE_DATA_MODE=local|server`; document the flag. |
| **Dependencies** | F-01, F-02. |
| **Risks** | A schema change could lose existing local data. Mitigation: read old key, write new key only after a successful parse; never delete the old key automatically. |
| **Complexity** | **M** (1–2 weeks) |
| **Validation method** | With the flag off, every existing route behaves identically and existing localStorage data loads; with the flag on, authenticated CRUD works through the API; the production bundle contains no provider key. |

### F-04 — Registry foundation and claims hygiene

| Field | Detail |
|---|---|
| **Problem solved** | Models and datasets have no enforced identity, version, intended use, or validation status; some UI claims are unsupported (e.g., the readmission heuristic's "~25%"). |
| **Inspiration / source** | GE Edison model governance; NVIDIA MONAI Model Zoo versioning; Truveta dataset provenance; expanded directive §9. |
| **Does CURA MIND already have it?** | **Implemented as a static registry in T0 (2026-11-19).** `src/lib/registry.js` registers the UCI benchmark with checksum, metrics, intended/prohibited use, and limitations; demo models are separated; the `~25%` claim is removed. Backend persistence and enforcement remain open. |
| **What is actually missing** | A registry record schema; registration of the UCI model and artifact hash; registration of imported datasets; UI status labels; removal or qualification of unsupported claims. |
| **Technical requirements** | Implemented in T0 as `listRegistryEntries`, `getRegistryEntry`, `registrySummary`, and `scanClaims` in `src/lib/registry.js`; registry view; demo catalog separated; readmission text corrected. Dataset records and backend persistence remain future work. |
| **Dependencies** | F-02. |
| **Risks** | Registry records could become stale. Mitigation: require `lastVerifiedAt` and show staleness. |
| **Complexity** | **M** (1–2 weeks) |
| **Validation method** | The UCI model record contains the artifact hash and metrics; an unregistered demo model is visibly separated; the "~25%" claim is removed (done in T0). Backend enforcement remains a later acceptance test. |

---

## 2. P1 — Core differentiation

### F-05 — Claim-level Evidence Ledger

| Field | Detail |
|---|---|
| **Problem solved** | Users cannot tell which sentence is supported by which source, or whether the source supports the claim. |
| **Inspiration / source** | Google Gemini for Healthcare cited timelines; Abridge confabulation work; OpenEvidence evidence grading; Regard traceability; WHO LMM guidance. |
| **Does CURA MIND already have it?** | **Partially implemented.** OMNI returns evidence links and Europe PMC results; no claim objects. |
| **What is actually missing** | A claim object schema; source-span binding; a ledger store; a UI that renders claim → source → grade; a "no source" status; an export format. |
| **Technical requirements** | `src/lib/evidence/claimLedger.js`; schema `{id, claim, sourceId, sourceSpan, grade, retrievedAt, verification, toolId}`; adapters for OMNI tools and report generation; UI panel using the existing `ux` kit. |
| **Dependencies** | F-04 (source registry), F-02. |
| **Risks** | Free-text model output may not decompose cleanly; click-through may fail for PDFs. Mitigation: start with structured tool outputs; support URL and text-span sources; mark unsupported formats explicitly. |
| **Complexity** | **L** (3–5 weeks) |
| **Validation method** | A fixture with a known claim/source pair renders a linked claim; an unsupported claim renders `no-source`; a click opens the exact source; the ledger export validates against its schema. |

### F-06 — Evidence grading and conflict detection

| Field | Detail |
|---|---|
| **Problem solved** | A single confident answer can hide disagreement or weak evidence. |
| **Inspiration / source** | OpenEvidence EvidenceGrade; Aetion transparent assumptions; systematic-review heterogeneity practice. |
| **Does CURA MIND already have it?** | **Partially implemented.** `SOURCE_QUALITY` labels exist; no per-claim grade, no conflict logic. |
| **What is actually missing** | A documented grading rubric; a conflict detector that groups claims by topic and flags opposite directions; UI badges; a limitations note. |
| **Technical requirements** | `src/lib/evidence/grading.js` with explicit factors (study type, recency, directness, consistency); `conflicts.js` with topic grouping and direction comparison; deterministic, inspectable rules. |
| **Dependencies** | F-05. |
| **Risks** | The rubric could be mistaken for a validated GRADE implementation. Mitigation: label it "CURA MIND heuristic rubric v1" and expose its factors. |
| **Complexity** | **M** (1–2 weeks) |
| **Validation method** | Two contradictory fixture sources produce a conflict flag with both sources and a direction; a guideline source outranks a single observational study under the documented rules; the rubric is visible in the UI. |

### F-07 — Review queue and note provenance

| Field | Detail |
|---|---|
| **Problem solved** | AI suggestions have no accept/reject/edit workflow; SOAP notes are not persisted and have no author or source metadata. |
| **Inspiration / source** | Regard, Suki, Abridge, Oracle review workflows; expanded directive human-oversight requirement. |
| **Does CURA MIND already have it?** | **Demo or placeholder only.** Notes are component state; suggestions are display-only. |
| **What is actually missing** | A suggestion record type; a shared review panel; note persistence in `AppDataContext`; note metadata (author, timestamp, source, template vs model, review status); audit entries. |
| **Technical requirements** | Add `notes` and `suggestions` to the store schema; `src/components/review/ReviewQueue.jsx`; wire `ClinicalNotesSOAP.jsx`; label the "AI Auto-Draft" as a template unless a model is connected. |
| **Dependencies** | F-05, F-03. |
| **Risks** | Adding records could affect the localStorage quota. Mitigation: cap note size and show usage. |
| **Complexity** | **M** (1–2 weeks) |
| **Validation method** | A note survives navigation and reload; it shows author/source/template status; accepting a suggestion persists the decision and writes an audit event; rejecting it leaves the note unchanged. |

### F-08 — Data quality and normalization scorecard

| Field | Detail |
|---|---|
| **Problem solved** | Users cannot see completeness, missingness, duplicates, unit conflicts, or unmapped terms in their data. |
| **Inspiration / source** | Truveta normalization and "verify" workflow; TriNetX data quality; Weiskopf & Weng 2013; Sterne 2009. |
| **Does CURA MIND already have it?** | **Partially implemented.** `appDataSelectors.js` has completeness helpers; no cohort scorecard, no normalization map. |
| **What is actually missing** | A versioned mapping table for the vocabulary actually used; a per-field quality report; duplicate detection; unit-conflict detection; unmapped-term flags; attachment to dataset manifests. |
| **Technical requirements** | `src/lib/quality/normalization.js`; `src/lib/quality/scorecard.js`; `src/data/terminology.json` with source and version; UI panel; export. |
| **Dependencies** | F-04, F-02. |
| **Risks** | A partial mapping table could imply more coverage than it has. Mitigation: show mapped and unmapped counts explicitly; never guess a code. |
| **Complexity** | **M** (2–3 weeks) |
| **Validation method** | Fixtures with known missingness and unit conflicts produce exact expected values; every imported analyte is mapped or flagged; the mapping table version is shown. |

### F-09 — Verification Workbench

| Field | Detail |
|---|---|
| **Problem solved** | The benchmark engine reports discrimination but not calibration, subgroup performance, temporal validity, or fair comparison. |
| **Inspiration / source** | Aetion reproducible analyses; TRIPOD+AI; PROBAST; Van Calster calibration; UCI model card limitations. |
| **Does CURA MIND already have it?** | **Partially implemented.** `benchmark.js` computes guarded metrics; no calibration/subgroups/comparison contract. |
| **What is actually missing** | Calibration intercept/slope and Brier decomposition; subgroup metrics with minimum-n enforcement; temporal-split option; a comparison contract requiring identical dataset hash/split/preprocessing; a validation checklist. |
| **Technical requirements** | Extend `src/lib/benchmark.js` with new pure functions; add `src/lib/verification/comparison.js`; UI in `ResearchLab.jsx`/`Experiments.jsx`; no fabricated values when data is missing. |
| **Dependencies** | F-04, F-02. |
| **Risks** | Small subgroups can produce unstable metrics. Mitigation: return `insufficient-data` below a documented minimum. |
| **Complexity** | **L** (3–5 weeks) |
| **Validation method** | Recomputing the UCI calibration matches the model card within tolerance; a subgroup below the minimum returns `insufficient-data`; a comparison with mismatched hashes is blocked with a reason. |

### F-10 — Reproducible Report Envelope

| Field | Detail |
|---|---|
| **Problem solved** | Reports do not bind data hash, method, seed, code version, statistics, and limitations, so they cannot be reproduced or audited. |
| **Inspiration / source** | Aetion analysis specification; Flatiron endpoint validation; TRIPOD+AI; Ioannidis 2005; Open Science Collaboration 2015. |
| **Does CURA MIND already have it?** | **Partially implemented.** `researchReports.js` assembles descriptive reports; no envelope. |
| **What is actually missing** | A report manifest schema; dataset hash binding; method and seed fields; code-version field; stale-report detection; export. |
| **Technical requirements** | `src/lib/reports/envelope.js`; extend the existing report generator; UI panel; JSON export; validation on load. |
| **Dependencies** | F-08, F-04. |
| **Risks** | Code-version capture is environment-dependent. Mitigation: record the git commit when available and mark "unknown" otherwise. |
| **Complexity** | **M** (2–3 weeks) |
| **Validation method** | Re-running the same manifest produces identical statistics; changing the dataset hash invalidates the report; the manifest is visible in the UI and export. |

### F-11 — Transition Packet with completeness audit

| Field | Detail |
|---|---|
| **Problem solved** | There is no structured, evidence-linked handoff artifact; the current PDF pages either print or export synthetic content. |
| **Inspiration / source** | Ambience discharge summaries; Oracle/Epic handoff workflows; Jencks 2009; Kripalani 2007; Coleman 2006. |
| **Does CURA MIND already have it?** | **Partially implemented.** `ClinicalReportPDF.jsx` prints; `ClinicalPdfExportEngine.jsx` exports synthetic content. |
| **What is actually missing** | A packet assembled from local records with sections for diagnoses, medications, allergies, follow-up, red flags, pending results; per-item source; a missing-item list; print/JSON export. |
| **Technical requirements** | `src/lib/transition/packet.js`; reuse `healthAggregation.js`, `appDataSelectors.js`, `provenance.js`; UI page using existing `ux` kit; no clinical recommendation logic. |
| **Dependencies** | F-07, F-08. |
| **Risks** | A packet could be mistaken for a clinical discharge document. Mitigation: prominent "research/administrative prototype, not a clinical device" label; no orders or prescribing. |
| **Complexity** | **L** (3–4 weeks) |
| **Validation method** | A fixture patient produces every section either populated or explicitly missing; no invented values; the packet prints and exports; the completeness percentage is correct. |

### F-12 — Note provenance in the Evidence Ledger

| Field | Detail |
|---|---|
| **Problem solved** | Notes and generated text are not linked to the ledger. |
| **Inspiration / source** | Abridge linked evidence; Google cited timeline. |
| **Does CURA MIND already have it?** | **Missing** as a ledger integration (F-07 creates persistence). |
| **What is actually missing** | Source references on note blocks; a ledger view filtered by note; export. |
| **Technical requirements** | Extend the note schema with `claims[]`; render claim badges; reuse F-05 UI. |
| **Dependencies** | F-05, F-07. |
| **Risks** | Manual note text may have no source. Mitigation: mark "author-entered, no source" rather than fabricating one. |
| **Complexity** | **S** (3–5 days) |
| **Validation method** | A note with a linked claim shows the badge; a manually entered statement shows "author-entered, no source." |

---

## 3. P2 — Valuable additional capabilities

### F-13 — Medication reconciliation loop

| Field | Detail |
|---|---|
| **Problem solved** | Medication discrepancies between sources are not surfaced. |
| **Inspiration / source** | Ambience/Oracle medication assist; discharge medication error literature. |
| **Does CURA MIND already have it?** | **Missing.** `SmartPharmacy.jsx` displays medication views only. |
| **What is actually missing** | A source-A vs source-B reconciliation table; match/mismatch/unknown status; reviewer decision; persistence. |
| **Technical requirements** | `src/lib/medication/reconcile.js`; fixtures; UI panel; audit events. |
| **Dependencies** | F-11. |
| **Risks** | Drug-name matching is error-prone. Mitigation: exact/normalized match only; mismatches are flagged for human review; no therapeutic advice. |
| **Complexity** | **M** (2–3 weeks) |
| **Validation method** | Known duplicate and conflict fixtures produce the expected status; reviewer decisions persist; no recommendation is generated. |

### F-14 — Cohort quality gates in the local cohort explorer

| Field | Detail |
|---|---|
| **Problem solved** | Local cohort results do not disclose quality or size limitations. |
| **Inspiration / source** | TriNetX cohort feasibility; Truveta verify. |
| **Does CURA MIND already have it?** | **Partially implemented.** `cohortExplorer.js` counts records. |
| **What is actually missing** | Quality gates (minimum n, completeness threshold), explicit single-site label, export of the cohort definition. |
| **Technical requirements** | Extend `cohortExplorer.js`; UI in `ClinicalDataExplorer.jsx`; reuse F-08 scorecard. |
| **Dependencies** | F-08. |
| **Risks** | Gates could block legitimate small-cohort exploration. Mitigation: allow exploration but mark results below the gate as "descriptive only." |
| **Complexity** | **S–M** (1 week) |
| **Validation method** | A cohort below the minimum is labelled descriptive-only; the definition export reproduces the same count. |

### F-15 — Interoperability export

| Field | Detail |
|---|---|
| **Problem solved** | Records cannot leave the app in a standard, documented format. |
| **Inspiration / source** | FHIR exchange in enterprise platforms; expanded directive interoperability ambition. |
| **Does CURA MIND already have it?** | **Missing.** Ad hoc CSV/JSON only. |
| **What is actually missing** | A documented JSON schema and a FHIR-inspired bundle export; validation. |
| **Technical requirements** | `src/lib/interop/export.js`; schema file; UI action; explicit "not certified FHIR" label. |
| **Dependencies** | F-08. |
| **Risks** | "FHIR-inspired" could be mistaken for certified FHIR. Mitigation: label prominently; validate against the published local schema only. |
| **Complexity** | **M** (2 weeks) |
| **Validation method** | Export validates against the local schema; the UI states it is not certified FHIR. |

---

## 4. P3 — Conditional future capabilities

### F-16 — External validation dataset acquisition

| Field | Detail |
|---|---|
| **Problem solved** | The UCI benchmark has no external or temporal validation. |
| **Inspiration / source** | TRIPOD+AI; PROBAST; Finlayson dataset shift. |
| **Does CURA MIND already have it?** | **Missing.** |
| **What is actually missing** | A second, legitimately accessible dataset with a compatible target and governance. |
| **Technical requirements** | Data-use agreement; de-identification review; pipeline adaptation; pre-registered analysis. |
| **Dependencies** | Data access, legal review, F-09. |
| **Risks** | No suitable dataset may be obtainable. Mitigation: keep the benchmark internal and do not claim external validity. |
| **Complexity** | **L** (weeks to months, mostly non-engineering) |
| **Validation method** | Pre-registered protocol; external AUROC/AUPRC/calibration reported with confidence intervals; limitations documented. |

### F-17 — Registry enforcement across all modules

| Field | Detail |
|---|---|
| **Problem solved** | Registry records exist but are not consulted everywhere. |
| **Inspiration / source** | GE Edison governed deployment. |
| **Does CURA MIND already have it?** | **Missing** as enforcement. |
| **What is actually missing** | Middleware/tool guard that requires a registered model for OMNI and report generation; warnings elsewhere. |
| **Technical requirements** | Extend the registry API; add guards; UI warnings. |
| **Dependencies** | F-04, F-05, F-10. |
| **Risks** | Enforcement could break legacy demo pages. Mitigation: warn-only mode for demo routes; enforce only for OMNI and reports. |
| **Complexity** | **M** (2 weeks) |
| **Validation method** | An unregistered model cannot be selected in OMNI or reports; demo routes show a warning. |

### F-18 — Federated research infrastructure

| Field | Detail |
|---|---|
| **Problem solved** | Multi-site training without pooling data. |
| **Inspiration / source** | Owkin, NVIDIA FLARE, TriNetX. |
| **Does CURA MIND already have it?** | **Demo or placeholder only.** `FederatedResearch.jsx` is simulated. |
| **What is actually missing** | Real sites, secure aggregation, orchestration, governance. |
| **Technical requirements** | Partnerships and infrastructure that do not exist today. |
| **Dependencies** | External partners, legal agreements, security review. |
| **Risks** | High complexity and low feasibility in the current scope. Mitigation: keep the page labelled simulation; do not build. |
| **Complexity** | **XL** (multi-month programme) |
| **Validation method** | Not applicable until a real multi-site agreement exists. |

---

## 5. Priority summary

| Priority | Count | Feature IDs |
|---|---|---|
| P0 | 4 | F-01, F-02, F-03, F-04 |
| P1 | 8 | F-05, F-06, F-07, F-08, F-09, F-10, F-11, F-12 |
| P2 | 3 | F-13, F-14, F-15 |
| P3 | 3 | F-16, F-17, F-18 |
| **Total** | **18** | 15 core + 3 conditional |

---

## 6. Explicitly declined features

These are **not** in the roadmap and are not counted as gaps. They are documented so the decision is auditable.

| Declined feature | Reason |
|---|---|
| Radiology triage / imaging diagnosis | Requires FDA/CE clearance, imaging pipelines, PACS integration, and clinical evidence |
| Pathology diagnosis / whole-slide AI | Requires digital pathology infrastructure and clearances |
| Ambient speech recognition | Requires ASR, audio capture, language coverage, and EHR integration |
| EHR-native write-back | Requires vendor partnership and governance |
| Autonomous diagnosis or coding | Unsafe without clearance and clinician oversight |
| Population data network | Requires contracts, multi-site governance, and capital |
| Licensed guideline content | Copyright and licensing |
| Autonomous order execution | Human oversight required; suggestions only |
| General diagnostic chatbot | Would conflict with the evidence-first positioning and create unsupported clinical claims |

---

## 7. What each feature must not do

To keep the implementation honest, every feature in this register is bound by the following prohibitions:

1. Do not present a simulation as a measurement.
2. Do not present a heuristic as a validated probability.
3. Do not present a link as a verified claim.
4. Do not present a registry record as a clinical endorsement.
5. Do not present a packet as a clinical discharge document.
6. Do not remove or rename an existing route or API.
7. Do not change the localStorage schema without a read-compatible migration.
8. Do not deploy to production without separate authorization.

The implementation plan translates these into batch-level acceptance criteria.
