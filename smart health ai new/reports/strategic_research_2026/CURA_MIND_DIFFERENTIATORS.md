# CURA MIND — Original Differentiators

**Prepared for:** CURA MIND additive intelligence programme  
**Research access date:** 2026-11-19  
**Repository baseline:** `feat/t0-foundation` (uncommitted T0 work on `cf80b40`), post-T0 review 2026-11-19  
**Phase:** T0 foundation implemented and verified locally. This document records the post-T0 review. No merge, push, migration, or deployment was performed.  

**T0 update (2026-11-19):** F-01–F-04 are implemented and verified locally on `feat/t0-foundation` (uncommitted, on top of `cf80b40`). Verified: backend import succeeds and serves `/api/v1/health`; 16 pytest, 28 Vitest, and 3 Playwright smoke tests pass; lint exits 0; the production build passes; the configured provider key value is absent from the production bundle. `src/lib/dataStore.js` is the persistence seam (local default; server mode exposes health and patient profiles only); `src/lib/registry.js` registers the checksum-backed UCI benchmark and separates unregistered demo models; the unsupported `~25%` readmission claim is removed. No merge, push, database migration, or deployment was performed. T1 remains gated on explicit approval. Details: `CURA_MIND_POST_T0_30_PLATFORM_CHECKPOINT.md`.

**Rule:** a differentiator is listed only if it is (a) grounded in a documented competitor pattern or peer-reviewed requirement, (b) implementable with CURA MIND's verified assets, and (c) measurable. It is **not** claimed as achieved until the acceptance criteria pass.

---

## 1. Differentiator summary

| ID | Differentiator | Status today | Target status | Primary evidence |
|---|---|---|---|---|
| **D-1** | Cross-module claim-level evidence ledger | Not implemented (links only) | Implemented and verified | Google, Abridge, OpenEvidence, Regard |
| **D-2** | Refusal-first verification semantics | Partially present in `benchmark.js`, `filePipeline.js`, `hallucinationGuard.js` | Extended to ledger, subgroups, reports | Existing CURA MIND modules |
| **D-3** | Artifact-bound metrics | Present for UCI only | Generalized to registry and reports | UCI hash equality |
| **D-4** | Deterministic OMNI with exact-match confirmation | Present | Extended with claims and registry guard | OMNI audit |
| **D-5** | Registry guard at the point of use | Static registry with UCI checksum, limitations, and demo separation (T0); enforcement absent | Implemented | GE Edison, MONAI |
| **D-6** | Completeness-exposing transition packet | Not implemented | Implemented | Ambience, Oracle, Kripalani |
| **D-7** | Local-first, patient-owned architecture | Present | Preserved | Repository audit |
| **D-8** | Visible capability-status honesty | Partial (some pages label themselves) | Consistent across demo pages | Audit register |
| **D-9** | Reproducible report envelope with stale detection | Not implemented | Implemented | Aetion, TRIPOD+AI |
| **D-10** | Data-quality scorecard attached to conclusions | Not implemented | Implemented | Truveta, Weiskopf & Weng |

---

## 2. D-1 — Cross-module claim-level evidence ledger

**What it is.** Every statement produced by OMNI, a risk page, a note, or a report is represented as a claim object bound to a source (or explicitly marked `no-source`), a grade, a retrieval date, and a verification status. The same ledger is visible across modules.

**Why it is different.** The audited platforms attach citations inside their own products: Google's cited timeline, Abridge's linked evidence, OpenEvidence's graded answers, Regard's traceability. None of the public materials reviewed demonstrates a shared claim ledger that spans clinical notes, risk outputs, and research reports in one local workspace.

**Evidence.** `CURA_MIND_TOP_30_COMPETITIVE_INTELLIGENCE.md` profiles 11, 15, 19, and 20; WHO LMM guidance; Ji 2023; Singhal 2023.

**Current status.** `omniEvidence.js` returns source links and Europe PMC results. No claim objects exist.

**What it is not.** It is not a guarantee of correctness. A cited claim can still be wrong; the ledger makes the error auditable.

**Acceptance criteria.**
1. A supported claim renders with a source and a locatable span.
2. An unsupported claim renders `no-source`.
3. The same claim can be viewed from the note, OMNI, and report surfaces.
4. The ledger export validates against its schema.

**Risks.** Free-text decomposition may be unreliable; PDF sources may not support span links. Mitigation: start with structured tool outputs; support URL and text sources; mark unsupported formats.

---

## 3. D-2 — Refusal-first verification semantics

**What it is.** When the inputs cannot support a result, the system returns an explicit refusal instead of a plausible number. Existing examples:
- `benchmark.js` returns `BENCHMARK_UNAVAILABLE` without labels.
- `filePipeline.js` returns "Parser not configured for this format" for PDF/images.
- `hallucinationGuard.js` returns "Insufficient evidence".
- `researchStats.js` returns `insufficient-data` rather than estimating.

**Why it is different.** Most products optimize for a confident answer. Refusal is a product behaviour that requires deliberate design and is hard to retrofit.

**Evidence.** The audit verified these behaviours in code; they are not marketing claims.

**Current status.** Partially present and genuinely implemented in the named modules. Not yet extended to subgroups, calibration, or reports.

**What it is not.** It is not a claim that the system is always right; it is a claim that it will not fabricate when it cannot compute.

**Acceptance criteria.**
1. Every new metric path returns `insufficient-data` when its preconditions fail.
2. The UI displays the reason, not a blank or a zero.
3. Tests cover each refusal path.

**Risks.** Refusal can frustrate users. Mitigation: show what data would be needed to compute the result.

---

## 4. D-3 — Artifact-bound metrics

**What it is.** Reported metrics are bound to an artifact hash and render only from the artifact. The UCI page demonstrates this: the UI JSON is byte-identical to the research artifact, and the page shows "not available" when a value is absent.

**Why it is different.** Many dashboards display numbers that cannot be traced to a run. Artifact binding makes the number auditable.

**Evidence.** SHA-256 equality `4DA76E7C0289E725BC336CE513974934451E95680A410DC81A2CBD27FA507D11`; UCI model card.

**Current status.** Fully implemented for UCI; not generalized.

**What it is not.** It is not external validation; the artifact itself is an internal benchmark.

**Acceptance criteria.**
1. Every registered model record contains an artifact hash.
2. The UI refuses to render metrics without an artifact match.
3. A changed artifact invalidates the display.

**Risks.** Artifact storage may drift. Mitigation: hash verification on load.

---

## 5. D-4 — Deterministic OMNI with exact-match confirmation

**What it is.** OMNI routes requests through ordered intent rules to a fixed 21-tool registry. It has one consequential tool (`dataset.freeze`), and execution requires an exact match of the confirmed tool ID and arguments.

**Why it is different.** "Agentic" products often use opaque planners. OMNI is inspectable, reproducible, and refuses unregistered tools.

**Evidence.** `omniOrchestrator.js` lines ~305–332; tool ID enumeration.

**Current status.** Fully implemented as a deterministic orchestrator; evidence is links, not claims.

**What it is not.** It is not a general autonomous agent and does not plan across multiple turns.

**Acceptance criteria.**
1. A request maps to the expected tool(s) in fixture tests.
2. `dataset.freeze` never executes without confirmation.
3. An unregistered tool cannot execute.
4. Every turn writes an audit event.

**Risks.** Rule-based routing can miss novel phrasing. Mitigation: fall back to a capability list rather than guessing.

---

## 6. D-5 — Registry guard at the point of use

**What it is.** OMNI and report generation consult the model/dataset registry before using a model or dataset. An unregistered model cannot be used in a governed workflow.

**Why it is different.** Governance is usually a back-office catalog. Here it is enforced at execution.

**Evidence.** GE Edison AI Orchestrator; MONAI Model Zoo versioning; the pre-T0 audit finding that `ModelRegistry.jsx` was only a demo catalog.

**Current status.** Partially implemented in T0: `src/lib/registry.js` registers the UCI benchmark with checksum, metrics, limitations, and demo-model separation, and the unsupported `~25%` readmission claim is removed. Registry enforcement at OMNI/report generation is **not** implemented.

**What it is not.** It is not a regulatory approval system; it records intended use and validation status.

**Acceptance criteria.**
1. The UCI model is registered with hash and metrics. **Done in T0.**
2. An unregistered model is blocked in OMNI and reports. **Not yet done.**
3. Staleness is visible. **Not yet done.**

**Risks.** Enforcement can break demo pages. Mitigation: warn-only for demo routes; enforce for OMNI and reports.

---

## 7. D-6 — Completeness-exposing transition packet

**What it is.** A structured handoff artifact assembled from local records, with per-item source and an explicit list of missing items.

**Why it is different.** Documentation vendors generate summaries; the distinctive value is the **audit of what is missing**. A packet that says "allergies: not recorded" is safer than a packet that silently omits the section.

**Evidence.** Kripalani 2007 (communication deficits); Jencks 2009 (readmission burden); Ambience discharge summaries; Oracle/Epic handoff workflows.

**Current status.** Not implemented; current PDF pages print or export synthetic content.

**What it is not.** It is not a clinical discharge document and does not prescribe or order.

**Acceptance criteria.**
1. Every section is populated or explicitly missing.
2. Completeness percentage is computed from verified counts.
3. No invented values.
4. Print and JSON export work in both themes.

**Risks.** Misuse as a clinical document. Mitigation: prominent non-clinical label; no orders.

---

## 8. D-7 — Local-first, patient-owned architecture

**What it is.** Data stays in the browser by default; external calls are limited to an optional OpenAI request and non-identifying Europe PMC searches. Server mode is opt-in.

**Why it is different.** Population platforms and EHR agents are cloud- and network-centric. CURA MIND can serve settings where data cannot leave the local environment.

**Evidence.** Repository audit of external calls and persistence.

**Current status.** Fully implemented as a local-first architecture; not yet secure enough for multi-user clinical use.

**What it is not.** It is not a claim of HIPAA/GDPR compliance; authentication and encryption at rest are missing.

**Acceptance criteria.**
1. The default build transmits no patient data.
2. The data-flow diagram is published in the UI.
3. Server mode is off by default and requires explicit configuration.

**Risks.** Local-only limits collaboration. Mitigation: optional server mode.

---

## 9. D-8 — Visible capability-status honesty

**What it is.** The product shows whether a capability is real, deterministic, demo, or simulated. Several pages already do this (Federated Research, Fairness, Validation Study, Ambient SOAP). The target is consistent labelling across all demo pages and the six CRUD pages.

**Why it is different.** Most products do not label their simulations. Honesty is a trust differentiator, especially in medical software.

**Evidence.** Audit register of demo pages; existing page headers.

**Current status.** Partial; some pages label themselves, others do not.

**What it is not.** It is not an admission of failure; it is a deliberate trust strategy.

**Acceptance criteria.**
1. Every demo/placeholder page has a visible status badge.
2. The badge text matches the audit classification.
3. No page claims a capability the code does not perform.

**Risks.** Labels may reduce perceived polish. Mitigation: frame them as transparency.

---

## 10. D-9 — Reproducible report envelope with stale detection

**What it is.** A report carries its dataset hash, cohort definition, method, code version, seed, statistics, and limitations. Changing the data invalidates the report.

**Why it is different.** Reports are usually static documents. An envelope that invalidates itself is a stronger reproducibility guarantee.

**Evidence.** Aetion analysis specification; TRIPOD+AI; Ioannidis 2005; Open Science Collaboration 2015.

**Current status.** Not implemented.

**What it is not.** It is not a guarantee that the method is correct; it is a guarantee that the method is recorded.

**Acceptance criteria.**
1. Re-running the same manifest produces identical statistics.
2. A changed hash marks the report stale.
3. The manifest is visible and exportable.

**Risks.** Code-version capture may be environment-dependent. Mitigation: record "unknown" rather than a false commit.

---

## 11. D-10 — Data-quality scorecard attached to conclusions

**What it is.** Every dataset and report carries completeness, missingness, duplicate, unit-conflict, and unmapped-term metrics.

**Why it is different.** Quality reports are usually separate; attaching them to conclusions makes quality part of the claim.

**Evidence.** Truveta normalization and verify; TriNetX quality; Weiskopf & Weng 2013; Sterne 2009.

**Current status.** Not implemented at cohort level.

**What it is not.** It is not a data-cleaning guarantee; it discloses quality, it does not fix it.

**Acceptance criteria.**
1. Exact metrics on fixtures.
2. Unmapped terms flagged.
3. The scorecard appears in the report envelope.

**Risks.** Partial mapping may imply coverage. Mitigation: show mapped and unmapped counts explicitly.

---

## 12. What CURA MIND is not differentiating on

| Not a differentiator | Why |
|---|---|
| Population data scale | Cannot match Truveta, TriNetX, Flatiron, Tempus |
| Imaging/pathology accuracy | No clearances or imaging pipelines |
| Ambient documentation | No ASR or EHR integration |
| EHR write-back | No vendor partnership |
| Number of pages | Breadth is not value |
| General chatbot fluency | Conflicts with refusal-first positioning |

---

## 13. Validation of the differentiator claim

The differentiators are considered earned only when:

1. D-1, D-3, D-4, D-7 pass their acceptance tests on the baseline app.
2. D-2's refusal paths are covered by tests.
3. D-5, D-6, D-9, D-10 pass their feature acceptance tests.
4. D-8's labels match the audit register.
5. A user task study shows that a reviewer can trace a claim and reproduce a report faster than the manual baseline.

Until then, these are **target differentiators**, not achieved advantages.
