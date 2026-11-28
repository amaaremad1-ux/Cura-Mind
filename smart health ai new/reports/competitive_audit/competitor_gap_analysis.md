# Competitor Gap Analysis

**Purpose:** decide what CURA MIND should build, reuse, or explicitly decline after auditing the 30 platforms.
**Date:** 19 November 2026

## Method

1. Read the 30 vendor profiles in `top_30_platforms.md` and the scope matrix in `top_30_feature_matrix.md`.
2. Inventoried the existing CURA MIND repository (pages, libraries, context, research modules).
3. For each capability, asked three questions:
   - Does CURA MIND already implement it in a working form?
   - If not, is it on the product's credible path?
   - If yes, is the gap a build problem, a data/regulatory problem, or a distribution problem?
4. Only gaps that are both relevant and buildable without breaking the existing application were added to the additive backlog.

## 1. Capabilities already present (do not duplicate)

| Capability | Existing implementation | Competitor reference | Status |
|---|---|---|---|
| Longitudinal record and timeline | Medical Records, Blood Lab, Genetic Profile, Patient Timeline, `AppDataContext` | Truveta, TriNetX | Working |
| Multimodal evidence linking | Cross-domain analysis, biomarker map, timeline, OMNI evidence objects | Tempus, nference | Working, now extended |
| Liver fibrosis assessment | `liverFibrosis.js`, Liver Assessment page | None of the 30 directly | Working |
| Readmission risk | `readmissionRisk.js`, Readmission Forecast page | Epic/Cosmos predictive models (different scope) | Working |
| Multi-disease risk | `unifiedRiskEngine.js`, Risk Assessments | Regard (diagnosis), not equivalent | Working |
| Infection/exposure guidance | `exposureProphylaxis.js`, Infection Risk page | Qure (imaging TB) — different layer | Working |
| Genomics and family genome | Genetic Profile, Genetic Explorer, Family Genome, ZKP Genomics | SOPHiA, Owkin, 23andMe-type consumer tools | Working prototype, not clinical-grade |
| Explainability | XAI page, causal inference, OOD guard | Regard traceability, OpenEvidence EvidenceGrade | Working prototype |
| Data quality | Clinical Data Explorer, completeness selectors, research methodology | Flatiron/Truveta curation (far deeper) | Working basic |
| Validation and benchmarking | Validation Study, Validation Reports, `benchmark.js`, model registry | Aetion (regulatory grade) | Working basic |
| Dataset versioning and provenance | `provenance.js`, `researchOps.js`, `datasetVersions` in context | Aetion/Flatiron data lineage | Working |
| Research workspace | Research Hub, Dataset Builder, Research Lab, Reports, Cases | TriNetX/Truveta (population scale) | Working local |
| Trial matching | Clinical Trial Matcher | ConcertAI CancerLinQ | Working prototype |
| Ambient note UI | Ambient Voice SOAP, Clinical Notes SOAP | Abridge, Ambience, Nabla, Suki, Dragon | UI/workflow prototype, not a validated scribe |
| AI assistant | `AIAssistant` grounded chat over app state | Suki Q&A, Regard Max | Working, narrow |
| OMNI orchestrator | `src/lib/omni/*`, `/omni-ai` | No direct public equivalent found | New, working |

## 2. Genuine gaps and decisions

### Gap A — A single orchestrator over existing functions

- **Market observation:** vendors ship agents inside their own silo (Epic Agent Factory, Oracle Clinical AI Agent, Regard Max, Suki). None of the audited public materials shows an orchestrator that calls a broad set of independent clinical/research functions with deterministic routing, authorization checks, evidence objects and an audit trail.
- **CURA status before this upgrade:** `AIAssistant` answered questions from a snapshot; Celine OS `OmniPage` was a diagnostic classifier. Neither executed the application's functions.
- **Decision:** build a new isolated OMNI console with a static tool registry. **Done** — 21 tools, 11 agent roles, confirmation gate, audit log, evidence panel.
- **Why not reuse `AIAssistant`:** changing its routing would alter an existing working workflow. The additive route preserves it.
- **Remaining gap:** tool execution is client-side over `AppDataContext`; the FastAPI backend is preserved but not yet wired to OMNI. This is stated in the final report, not hidden.

### Gap B — Reproducible external benchmark with real metrics

- **Market observation:** Aetion, Flatiron and TriNetX publish methods and validation; consumer/patient-side apps rarely publish a reproducible held-out benchmark.
- **CURA status:** internal validation pages existed, but no external, artifact-backed experiment with a fixed dataset hash, patient-disjoint split and calibration.
- **Decision:** build an isolated `research/uci_readmission` pipeline. **Done** — see `scientific_proof.md` for actual metrics. The UI page refuses to render numbers unless the artifact says `complete`.
- **Remaining gap:** one dataset, one time period, no external validation, no fairness audit. Explicitly listed as a limitation.

### Gap C — Evidence provenance as a first-class object

- **Market observation:** OpenEvidence grades evidence; Abridge links note text to transcript; Regard claims traceability. Provenance is becoming table stakes.
- **CURA status:** `provenance.js` and dataset versions existed, but OMNI needed a uniform evidence envelope across tools.
- **Decision:** add `omniEvidence.js` and a shared result schema (facts, evidence, citations, limitations, explain, data). **Done.**
- **Remaining gap:** curated source list is small and manually maintained; live retrieval depends on Europe PMC availability.

### Gap D — Model and dataset version registry across the research workflow

- **Market observation:** Aetion and Flatiron sell auditability; enterprise buyers expect lineage.
- **CURA status:** dataset versions and run records exist in `researchOps.js`; the UCI model has a model card and SHA-256, but there is no single screen that lists every model version with its dataset hash.
- **Decision:** do **not** build a second registry. Extend the existing model registry/validation pages only if a backward-compatible slot exists. For this upgrade, the UCI artifact carries its own provenance and model card, and OMNI exposes it.
- **Status:** partially closed; a unified registry view remains future work.

### Gap E — Population-scale RWD and EHR integration

- **Market observation:** Truveta (140M+), Epic Cosmos (~320M), TriNetX, Flatiron and ConcertAI own data networks and EHR integrations.
- **CURA status:** local files and application state; FastAPI/auth/DB code exists but is not the source of current UI behaviour.
- **Decision:** **do not compete.** CURA MIND cannot buy or build a health-system data network. It can import a patient's records and make them useful. FHIR import is the natural next integration, not a population network.
- **Status:** accepted strategic gap.

### Gap F — Regulated imaging, pathology and ECG diagnostics

- **Market observation:** Aidoc, Viz.ai, Qure.ai, PathAI, Paige, Cleerly, Siemens and GE have FDA-cleared products built on large imaging datasets and prospective validation.
- **CURA status:** none. No imaging model, no scanner integration, no regulatory pathway.
- **Decision:** **do not claim or fake.** The competitive position explicitly excludes imaging diagnosis. If imaging is added later, it should be a viewer/evidence link, not a diagnostic claim.
- **Status:** out of scope.

### Gap G — Ambient documentation at enterprise quality

- **Market observation:** Abridge, Ambience, Nabla, Suki, Dragon and Oracle have multi-specialty, EHR-embedded scribes with health-system deployments.
- **CURA status:** an Ambient Voice SOAP page and SOAP note editor exist. They are workflow prototypes.
- **Decision:** keep the prototype, do not market it as a scribe. OMNI can read structured notes but should not claim transcription accuracy.
- **Status:** parity not attempted.

### Gap H — Coding, CDI and revenue-cycle optimisation

- **Market observation:** Ambience, Oracle, Regard, Nabla and Suki connect documentation to coding.
- **CURA status:** none.
- **Decision:** out of scope. Adding coding would change the product's risk profile and invite regulatory scrutiny unrelated to the research mission.
- **Status:** declined.

### Gap I — Automated tests and regression harness

- **Market observation:** not a competitor feature, but an internal maturity gap. The repository has no test script and no automated suite.
- **CURA status:** baseline build succeeded; no tests existed before this upgrade.
- **Decision:** add lightweight, non-invasive verification: build check, route smoke test, OMNI tool smoke test, pipeline artifact schema check. Do not restructure the project into a test framework mid-upgrade.
- **Status:** build and artifact checks performed; a persistent test suite remains a limitation.

## 3. Duplication risks found during the audit

| Risk | Existing asset | Additive boundary taken |
|---|---|---|
| A second AI assistant | `AIAssistant`, grounded chat | New `/omni-ai` route; `AIAssistant` untouched. OMNI is tool execution, not a replacement chat. |
| A second diagnostic classifier | Celine OS `OmniPage` | Different route and purpose; no changes to Celine OS. |
| A second model registry | Model Registry page | No new registry page; UCI artifact reuses the existing evidence page pattern. |
| A second dataset builder | Dataset Builder & Evidence | Research pipeline writes a static artifact; it does not alter the builder. |
| A second evidence store | `researchOps.evidenceNodesFromState` | OMNI composes evidence objects from existing selectors; no new database. |
| A second auth/permission system | FastAPI auth + app context | OMNI checks the existing app context and redacts identifiers; no new auth service. |

## 4. Additive backlog (what was actually built)

| Priority | Item | Integration point | Verification |
|---|---|---|---|
| P0 | OMNI tool registry and router | `src/lib/omni/`, `/omni-ai` route | Build + tool smoke test |
| P0 | Evidence envelope and citations | `omniEvidence.js`, OMNI UI | Rendered evidence panel |
| P0 | Privacy redaction and execution guard | `omniPrivacy.js` | Unit-style checks in dev script |
| P0 | Confirmation-gated write action | `dataset.freeze` tool | Requires explicit confirmation |
| P0 | UCI readmission experiment | `research/uci_readmission/` | Artifact schema + real metrics |
| P0 | Artifact-backed evidence page | `/uci-readmission-evidence` | Refuses pending artifact |
| P1 | Navigation entries | `navigation.js` | Existing routes unchanged |
| P1 | Audit trail integration | `audit.js` | Event written per OMNI action |
| P2 | Unified model/dataset registry view | Model Registry page | Not built; documented |
| P3 | FHIR import for OMNI | backend | Not built; documented |

## 5. What would make the position defensible

1. **A provenance schema that competitors do not expose at the individual level.** Population platforms have lineage; patient apps usually do not. CURA MIND can own "show me why this number exists, which record it came from, which model version produced it, and what it cannot tell me".
2. **A reproducible benchmark culture.** Publishing real, held-out metrics — including mediocre ones — is more credible than claiming superior accuracy. The UCI result (AUROC 0.663) is deliberately reported as modest.
3. **Local-first execution.** No upload requirement is a real differentiator for privacy-sensitive researchers and patients, provided the app is honest about the limits of local data.
4. **Depth in a narrow clinical-research workflow.** Liver, metabolic, infection and readmission reasoning linked to a timeline is more useful to a research team than another generic chatbot.

## 6. Honest conclusion

CURA MIND is **not** competitive with the 30 platforms on data scale, regulatory clearance, imaging, pathology, coding or enterprise EHR distribution. It is competitive on **individual-level multimodal linkage, transparent reasoning, local deployment and reproducible research plumbing** — a narrow but real wedge. The upgrade adds the missing orchestrator and the missing external benchmark. It does not close gaps that require capital, clinical trials or data partnerships, and the report says so.
