# CURA MIND — Blue Ocean Strategy

**Prepared for:** CURA MIND additive intelligence programme  
**Research access date:** 2026-11-19  
**Repository baseline:** `feat/t0-foundation` (uncommitted T0 work on `cf80b40`), post-T0 review 2026-11-19  
**Phase:** T0 foundation implemented and verified locally. This document records the post-T0 review. No merge, push, migration, or deployment was performed.

**T0 update (2026-11-19):** F-01–F-04 are implemented and verified locally on `feat/t0-foundation` (uncommitted, on top of `cf80b40`). Verified: backend import succeeds and serves `/api/v1/health`; 16 pytest, 28 Vitest, and 3 Playwright smoke tests pass; lint exits 0; the production build passes; the configured provider key value is absent from the production bundle. `src/lib/dataStore.js` is the persistence seam (local default; server mode exposes health and patient profiles only); `src/lib/registry.js` registers the checksum-backed UCI benchmark and separates unregistered demo models; the unsupported `~25%` readmission claim is removed. No merge, push, database migration, or deployment was performed. T1 remains gated on explicit approval. Details: `CURA_MIND_POST_T0_30_PLATFORM_CHECKPOINT.md`.

**Strategic premise.** The 30-platform research shows a market that is vertically specialized and capital-intensive. CURA MIND cannot win by adding more categories. It can win by occupying the space the incumbents have not integrated: **a local-first, evidence-linked research and clinical intelligence workspace where every conclusion is traceable to its data, method, and source, and every unsupported claim is visibly marked as unsupported.**

This is a Blue Ocean argument only to the extent that the evidence supports it. The incumbents are not failing; they are optimizing for different buyers. CURA MIND's opportunity is a different buyer with a different job to be done.

---

## 1. Strategy canvas

The canvas compares the factors that buyers in this market compete on. Scores are qualitative (low / medium / high) and are derived from the documented profiles, not from vendor rankings.

| Competitive factor | Population data platforms (Tempus, Flatiron, Truveta, TriNetX, ConcertAI) | Documentation/EHR agents (Dragon, Oracle, Epic, Abridge, Ambience, Nabla, Suki) | Knowledge/decision tools (OpenEvidence, Regard) | Imaging/pathology (Aidoc, Viz, Qure, PathAI, Paige, Cleerly, Siemens, Philips, GE) | CURA MIND target |
|---|---|---|---|---|---|
| Population data scale | High | Low | Low | Low | **Low (deliberate)** |
| Regulatory clearance for diagnosis | Low | Low | Low | High | **None (deliberate)** |
| Ambient capture / ASR | Low | High | Low | Low | **None (deliberate)** |
| EHR-native write-back | Low | High | Medium | Medium | **None (deliberate)** |
| Claim-level evidence traceability | Medium | Medium | Medium-High | Low | **High** |
| Data normalization and quality transparency | High | Low | Low | Low | **High (within local vocabulary)** |
| Model and dataset registry with validation status | Medium | Low | Low | Medium | **High** |
| Reproducibility of analyses | Medium | Low | Low | Low | **High** |
| Local-first / patient-owned data | Low | Low | Low | Low | **High** |
| Human-in-the-loop review | Medium | High | High | Medium | **High** |
| Honest capability labelling | Low-Medium | Low-Medium | Medium | Low-Medium | **High** |
| Breadth of disconnected modules | Low | Medium | Low | Medium | **Reduced (deliberate)** |
| Price / access for an individual or small team | Low | Low | Medium | Low | **High** |

### Reading the canvas

- CURA MIND is **not** trying to match the incumbents on data scale, clearance, ASR, or EHR write-back. Those factors are deliberately low.
- CURA MIND is raising the factors that the incumbents treat as secondary: traceability, reproducibility, quality transparency, registry discipline, local ownership, and honest labelling.
- The canvas is a strategy hypothesis, not a measured market survey. It should be re-scored after the first implementation release with user evidence.

---

## 2. Four actions framework

### 2.1 Eliminate

| Factor to eliminate | Why |
|---|---|
| Population data-network ambition | Requires contracts, governance, and capital that do not exist; competing there would starve the defensible niche |
| Imaging and pathology diagnosis | Requires clearances and clinical evidence; unsafe to approximate |
| Ambient speech recognition | Requires ASR infrastructure and EHR integration; structured text is sufficient |
| EHR-native write-back | Requires vendor partnership; export is the honest boundary |
| Autonomous diagnosis or coding | Unsafe; violates human-oversight requirements |
| Demo pages presented as working capabilities | Erodes trust and contradicts the platform's own evidence-first positioning |
| Unqualified percentage claims (the readmission heuristic's "~25%" was removed in T0; the policy remains) | Fabricated precision is the opposite of the brand promise |

### 2.2 Reduce

| Factor to reduce | Why |
|---|---|
| Number of disconnected modules | Breadth without integration increases surface area and maintenance without increasing value |
| Duplicate presentation layers (e.g., two OMNI surfaces) | Consolidate behaviour behind one orchestrator; keep both shells only if they serve distinct users |
| Simulated metrics presented without context | Keep simulations, but label them and separate them from measured results |
| Manual status maintenance | Replace hand-maintained badges with registry-driven status where possible |
| Custom export formats | Prefer one documented schema over many ad hoc exports |

### 2.3 Raise

| Factor to raise | Target |
|---|---|
| Claim-level evidence traceability | Every generated statement has a source, a grade, or an explicit "no source" |
| Reproducibility | Every report carries a dataset hash, method, seed, code version, and limitations |
| Data quality transparency | Every cohort shows completeness, missingness, duplicates, unit conflicts, and unmapped terms |
| Model/dataset governance | Every model and dataset has a version, intended use, validation status, and artifact link |
| Human oversight | Every consequential AI output enters a review queue with accept/reject/edit and audit |
| Honesty of capability status | The seven-status vocabulary is visible in the product, not only in reports |
| Local ownership and privacy | Local-first remains the default; server mode is opt-in and access-controlled |

### 2.4 Create

| New value | What it is | Why it is new in this combination |
|---|---|---|
| **Unified Evidence Ledger** | A cross-module ledger that binds claims from OMNI, reports, risk pages, and notes to sources and grades | Incumbents bind evidence inside their own product silos; CURA MIND binds it across clinical and research outputs |
| **Verification Workbench** | A benchmark workspace that refuses to compute without labels, reports calibration and subgroup gaps, and links every metric to an artifact hash | Most platforms report performance; few expose refusal semantics and artifact binding in the same workflow |
| **Model & Dataset Registry with enforcement** | A registry that OMNI and reports must consult before using a model or dataset | Governance is usually an enterprise back-office function; CURA MIND makes it part of the daily workflow |
| **Transition Packet with completeness audit** | A discharge/transition summary assembled from local records, with per-item source and a missing-item list | Documentation vendors generate notes; the distinctive value is the explicit completeness and provenance audit |
| **Deterministic OMNI with confirmation and audit** | A small, inspectable tool registry with one consequential write and an exact-match confirmation gate | "Agentic" is common; deterministic, auditable, refusal-first orchestration is not |
| **Research Report Envelope** | A reproducible report format that fails when the data hash changes | Reports are usually documents; here the report is bound to its inputs |

---

## 3. Six paths framework

### Path 1 — Across alternative industries

Look at what buyers use instead of a platform: spreadsheets, ad hoc PDFs, email threads, local scripts, and manual literature searches. CURA MIND can replace the ad hoc bundle with one workspace that keeps the evidence and the method attached.

### Path 2 — Across strategic groups

Population-data platforms sell access; documentation vendors sell time savings; knowledge tools sell answers. CURA MIND sells **verifiability**. That is a different value proposition, not a cheaper version of the same one.

### Path 3 — Across the buyer chain

The buyer may be a researcher, a clinician, a small clinic, or a patient. The shared job is: "Show me why this conclusion should be trusted." The platform can serve the researcher and the clinician with the same evidence ledger while keeping their views separate.

### Path 4 — Across complementary offerings

The complements are data import, statistics, benchmarking, provenance, and reporting. Incumbents often own one complement and integrate the rest through enterprise services. CURA MIND can integrate the complements locally.

### Path 5 — Across functional and emotional appeal

Functional: fewer manual steps, fewer unsupported claims. Emotional: confidence that the system will say "I don't know" rather than invent an answer. The hallucination guard and benchmark refusal are emotional differentiators as much as technical ones.

### Path 6 — Across time

The market is moving toward evidence-grounded AI, auditability, and model governance. CURA MIND's provenance-first architecture is aligned with where the market is going, provided the evidence ledger and registry enforcement are actually built. T0 added the static registry foundation; the ledger and enforcement remain future work.

---

## 4. Value innovation proposition

> **For researchers and clinicians who need to defend a conclusion, CURA MIND is a local-first medical intelligence workspace that attaches every claim to its data, method, and source — and refuses to pretend when the evidence is missing.**

The proposition has three testable promises:

1. **Traceability** — a user can click any conclusion and see its inputs, method, and sources.
2. **Reproducibility** — a report can be re-run from its manifest and produce the same result.
3. **Honesty** — an unsupported or unavailable result is labelled, not fabricated.

If any of these fails in testing, the proposition is not yet earned.

---

## 5. Where to play, how to win

| Dimension | Choice |
|---|---|
| **Where to play** | Individual researchers, small research teams, clinicians and small clinics that need an auditable local workspace; educational and research settings; settings where data cannot leave the local environment |
| **Where not to play** | Population data licensing, regulated imaging/pathology diagnosis, ambient capture, EHR-native write-back, autonomous coding |
| **How to win** | Evidence ledger + verification workbench + registry + transition packet, integrated through OMNI, with honest status labelling |
| **Capabilities to build** | Claim objects, source binding, grading rubric, conflict flags, normalization map, quality scorecard, registry records, benchmark extensions, review queue, reproducible report envelope |
| **Capabilities to reuse** | Deterministic calculators, signal math, research statistics, guarded benchmark, import parsers, provenance objects, OMNI registry, UCI artifacts |
| **Capabilities to retire or relabel** | Unqualified demo claims; duplicate presentation layers; unsupported percentage claims |

---

## 6. Non-copy boundaries

CURA MIND must not:

- Copy proprietary code, UI, workflows, or content from any competitor.
- Reproduce NCCN, UpToDate, NEJM, or other licensed content.
- Present a vendor's clearance as its own.
- Use a competitor's data or trademarks in its marketing.
- Claim that a functional pattern is an implementation.
- Claim clinical validity from a research benchmark.

The Blue Ocean argument depends on independent implementation of public functional patterns, not on imitation.

---

## 7. Risks to the strategy

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| The evidence ledger becomes a metadata exercise with no user value | Medium | High | Require a click-through from a real claim to a real source in the first release; test with users |
| Registry enforcement slows every workflow | Medium | Medium | Enforce only for OMNI and report generation in the first release; allow draft models with an explicit "unregistered" warning elsewhere |
| The platform keeps adding modules instead of integrating | High | High | Feature freeze on new demo pages; every new capability must attach to an integrated system |
| Users do not trust a small platform with medical data | Medium | High | Local-first default; no transmission without explicit action; publish the data-flow diagram |
| Competitors add evidence grading and close the gap | Medium | Medium | Compete on cross-module binding and reproducibility, not on a single grading feature |
| Regulatory scope creep | Low | High | Keep research/clinical labels explicit; no diagnostic claims; no device claims |
| The first release is too broad | High | High | Constrain to P0 + three P1 systems; defer P2/P3 |

---

## 8. Validation of the strategy itself

The strategy should be considered validated only when:

1. A user can trace a generated conclusion to a source in **one click**.
2. A report can be reproduced from its manifest with an identical result.
3. A dataset quality scorecard changes a user's decision.
4. A model comparison is blocked when the splits differ.
5. A transition packet explicitly lists what is missing.
6. The app still passes its pre-change regression baseline.

These are the same acceptance criteria used in the roadmap, which keeps the strategy and the engineering plan aligned.
