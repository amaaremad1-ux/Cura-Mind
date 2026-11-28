# CURA MIND — Cross-Platform Innovation Plan

**Prepared for:** CURA MIND additive intelligence programme  
**Research access date:** 2026-11-19  
**Repository baseline:** `feat/t0-foundation` (uncommitted T0 work on `cf80b40`), post-T0 review 2026-11-19  
**Phase:** T0 foundation implemented and verified locally. This document records the post-T0 review. No merge, push, migration, or deployment was performed.

**T0 update (2026-11-19):** F-01–F-04 are implemented and verified locally on `feat/t0-foundation` (uncommitted, on top of `cf80b40`). Verified: backend import succeeds and serves `/api/v1/health`; 16 pytest, 28 Vitest, and 3 Playwright smoke tests pass; lint exits 0; the production build passes; the configured provider key value is absent from the production bundle. `src/lib/dataStore.js` is the persistence seam (local default; server mode exposes health and patient profiles only); `src/lib/registry.js` registers the checksum-backed UCI benchmark and separates unregistered demo models; the unsupported `~25%` readmission claim is removed. No merge, push, database migration, or deployment was performed. T1 remains gated on explicit approval. Details: `CURA_MIND_POST_T0_30_PLATFORM_CHECKPOINT.md`.

**Purpose.** The expanded directive forbids building 30 isolated replicas. This plan combines complementary capabilities from different platforms into **seven original, integrated systems**, each of which solves a real problem, reuses existing CURA MIND modules, and has a measurable validation path.

---

## 1. System portfolio

| ID | System | Primary problem | Platform inspirations | Build priority |
|---|---|---|---|---|
| **IS-1** | Unified Evidence Ledger | Unverifiable AI conclusions; weak traceability | Google, Abridge, OpenEvidence, Regard, Truveta | P1 |
| **IS-2** | Data Quality & Provenance Layer | Fragmented, un-normalized, incomplete data | Truveta, TriNetX, Flatiron, nference | P1 |
| **IS-3** | Model & Dataset Registry | No governed model/dataset identity or validation status | GE Edison, NVIDIA MONAI, Epic Cosmos, Truveta | P0/P1 |
| **IS-4** | Verification Workbench | Evaluation limitations; unfair comparisons; dataset shift | Aetion, Flatiron, Unlearn (method), PROBAST/TRIPOD+AI | P1 |
| **IS-5** | Deterministic OMNI Orchestration | Disconnected tools; unsafe automation | Existing CURA MIND OMNI; Suki/Regard review patterns | P0/P1 |
| **IS-6** | Transition Packet | Unsafe, incomplete handoffs | Ambience, Oracle, Epic, Abridge, Kripalani/Jencks | P1 |
| **IS-7** | Research Report Envelope | Non-reproducible reports | Aetion, Flatiron, TRIPOD+AI, Open Science Collaboration | P1 |

---

## 2. IS-1 — Unified Evidence Ledger

### 2.1 Platform inspiration

- **Google Gemini for Healthcare** — cited chart timeline; every summary statement is intended to be traceable.
- **Abridge** — published work on confabulation elimination and note review; evidence attached to generated text.
- **OpenEvidence** — EvidenceGrade; evidence quality is surfaced rather than hidden.
- **Regard** — traceability of recommended diagnoses.
- **Truveta** — "Verify" workflow over normalized data.

### 2.2 Capabilities combined

| Capability | Source platform | CURA MIND implementation |
|---|---|---|
| Citation-to-claim binding | Google, Abridge | Claim objects with `sourceId` and `sourceSpan` |
| Evidence grading | OpenEvidence | Deterministic rubric with visible factors |
| Conflict detection | Systematic-review practice | Topic grouping and direction comparison |
| Review and acceptance | Regard, Suki | Review queue with accept/reject/edit |
| Provenance display | Truveta | Existing `provenance.js` extended to claims |

### 2.3 Real problem solved

Users cannot tell which statement is supported by which source, which is a deterministic calculation, which is a heuristic, and which is simulated. The ledger makes the distinction explicit and auditable.

### 2.4 Why integration creates value

Each platform implements one part inside its own silo. CURA MIND binds the same claim object to **clinical notes, OMNI answers, risk pages, and research reports**. A single ledger across modules means a reviewer can audit a conclusion once and see every place it appears.

### 2.5 Required architecture

```text
Tool / page produces a statement
        │
        ▼
Claim builder  ──►  grading.js  ──►  conflicts.js
        │                              │
        ▼                              ▼
Claim store (local or server)  ◄──  source registry
        │
        ▼
Ledger UI  ──►  Review queue  ──►  Audit event
```

### 2.6 Required data

- Source records: URL, title, publisher, date, access date, type.
- Claim records: text, type, source binding, grade, verification status.
- Review records: decision, reviewer, timestamp, rationale.
- Conflict records: topic, claim IDs, direction.

### 2.7 Required models and services

- No ML model required for v1; the rubric is deterministic.
- Optional: a text decomposition helper for free-text model output, behind a flag and with a fallback to manual claim entry.
- Existing services: `omniEvidence.js`, `provenance.js`, `audit.js`.

### 2.8 Security and privacy

- Source URLs may be external; no patient data leaves the app.
- Claim text may contain patient context; it stays local by default.
- Server mode requires authentication and role checks.

### 2.9 Expected measurable benefits

- Percentage of generated claims with a bound source.
- Percentage marked `no-source`.
- Conflicts surfaced per query.
- Time to trace a claim.
- Reviewer acceptance rate.

### 2.10 Validation methodology

Fixture-based tests with supported, unsupported, and contradictory claims; click-through verification; export schema validation; user task test measuring time-to-trace.

---

## 3. IS-2 — Data Quality & Provenance Layer

### 3.1 Platform inspiration

- **Truveta** — normalization to SNOMED CT, RxNorm, LOINC; audit-ready data; "Verify".
- **TriNetX** — cohort feasibility and source-site quality.
- **Flatiron** — curated, validated endpoints.
- **nference** — multimodal data inventory and privacy-by-design.

### 3.2 Capabilities combined

| Capability | Source platform | CURA MIND implementation |
|---|---|---|
| Terminology mapping | Truveta | Versioned local terminology map |
| Completeness/missingness | Truveta, TriNetX | Per-field scorecard |
| Provenance metadata | Truveta, Flatiron | Existing `provenance.js` + manifests |
| Multimodal inventory | nference | Modality status matrix with honest gaps |
| Cohort quality gates | TriNetX | Minimum-n and completeness thresholds |

### 3.3 Real problem solved

Data is fragmented, inconsistently labelled, and often incomplete. Without normalization and a quality report, every downstream claim is weaker than it appears.

### 3.4 Why integration creates value

The scorecard is not a separate dashboard; it is attached to the dataset manifest that the ledger and report envelope already use. Quality becomes part of every conclusion rather than a back-office report.

### 3.5 Required architecture

```text
Import parsers (existing)
        │
        ▼
Normalization map (versioned)  ──►  unmapped-term flags
        │
        ▼
Quality scorecard  ──►  dataset manifest (existing researchOps)
        │
        ├──►  Evidence Ledger (data-quality claims)
        ├──►  Report Envelope (quality section)
        └──►  Transition Packet (missing-item list)
```

### 3.6 Required data

- Terminology map entries with source and version.
- Per-field completeness and missingness.
- Duplicate and unit-conflict records.
- Modality inventory: parser, model, validation status.

### 3.7 Required models and services

- No ML model; deterministic mapping and counting.
- Existing services: `importPipeline.js`, `filePipeline.js`, `appDataSelectors.js`, `researchOps.js`.

### 3.8 Security and privacy

- Local processing by default.
- No external terminology service calls in v1; the map is bundled and versioned.
- Server mode stores only de-identified metadata unless explicitly configured.

### 3.9 Expected measurable benefits

- Mapped-term percentage.
- Unmapped-term count.
- Missingness disclosed in 100% of reports.
- Duplicate and unit-conflict counts.
- Cohort gate pass rate.

### 3.10 Validation methodology

Fixtures with known values; exact expected percentages; mapping-table version checks; a report that fails when the quality section is absent.

---

## 4. IS-3 — Model & Dataset Registry

### 4.1 Platform inspiration

- **GE HealthCare Edison** — AI Orchestrator and data traceability during algorithm development.
- **NVIDIA MONAI** — Model Zoo with versioned, documented models.
- **Epic Cosmos** — governed, restricted dataset access.
- **Truveta** — dataset provenance and audit readiness.

### 4.2 Capabilities combined

| Capability | Source platform | CURA MIND implementation |
|---|---|---|
| Model records with version and hash | MONAI, GE | Registry schema and UI |
| Dataset records with provenance | Truveta, Epic | Registry schema and UI |
| Intended use and validation status | GE, FDA-style governance | Required fields |
| Deployment status | GE Edison | `draft | validated-internal | external | retired` |
| Enforcement in workflows | GE Orchestrator | OMNI and report guards |

### 4.3 Real problem solved

Models and datasets are used without a durable identity, intended use, or validation record. At `cf80b40` the model registry was only a catalog, not governance.

**T0 status (2026-11-19).** The static foundation is implemented: `src/lib/registry.js` holds a UCI benchmark record with checksum, metrics, intended/prohibited use, limitations, and artifact links; `ModelRegistry.jsx` separates it from the demo catalog; `scanClaims` flags forbidden claim patterns. Still missing: persistence, dataset records, deployment status, staleness checks, and OMNI/report enforcement.

### 4.4 Why integration creates value

The registry is consulted by OMNI and by the report envelope, so governance happens at the point of use. A model cannot quietly appear in a report without a record.

### 4.5 Required architecture

```text
Registry store
   ├── Model records
   └── Dataset records
        │
        ├──► OMNI guard (models.compare, validation.benchmark, report.generate, uci.evidence)
        ├──► Report Envelope (registryRefs)
        └──► Registry UI (replaces demo catalog content)
```

### 4.6 Required data

- Identity, version, hash, artifact path.
- Intended use, training data, validation status.
- Metrics and limitations.
- Owner, registration date, last verified date, supersedes.

### 4.7 Required models and services

- No ML model; metadata service.
- Existing artifacts: UCI model card, evidence JSON, joblib.

### 4.8 Security and privacy

- Registry metadata is not patient data.
- Artifact paths must not expose credentials.
- Server mode restricts write access to authorized roles.

### 4.9 Expected measurable benefits

- Percentage of models with a complete record.
- Percentage of reports with registry references.
- Unregistered-model attempts blocked.
- Stale-record count.

### 4.10 Validation methodology

Register the UCI model and assert hash/metrics; attempt an unregistered model in OMNI and assert refusal; verify staleness display.

---

## 5. IS-4 — Verification Workbench

### 5.1 Platform inspiration

- **Aetion** — transparent, reproducible causal analysis.
- **Flatiron** — real-world endpoint validation.
- **Unlearn** — statistical validation and regulatory evidence (method inspiration only).
- **PROBAST / TRIPOD+AI** — reporting and risk-of-bias standards.

### 5.2 Capabilities combined

| Capability | Source platform | CURA MIND implementation |
|---|---|---|
| Guarded metrics | Existing `benchmark.js` | Retained and extended |
| Calibration and Brier | TRIPOD+AI, Van Calster | New pure functions |
| Subgroup metrics | Fairness literature | Minimum-n gates |
| Temporal split | Dataset-shift literature | Date-aware partition |
| Fair comparison | Aetion | Comparison contract |
| Validation checklist | PROBAST | UI checklist |

### 5.3 Real problem solved

Discrimination alone is treated as sufficient, comparisons are made across incompatible splits, and dataset shift is ignored.

### 5.4 Why integration creates value

The workbench is the same surface used for the UCI benchmark and for future models. It produces the evidence that the registry stores and the report envelope cites.

### 5.5 Required architecture

```text
Labelled data + split manifest
        │
        ▼
benchmark.js (existing)  ──►  calibration.js  ──►  subgroups.js
        │                         │                  │
        └─────────────► verification report ◄───────┘
                              │
                              ├──► Registry (metrics, limitations)
                              └──► Report Envelope (statistics, methods)
```

### 5.6 Required data

- Labelled rows with predictions.
- Split manifest with patient/date keys.
- Subgroup keys with minimum-n configuration.
- Dataset hash.

### 5.7 Required models and services

- Existing UCI model and artifacts.
- No new model training in v1; the workbench evaluates supplied predictions.

### 5.8 Security and privacy

- Subgroup analysis can reveal small groups; enforce minimum-n and aggregate-only output.
- No re-identification fields in exports.

### 5.9 Expected measurable benefits

- Models with calibration records.
- Comparisons blocked on mismatch.
- Subgroup gaps reported or explicitly `insufficient-data`.
- Reproducible metric re-runs.

### 5.10 Validation methodology

Recompute UCI metrics and calibration; assert tolerance; run mismatch fixtures; verify minimum-n refusal.

---

## 6. IS-5 — Deterministic OMNI Orchestration

### 6.1 Platform inspiration

- Existing CURA MIND OMNI (21 tools, 11 agents, one confirmation-gated write).
- **Suki / Regard** — suggestion with human action.
- **GE Edison** — orchestration with governance.
- **Google** — cited outputs.

### 6.2 Capabilities combined

| Capability | Source | CURA MIND implementation |
|---|---|---|
| Deterministic tool routing | Existing OMNI | Retained |
| Confirmation gate | Existing OMNI | Retained; no new writes |
| Claim output | Google, Abridge | Tools emit `claims[]` |
| Registry guard | GE Edison | Pre-execution check |
| Review action | Regard, Suki | Suggestions enter the review queue |
| Audit | Aetion-style traceability | Append-only event per turn |

### 6.3 Real problem solved

Tools are disconnected and AI output is not governed. OMNI already solves part of this; the innovation is to make every tool output evidence-bearing and registry-aware.

### 6.4 Why integration creates value

OMNI becomes the single execution path that produces auditable, evidence-linked, governed results — without becoming an opaque planner.

### 6.5 Required architecture

```text
User request
   │
   ▼
Deterministic intent router (existing)
   │
   ▼
Registry guard  ──►  Tool execution  ──►  Claim builder
   │                                        │
   ▼                                        ▼
Confirmation gate (existing)           Evidence Ledger
   │
   ▼
Audit event
```

### 6.6 Required data

- Tool registry (existing).
- Registry records.
- Claim records.
- Audit events.

### 6.7 Required models and services

- No LLM required; the orchestrator stays deterministic.
- Optional LLM only as a tool that returns claims.

### 6.8 Security and privacy

- One write tool remains the maximum.
- Exact-match confirmation remains mandatory.
- No patient data in literature queries.

### 6.9 Expected measurable benefits

- Percentage of OMNI turns with claims.
- Percentage of turns blocked by the registry guard.
- Audit completeness.
- Zero unconfirmed writes.

### 6.10 Validation methodology

Turn fixtures for each intent; assert tool selection and claim output; assert that `dataset.freeze` still requires confirmation; assert that an unregistered model is blocked.

---

## 7. IS-6 — Transition Packet

### 6.1 Platform inspiration

- **Ambience** — discharge summaries and handoff completeness.
- **Oracle / Epic** — handoff workflows.
- **Abridge** — evidence-linked summaries.
- **Kripalani 2007; Jencks 2009; Coleman 2006** — the clinical problem.

### 7.2 Capabilities combined

| Capability | Source | CURA MIND implementation |
|---|---|---|
| Structured handoff | Ambience, Oracle | Packet sections |
| Evidence links | Abridge | Claim badges per item |
| Completeness audit | Ambience | Missing-item list |
| Medication view | Oracle | Reconciliation table (F-13) |
| Quality data | IS-2 | Missingness disclosure |

### 7.3 Real problem solved

Handoffs are incomplete and unverifiable. The packet makes every section explicit and every missing item visible.

### 7.4 Why integration creates value

This is the demonstrator where the evidence ledger, quality layer, registry, and review queue meet a real clinical workflow. It is also the honest boundary: an administrative/research artifact, not a clinical discharge document.

### 7.5 Required architecture

```text
Local records + provenance + quality scorecard
        │
        ▼
Packet assembler  ──►  completeness audit  ──►  print/JSON
        │
        └──►  Claim badges (IS-1)
```

### 7.6 Required data

- Diagnoses, medications, allergies, follow-up, red flags, pending results.
- Source per item.
- Completeness configuration.

### 7.7 Required models and services

- No model; deterministic assembly.
- Existing services: `healthAggregation.js`, `appDataSelectors.js`, `provenance.js`.

### 7.8 Security and privacy

- Local by default; no external transmission.
- Prominent non-clinical label.
- No prescribing or ordering.

### 7.9 Expected measurable benefits

- Completeness percentage.
- Missing-item count.
- Items with a source.
- Time to assemble a packet.
- Reviewer correction rate.

### 7.10 Validation methodology

Fixture patient; expected section statuses; completeness calculation; print/export checks; light/dark theme checks.

---

## 8. IS-7 — Research Report Envelope

### 7.1 Platform inspiration

- **Aetion** — analysis specification separate from execution.
- **Flatiron** — endpoint validation.
- **TRIPOD+AI** — reporting completeness.
- **Open Science Collaboration; Ioannidis** — reproducibility evidence.

### 7.2 Capabilities combined

| Capability | Source | CURA MIND implementation |
|---|---|---|
| Descriptive statistics | Existing `researchStats.js` | Retained |
| Guarded benchmarks | Existing `benchmark.js` | Retained |
| Manifest binding | Aetion | Envelope fields |
| Dataset hash | Existing artifacts | Hash field |
| Quality section | IS-2 | Attached scorecard |
| Registry references | IS-3 | Attached records |
| Limitations | TRIPOD+AI | Required field |

### 7.3 Real problem solved

Reports are documents without their inputs. They cannot be reproduced or audited.

### 7.4 Why integration creates value

The report becomes a verifiable object: change the data and the report is marked stale. It is the output that ties every other system together.

### 7.5 Required architecture

```text
Statistics + benchmark + quality + registry refs + claims
        │
        ▼
Report Envelope (schema-validated)
        │
        ├──►  Human-readable view
        └──►  JSON export
```

### 7.6 Required data

- Dataset hash, cohort definition, method, code version, seed.
- Statistics and figures.
- Claims and limitations.
- Registry references.

### 7.7 Required models and services

- No model; deterministic assembly over existing statistics.

### 7.8 Security and privacy

- Local by default.
- No patient identifiers in exported manifests unless explicitly configured.
- Server mode requires authorization.

### 7.9 Expected measurable benefits

- Reports with a complete envelope.
- Identical re-run rate.
- Stale-report detection.
- Time to reproduce.

### 7.10 Validation methodology

Re-run fixture; hash change; schema validation; export review.

---

## 9. Integration map

```text
                    ┌─────────────────────────────┐
                    │        IS-5 OMNI            │
                    │  deterministic orchestration│
                    └──────────┬──────────────────┘
                               │ claims, guard, audit
                               ▼
┌──────────────┐      ┌─────────────────────┐      ┌──────────────────┐
│  IS-2 Data   │─────►│  IS-1 Evidence      │◄─────│  IS-3 Registry   │
│  Quality     │      │  Ledger             │      │  Model/Dataset   │
└──────┬───────┘      └──────────┬──────────┘      └────────┬─────────┘
       │                         │                          │
       │                         ▼                          │
       │              ┌─────────────────────┐               │
       │              │  IS-4 Verification  │               │
       │              │  Workbench          │               │
       │              └──────────┬──────────┘               │
       │                         │                          │
       ▼                         ▼                          ▼
┌──────────────────────────────────────────────────────────────────┐
│                     IS-7 Research Report Envelope                │
└──────────────────────────────┬───────────────────────────────────┘
                               │
                               ▼
                    ┌─────────────────────┐
                    │  IS-6 Transition    │
                    │  Packet (clinical   │
                    │  demonstrator)      │
                    └─────────────────────┘
```

**Reading the map:** the ledger is the hub; the registry governs what can be used; the quality layer governs what the data can support; the verification workbench produces the evidence; the report envelope binds it all; the transition packet demonstrates the result in a high-stakes workflow.

---

## 10. What is deliberately not integrated

| Capability | Why not |
|---|---|
| Imaging/pathology models | No clearance, pipeline, or clinical evidence |
| Ambient ASR | No audio infrastructure or EHR integration |
| Population data federation | No contracts or multi-site governance |
| Autonomous order execution | Human oversight required |
| Licensed guideline content | Copyright and licensing |
| General diagnostic chatbot | Conflicts with the evidence-first positioning |

These exclusions keep the integrated systems coherent and honest.

---

## 11. Build order

1. **B0–B3** — backend, tests, data adapter, registry foundation.
2. **B4–B6** — ledger, grading/conflicts, review queue, quality scorecard.
3. **B7–B9** — verification workbench, report envelope, transition packet.
4. **B10** — optional medication reconciliation and cohort gates.

The order is dependency-driven: the registry and data layer must exist before the ledger can bind claims; the ledger must exist before the report envelope can cite them.

---

## 12. What makes these systems original

They are not copies of any single product:

- The **claim object** is shared across clinical notes, OMNI answers, risk pages, and research reports — a cross-module binding the audited platforms do not publicly demonstrate.
- The **registry guard** runs at the point of tool execution, not in a back-office catalog.
- The **report envelope** invalidates itself when the data hash changes.
- The **transition packet** exposes missing items instead of hiding them.
- **OMNI stays deterministic** and refuses to execute unregistered or unconfirmed actions.

Originality here means independent integration and explicit refusal semantics, not novel mathematics.
