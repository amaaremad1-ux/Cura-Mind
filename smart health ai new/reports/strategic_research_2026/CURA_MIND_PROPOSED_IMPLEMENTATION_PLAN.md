# CURA MIND — Proposed Implementation Plan

**Prepared for:** CURA MIND additive intelligence programme  
**Research access date:** 2026-11-19  
**Repository baseline:** `feat/t0-foundation` (uncommitted T0 work on `cf80b40`), post-T0 review 2026-11-19  
**Phase:** T0 foundation implemented and verified locally. This document records the post-T0 review. No merge, push, migration, or deployment was performed.  
**Approval status:** Awaiting explicit user approval before any implementation.

**T0 update (2026-11-19):** F-01–F-04 are implemented and verified locally on `feat/t0-foundation` (uncommitted, on top of `cf80b40`). Verified: backend import succeeds and serves `/api/v1/health`; 16 pytest, 28 Vitest, and 3 Playwright smoke tests pass; lint exits 0; the production build passes; the configured provider key value is absent from the production bundle. `src/lib/dataStore.js` is the persistence seam (local default; server mode exposes health and patient profiles only); `src/lib/registry.js` registers the checksum-backed UCI benchmark and separates unregistered demo models; the unsupported `~25%` readmission claim is removed. No merge, push, database migration, or deployment was performed. T1 remains gated on explicit approval. Details: `CURA_MIND_POST_T0_30_PLATFORM_CHECKPOINT.md`.

---

## 1. Principles

1. **Additive only.** No rebuild, no replacement of architecture, no redesign, no removal of working functionality.
2. **Local-first default.** The current localStorage path remains the default. Server mode is opt-in and reversible.
3. **Reuse before add.** Every batch names the existing module it extends.
4. **Honest refusal.** When data, labels, groups, or sources are missing, the system returns an explicit "insufficient" status rather than a fabricated value.
5. **Reversible batches.** Each batch has a checkpoint, a rollback path, and independent value.
6. **No production deployment** without separate explicit authorization.

---

## 2. Target architecture

### 2.1 Current state (verified)

```
Browser
  React 19 + Vite 8 + Tailwind 4
  AppDataContext -> localStorage (sha_appdata_v2)
  OMNI deterministic tools -> existing lib modules
  Optional OpenAI call (key not configured in production)
  Europe PMC literature search (non-identifying queries)

Server (not used by the frontend)
  FastAPI + SQLModel + Alembic
  Broken import chain; no running service

Deployment
  Vercel static SPA (Vite build + rewrite)
```

### 2.2 Target state (additive)

```
Browser
  Existing React app (unchanged routes and UI identity)
  Data layer interface
    ├── LocalStore (default): existing AppDataContext + sha_appdata_v2
    └── ApiStore (opt-in): authenticated fetch adapter
  Evidence Ledger UI + Review Queue + Quality panel + Registry view
  OMNI now emits claim objects and consults the registry

Server (optional, feature-flagged)
  FastAPI (repaired)
    /api/v1/health
    /api/v1/auth/*
    /api/v1/records/*      (server mode only)
    /api/v1/evidence/*     (ledger persistence)
    /api/v1/registry/*     (model + dataset records)
    /api/v1/audit/*        (append-only hash chain)
  PostgreSQL via existing SQLModel/Alembic schema (only if compatible)

Deployment
  Unchanged Vercel static SPA; no production change in this programme
```

### 2.3 Why this is additive

- No existing route is removed or renamed.
- No existing component is replaced; new panels are mounted inside existing pages using the current `ux`/`ui` kits.
- The localStorage schema is read first and migrated in memory; the old key is retained.
- Server mode is a flag; with the flag off, behaviour is identical to today.
- The existing OMNI tool IDs remain valid; new fields are optional.

---

## 3. Batch plan

| Batch | Scope | Features | Gate | Status (2026-11-19) |
|---|---|---|---|---|
| **B0** | Backend import recovery + health endpoint | F-01 | `import app.main` succeeds; `/health` returns 200; frontend unchanged | **Implemented and verified in T0** |
| **B1** | Test harness + CI + regression baseline | F-02 | CI green on baseline; deliberate failure detected | **Implemented locally in T0**; CI not yet run on GitHub |
| **B2** | Data layer adapter + secure configuration | F-03 | Flag off = byte-identical behaviour; flag on = authenticated CRUD | **Implemented in T0 (partial server mode)** |
| **B3** | Registry foundation + claims hygiene | F-04 | UCI model registered; unsupported claim removed; unregistered model marked | **Implemented in T0 (static registry)** |
| **B4** | Evidence Ledger + grading + conflicts | F-05, F-06 | Claim fixture passes; conflict fixture passes; "no source" works | Not started; gated |
| **B5** | Review queue + note persistence/provenance | F-07, F-12 | Note survives reload; decision persists; audit event written | Not started; gated |
| **B6** | Quality scorecard + normalization | F-08 | Fixture values exact; unmapped terms flagged | Not started; gated |
| **B7** | Verification Workbench | F-09 | UCI calibration matches; mismatched comparison blocked | Not started; gated |
| **B8** | Report Envelope | F-10 | Re-run identical; stale report invalidated | Not started; gated |
| **B9** | Transition Packet | F-11 | Completeness audit correct; no invented values | Not started; gated |
| **B10** | P2 capabilities (optional, after review) | F-13, F-14, F-15 | Per-feature acceptance | Not started |
| **B11** | Conditional future | F-16…F-18 | Only if conditions are met | Not started |

Batches B0–B3 were executed as T0 under the explicit checkpoint instruction and are complete locally. B4–B9 are the next programme and remain gated on explicit approval. B10 is optional; B11 is not recommended now.

---

## 4. Backend recovery plan (B0)

### 4.1 Defects and fixes

| Defect | File / line | Fix |
|---|---|---|
| `pydantic_settings` missing and `pydantic.BaseSettings` removed in v2 | `backend/app/core/config.py` | Use `pydantic_settings.BaseSettings`; add the dependency to the environment; keep the same setting names |
| `api_router` never defined | `backend/app/api/v1.py` | Define one `router`; export `api_router = router` at the end; remove the duplicate second `router = APIRouter(...)` at line 351 |
| `get_current_active_user` missing | `backend/app/core/security.py` | Add the dependency function that wraps `get_current_user` and checks `is_active`; keep existing `get_current_user` unchanged |
| Duplicate FastAPI app | `backend/app/main.py` | Keep one `app = FastAPI(...)`; remove the second definition and the duplicate middleware/router block; preserve all route prefixes |
| `app.db.models` import path | `backend/app/api/v1.py` | Align to the actual package (`..models`) or create a compatibility module; do not move model definitions |
| API/model field mismatches | `backend/app/api/v1.py`, `backend/app/models.py` | Audit field-by-field; fix only mismatched references; do not alter the database schema in B0 |
| Router prefix | `main.py` / `v1.py` | Ensure the app includes the router once at `/api/v1`; verify `/api/v1/health` |

### 4.2 B0 scope boundary

**In scope:** imports, one app, one router, one security dependency, a health endpoint, OpenAPI rendering.

**Out of scope:** database writes, authentication flows, record CRUD, migrations, deployment.

### 4.3 B0 acceptance

- `PYTHONPATH=backend python -c "import app.main"` exits 0.
- `/api/v1/health` returns 200 with `{"status":"healthy", "timestamp": ...}`.
- `/api/openapi.json` renders 19 paths with no `/api/v1/v1/` duplication.
- `npm run build` still passes with the same output.
- `git diff` touches only `backend/` and test files.

**T0 execution note (2026-11-19).** The executed scope was broader than the original B0 boundary: registration/login/me, patient-profile CRUD, and several list/create endpoints were verified with a disposable SQLite database. No database migration was run, and PostgreSQL deployment remains unverified. The exact test evidence is in `CURA_MIND_POST_T0_30_PLATFORM_CHECKPOINT.md`.

---

## 5. Data layer adapter (B2)

### 5.1 Interface

```text
DataStore
  load(): AppData
  save(data): void
  subscribe(listener): unsubscribe
  mode: 'local' | 'server'
```

### 5.2 Implementations

| Implementation | Behaviour |
|---|---|
| `LocalStore` | Wraps the existing `AppDataContext` localStorage logic; key `sha_appdata_v2`; legacy key fallback; identical serialization |
| `ApiStore` | Authenticated fetch to `/api/v1/records`; optimistic read; error surface; same `AppData` shape |

### 5.3 Migration rule

1. Read `sha_appdata_v2`.
2. Parse and validate.
3. If a new field is missing, add defaults in memory.
4. Write only after a successful parse.
5. Never delete the old key automatically.
6. Show a one-time notice if the schema was upgraded.

### 5.4 Acceptance

- With `VITE_DATA_MODE=local` (default), all routes behave exactly as before.
- With `VITE_DATA_MODE=server`, login is required and records persist across browsers.
- A corrupted localStorage value produces an error boundary, not data loss.

---

## 6. Evidence Ledger design (B4)

### 6.1 Claim object

```json
{
  "id": "clm_...",
  "claim": "The patient's FIB-4 is 2.7, in the indeterminate band.",
  "claimType": "deterministic | retrieved | generated | simulated | author-entered",
  "sourceId": "src_...",
  "sourceSpan": "text or page reference",
  "grade": "guideline | systematic-review | rct | observational | expert | none",
  "gradeBasis": "CURA MIND heuristic rubric v1",
  "retrievedAt": "2026-11-19T00:00:00Z",
  "verification": "supported | partially-supported | unsupported | no-source",
  "toolId": "liver.assess",
  "limitations": "..."
}
```

### 6.2 Ledger behaviour

- Every OMNI tool result that contains a statement produces one or more claim objects.
- A tool that cannot supply a source emits `verification: "no-source"` rather than omitting the claim.
- Deterministic calculations are marked `claimType: "deterministic"` with the formula citation as the source.
- Simulations are marked `claimType: "simulated"` and cannot be filtered into "verified" views.
- The UI renders a badge per claim and a side panel with the source.

### 6.3 Conflict detection

- Group claims by normalized topic (tool ID + entity + property).
- Compare direction (increase/decrease, present/absent, supports/refutes).
- Emit a conflict object when directions differ and both claims have a grade above "none".
- Never auto-resolve; the reviewer decides.

### 6.4 Acceptance

- Supported fixture → `supported`.
- Unsupported fixture → `unsupported` or `no-source`.
- Contradictory fixtures → conflict object with both claim IDs.
- Export validates against the schema.

---

## 7. Registry design (B3)

### 7.1 Record schema

```json
{
  "id": "mdl_...",
  "kind": "model | dataset",
  "name": "UCI 30-day readmission — hist_gradient_boosting",
  "version": "1.0.0",
  "hash": "sha256:...",
  "artifactPath": "research/uci_readmission/artifacts/...",
  "intendedUse": "research benchmark; not clinical",
  "trainingData": "UCI Diabetes 130-US Hospitals 1999–2008",
  "validationStatus": "internal-benchmark-only",
  "metrics": { "auroc": 0.6627, "auprc": 0.2249 },
  "limitations": ["random split", "no external validation", "no fairness audit"],
  "owner": "CURA MIND research",
  "registeredAt": "2026-11-19",
  "lastVerifiedAt": "2026-11-19",
  "supersedes": null
}
```

### 7.2 Enforcement

- OMNI `models.compare`, `validation.benchmark`, `report.generate`, and `uci.evidence` consult the registry.
- An unregistered model can be displayed in a demo page but cannot be used in an OMNI workflow.
- Staleness (`lastVerifiedAt` older than a configured window) is visible.

### 7.3 Claims hygiene

- **Done in T0:** removed the readmission heuristic's unsupported "~25%" text and added a static scanner in `src/lib/registry.js` that flags forbidden claim patterns.
- **Remaining:** the scanner is a guardrail, not an evidence ledger; bind each claim to a source or mark it `no-source` (B4/B5).
- Ensure every demo page carries a visible status badge consistent with the audit.
- Do not remove the pages; label them accurately.

---

## 8. Quality scorecard design (B6)

### 8.1 Metrics

| Metric | Definition |
|---|---|
| Field completeness | Non-null, non-empty values / expected records |
| Missingness pattern | Per-field missing count and percentage |
| Duplicate rate | Exact and near-duplicate records |
| Unit conflicts | Same analyte reported in incompatible units |
| Unmapped terms | Terms absent from the versioned terminology map |
| Date coverage | Earliest and latest record; gaps |
| Source coverage | Records with provenance vs without |

### 8.2 Terminology map

- Scope: only the analytes, conditions, and medications already present in CURA MIND.
- Each entry: `{localLabel, code, system, version, source, verifiedAt}`.
- No guessed mappings; unmapped is a valid, visible state.

### 8.3 Acceptance

- Fixture percentages are exact.
- Every imported analyte is mapped or flagged.
- The scorecard attaches to dataset manifests and reports.

---

## 9. Verification Workbench design (B7)

### 9.1 Additions to the benchmark engine

| Function | Purpose | Refusal condition |
|---|---|---|
| `calibration(yTrue, yScore)` | Intercept, slope, Brier | Missing labels or constant scores |
| `brierDecomposition` | Reliability, resolution, uncertainty | Missing labels |
| `subgroupMetrics(rows, groupKey)` | Per-group AUROC/sensitivity/specificity | Group below minimum n |
| `temporalSplit(rows, dateKey)` | Train on earlier, test on later | Missing dates or empty partition |
| `comparisonContract(a, b)` | Require same dataset hash, split, preprocessing | Any mismatch |

### 9.2 Acceptance

- UCI calibration matches the artifact within a documented tolerance.
- A subgroup below the minimum returns `insufficient-data`.
- A mismatched comparison is blocked with the exact mismatch reason.

---

## 10. Report Envelope design (B8)

### 10.1 Envelope fields

`reportId`, `title`, `createdAt`, `author`, `datasetHash`, `cohortDefinition`, `method`, `codeVersion`, `seed`, `statistics`, `figures`, `claims[]`, `limitations[]`, `registryRefs[]`, `schemaVersion`.

### 10.2 Behaviour

- The report refuses to render if a required envelope field is missing; it lists the missing fields.
- Changing the dataset hash marks the report `stale`.
- The export is JSON plus a human-readable view; no fabricated statistics.

### 10.3 Acceptance

- Two runs with the same manifest produce identical statistics.
- A changed hash marks the report stale.
- The UI shows the manifest next to the report.

---

## 11. Transition Packet design (B9)

### 11.1 Sections

| Section | Source | Missing behaviour |
|---|---|---|
| Diagnoses | Local records | "Not recorded" |
| Medications | Local records / pharmacy | "Not recorded" |
| Allergies | Local records | "Not recorded" |
| Follow-up | Local records | "Not recorded" |
| Red flags | Authored checklist | "Not recorded" |
| Pending results | Local records | "Not recorded" |
| Source per item | Provenance | "No source" |
| Completeness audit | Computed | Percentage + list |

### 11.2 Boundaries

- No prescribing, ordering, or therapeutic recommendation.
- Prominent label: "Research/administrative prototype — not a clinical discharge document."
- Print and JSON export only.

### 11.3 Acceptance

- Fixture patient → every section populated or explicitly missing.
- No invented values.
- Completeness percentage equals the verified count.
- Printing and export work in light and dark themes.

---

## 12. OMNI integration

### 12.1 Changes

- Tools gain optional `claims[]` output.
- The orchestrator attaches the ledger ID to the turn result.
- The registry guard runs before `models.compare`, `validation.benchmark`, `report.generate`, and `uci.evidence`.
- The confirmation gate for `dataset.freeze` remains unchanged.
- No new write tools are added in B0–B9.

### 12.2 Compatibility

- Existing tool IDs and argument shapes remain valid.
- Existing UI traces remain valid; new fields are additive.
- If the ledger is unavailable, OMNI falls back to the current evidence links and marks `ledger: unavailable`.

---

## 13. Demo and placeholder disposition

| Module | Disposition | Reason |
|---|---|---|
| `FederatedResearch.jsx` | Keep, label simulation | No real federated infrastructure |
| `ModelRegistry.jsx` | Replace content with registry-backed records | The page becomes the real registry view |
| `FairnessResearch.jsx` | Keep, label synthetic | Requires real subgroup data |
| `ValidationStudy.jsx` | Keep, label synthetic | No real device |
| `ZeroKnowledgeGenomics.jsx` | Keep, label simulation | No real proof system |
| `MultiAgentSwarmControl.jsx` | Keep, label scripted | No real multi-agent execution |
| `XAIExplainability.jsx` | Keep; recompute over real data where available, otherwise label synthetic | Arithmetic is real; cases are synthetic |
| `ClinicalPdfExportEngine.jsx` | Keep; label synthetic content; retain hash chain | Content is synthetic |
| `PatientDigitalTwin.jsx` | Keep, label simulation | No validated digital twin |
| `CausalInferenceEngine.jsx` | Keep, label teaching demo | Fixed DAG |
| `AdversarialOODGuard.jsx` | Keep, label synthetic priors | No production drift data |
| `SyntheticCohortEngine.jsx` | Keep, label synthetic cohort | Real math, synthetic data |
| `AmbientVoiceSOAP.jsx` | Keep, label scripted | No microphone |
| `ClinicalNotesSOAP.jsx` | Make persistent, add provenance, label template draft | F-07 |
| Six CRUD pages | Move to the real store or label "local demo only" | They currently lose data |
| `Experiments.jsx` | Keep simulated metrics but link to the real benchmark path | F-09 |

No demo page is deleted. The rule is **label accurately, then upgrade only where the capability can be real**.

---

## 14. Testing strategy

| Test type | Tool | Scope | Pass condition |
|---|---|---|---|
| Unit | Vitest | Deterministic libs, ledger, grading, registry, quality, envelope | 100% of new pure functions covered by at least one assertion |
| Integration | Vitest + jsdom | Store adapter, OMNI ledger attachment, review queue | Cross-module flow produces the expected record |
| API | pytest + httpx | Health, auth, records, registry, audit | Status codes and schemas match the contract |
| Frontend workflow | Playwright | Critical routes and new panels | Smoke suite passes in light and dark themes |
| Database | pytest | Only if server mode uses the DB | Migrations apply and roll back cleanly |
| Model evaluation | Python | UCI reproduction, calibration, subgroups | Values match artifacts within tolerance |
| Reproducibility | Python + CI | Dataset hash, seed, report re-run | Identical outputs |
| Security | Manual + dependency audit | Secrets, auth, input handling | No key in bundle; 401/403 behave correctly |
| Regression | Playwright + build | All existing routes | Route smoke suite passes; build size is not worse than the baseline by more than 5% |
| Responsive UI | Playwright viewports | New panels | No overflow at 360 px, 768 px, 1280 px |
| Theme | Playwright | New panels | Light and dark tokens render; no hard-coded colours |

Test reporting separates **passed**, **failed**, **blocked**, and **not tested**, as required.

---

## 15. Security and privacy

| Control | Plan |
|---|---|
| Authentication | JWT on the repaired backend; server mode only |
| Authorization | Role claims; route guards; patient/clinician separation |
| Secrets | No provider key in the production bundle; server proxy in server mode |
| Data minimization | No patient data in literature queries; local-first default |
| Encryption at rest | Documented as absent in local mode; server mode uses the database's controls |
| Audit | Append-only server log with SHA-256 chain; local mode labels its trail as demo |
| Consent | The demo consent page is not treated as a legal consent record; a real consent model is P2 |
| External calls | Only OpenAI (opt-in) and Europe PMC (non-identifying); documented in the UI |
| Threat model | Written before B2; reviewed before server mode is enabled |

---

## 16. Rollback and checkpoints

| Batch | Checkpoint | Rollback |
|---|---|---|
| B0 | Commit after backend import passes | Revert `backend/` changes; frontend untouched |
| B1 | Commit after CI is green | Revert test/CI files |
| B2 | Commit after flag-off regression | Disable the flag; localStorage path remains |
| B3 | Commit after registry tests | Revert registry files; demo catalog restored |
| B4–B9 | One commit per feature | Revert the feature commit; no schema removal |
| B10 | Separate branch | Not merged unless approved |

Rules:

- No force-push.
- No deletion of the old localStorage key.
- No production deployment.
- Each batch must keep `npm run build` green.
- Each batch must keep the route smoke suite green.

---

## 17. Effort estimate (indicative)

| Batch | Effort | Confidence |
|---|---|---|
| B0 | 1–2 weeks | Medium |
| B1 | 1–2 weeks | Medium |
| B2 | 1–2 weeks | Medium |
| B3 | 1–2 weeks | High |
| B4 | 3–5 weeks | Medium |
| B5 | 1–2 weeks | High |
| B6 | 2–3 weeks | Medium |
| B7 | 3–5 weeks | Medium |
| B8 | 2–3 weeks | High |
| B9 | 3–4 weeks | Medium |
| **B0–B9 total** | **~18–30 weeks** | Indicative only |

These are engineering estimates, not commitments. They assume one senior engineer with domain support and no external blockers. They should be re-estimated after B0 and B1.

---

## 18. Approval gate

T0/B0–B3 was authorized by the explicit checkpoint instruction and is complete locally. The T1/B4–B9 programme does not begin until the user explicitly approves it.

### 18.1 What is being requested

1. Approval of the post-T0 research findings and the selected primary problem.
2. Approval to begin **B4–B9** (differentiation) on the development branch.
3. Optional: approval of **B10** (P2 capabilities) after a separate review.
4. No approval is requested for production deployment; that requires a separate authorization.

### 18.2 What will not happen without approval

- No T1 application code changes (B4–B9).
- No configuration changes beyond the existing T0 work.
- No database migration.
- No deployment.
- No branch merge or push.

### 18.3 Decision options

| Option | Meaning |
|---|---|
| **A** | Approve B4–B6 first (evidence ledger, review queue, quality scorecard); review again before B7–B9 |
| **B** | Approve B4–B9; implement in batches with checkpoints |
| **C** | Approve the research but request changes to the problem or scope |
| **D** | Reject the plan; no T1 implementation |

**Gate state: T1 CLOSED — awaiting explicit approval.**
