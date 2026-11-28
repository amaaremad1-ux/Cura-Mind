# CURA MIND — Competitor-to-CURA MIND Feature Adoption Matrix

**Prepared for:** CURA MIND additive intelligence programme  
**Research access date:** 2026-11-19  
**Repository baseline:** `feat/t0-foundation` (uncommitted T0 work on `cf80b40`), post-T0 review 2026-11-19  
**Phase:** T0 foundation implemented and verified locally. This document records the post-T0 review. No merge, push, migration, or deployment was performed.

**T0 update (2026-11-19):** F-01–F-04 are implemented and verified locally on `feat/t0-foundation` (uncommitted, on top of `cf80b40`). Verified: backend import succeeds and serves `/api/v1/health`; 16 pytest, 28 Vitest, and 3 Playwright smoke tests pass; lint exits 0; the production build passes; the configured provider key value is absent from the production bundle. `src/lib/dataStore.js` is the persistence seam (local default; server mode exposes health and patient profiles only); `src/lib/registry.js` registers the checksum-backed UCI benchmark and separates unregistered demo models; the unsupported `~25%` readmission claim is removed. No merge, push, database migration, or deployment was performed. T1 remains gated on explicit approval. Details: `CURA_MIND_POST_T0_30_PLATFORM_CHECKPOINT.md`.

**How to read this matrix.** The "Implementation Status" column uses only the seven required categories. "Current CURA MIND Equivalent" names the real module only when one exists; a page that merely displays a result is not counted as an equivalent. "Proposed Adoption" is deliberately **not** a one-to-one copy: capabilities are routed into one of seven integrated systems so the result is cohesive rather than 30 isolated replicas.

**Post-T0 note (2026-11-19).** T0 closed the foundational engineering gaps (backend recovery, tests/CI, persistence adapter, registry/claims hygiene). Rows 19, 27, and 30 are updated below to reflect the T0 registry/scanner foundation; no other row's status changes because T0 did not implement claim-level citations, note provenance, transition packets, or normalization. The evidence and limitations for each row are in `CURA_MIND_POST_T0_30_PLATFORM_CHECKPOINT.md`.

**Integrated systems referenced below:**

- **IS-1 Evidence Ledger** — claim-level citations, evidence grade, conflict flags, source verification.
- **IS-2 Data Quality & Provenance Layer** — normalization map, missingness, lineage, dataset manifests.
- **IS-3 Model & Dataset Registry** — versioned registry with intended use, validation status, and links to artifacts.
- **IS-4 Verification Workbench** — benchmark runner, calibration, subgroup analysis, temporal/external validation, model comparison.
- **IS-5 OMNI Orchestration** — deterministic tool routing, confirmation gates, audit, cross-module workflows.
- **IS-6 Transition Packet** — evidence-linked discharge/transition summary as a demonstrator workflow.
- **IS-7 Research Report Builder** — reproducible reports with methods, data manifest, statistics, and limitations.

**Status vocabulary (required):** Fully implemented and verified · Partially implemented · Deterministic implementation with limitations · Demo or placeholder only · Missing · Not applicable · Cannot be verified.

---

## 1. The 30-row matrix

| # | Platform | Strongest Capabilities | Problems Solved | Current CURA MIND Equivalent | Implementation Status | Missing Capabilities | Proposed Adoption | Priority | Validation Criteria |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Tempus Lens / Tempus One | Multimodal oncology data access; cohort analysis; trial matching; 45M+ research records (company-reported) | Fragmented oncology data; trial identification | Local cohort explorer; trial matcher page | Partially implemented | Oncology curation; multimodal imaging/pathology; population data | IS-3 registry fields for oncology datasets; IS-1 evidence links in trial matching; no data-network replication | P2 | Trial matcher shows source, criterion simplification, and "eligibility ≠ benefit"; registry records dataset provenance |
| 2 | Flatiron Health | Curated oncology RWE; 2,000+ publications; real-world endpoint validation | Regulatory-grade oncology evidence | Longitudinal records; provenance objects | Partially implemented | Oncology curation; endpoint validation; multi-site data | IS-7 report template with endpoint definition and validation status; IS-2 provenance | P2 | Report states endpoint, cohort definition, data source, and validation level; no unsupported RWE claim |
| 3 | Truveta | Daily EHR + claims + notes + imaging + mortality; normalization to SNOMED/RxNorm/LOINC; "Verify" workflow | Fragmented, un-normalized longitudinal data | Local records; `dataStore.js` persistence seam; free-text labels | Partially implemented | Terminology normalization; data-quality scorecard; claims linkage | IS-2 normalization map + completeness/missingness scorecard; IS-1 "verify" view | P1 | Every imported analyte maps to a code or is flagged; completeness report lists missing fields |
| 4 | TriNetX | Federated no-code cohort query; distributed data holders | Multi-site research without pooling | `src/lib/cohortExplorer.js` local counts | Partially implemented | Federated query; multi-site governance; no-code builder | IS-2 local cohort builder with explicit "single-site" label; do not claim federation | P2 | Cohort counts reproducible from local data; UI states single-site limitation |
| 5 | ConcertAI | Oncology RWD; NCCN-aligned variables; trial matching; agentic curation | Oncology decision support and feasibility | Trial matcher; guideline content | Partially implemented | Oncology curation; licensed guideline variables; validated comparisons | IS-1 evidence objects in trial matcher; IS-3 dataset registry; no NCCN content copying | P2 | Matcher cites source and simplification; no proprietary guideline text |
| 6 | Aetion | Reproducible causal analysis; pre-specified protocols; negative controls; regulatory audit | Defensible causal evidence from observational data | Exploratory causal DAG demo (`CausalInferenceEngine.jsx`) | Demo or placeholder only | Pre-specified analysis plan; negative controls; sensitivity analysis; audit | IS-7 analysis-specification template + IS-4 verification; label as exploratory | P1 | A report includes estimand, confounders, negative control, and limitations; demo page labelled |
| 7 | SOPHiA GENETICS | Genomic analysis; SNV/CNV/HRD/MSI; sequencer-agnostic; structured reports | Variant interpretation at scale | VCF parser; variant model; PGx content | Partially implemented | Clinical variant calling; ACMG classification; knowledge-base sync; QC gates | IS-2 QC and provenance for VCF imports; IS-1 evidence links for variant assertions | P2 | Imported VCF records show parser version, QC flags, and "not clinically interpreted" |
| 8 | Owkin | Federated learning; multimodal discovery; foundation models | Privacy-preserving multi-site training | `FederatedResearch.jsx` | Demo or placeholder only | Federated training; secure aggregation; site orchestration | Do not implement; retain as labelled architecture concept; adopt the *governance* checklist into IS-3 | P3 (decline build) | Page continues to state "simulation"; no claim of federated training |
| 9 | Unlearn | Digital twins; trial simulation; EMA qualification (prior material) | Expensive, underpowered trials | `PatientDigitalTwin.jsx` PK/Emax simulation | Demo or placeholder only | Validated digital twins; historical patient data; regulatory qualification | Do not implement; keep as teaching simulation; adopt trial-design checklist into IS-7 | P3 (decline build) | Simulation labelled; no trial-surrogate claim |
| 10 | nference | Federated multimodal RWD; notes/imaging/pathology/ECG/genomics | Deep multimodal research on non-mobile data | Local multimodal record | Partially implemented | Federated ingestion; imaging/pathology pipelines; multi-site governance | IS-2 multimodal inventory with honest modality status; no imaging claim | P2 | Modality matrix shows parser/model availability and gaps |
| 11 | Google Gemini for Healthcare | Cited chart timeline; documentation-gap flags; read-only EHR; payer workflows | Chart synthesis; admin burden | OMNI evidence objects; `registry.js` claims scanner; local assistant | Partially implemented | EHR connector; citation-to-span binding; payer policy engine | IS-1 claim-level citations in OMNI; IS-6 cited timeline in the transition packet | P1 | Every generated statement has a source span or an explicit "no source" |
| 12 | Microsoft Dragon Copilot | Ambient documentation; Dragon ASR; EHR workflow | Documentation burden | `AmbientVoiceSOAP.jsx` scripted demo | Demo or placeholder only | ASR; ambient capture; EHR write-back | Decline ASR build; consume structured text; adopt review-queue pattern | P3 (decline build) | Demo remains labelled "no real microphone" |
| 13 | Oracle Health Clinical AI Agent | Chart summary; notes/orders; coding; nursing docs | EHR-native documentation and coding | SOAP notes UI; PDF export | Partially implemented | EHR integration; order drafting; coding engine | IS-6 structured export; IS-1 citations; no order/coding claim | P2 | Export contains source labels; no coding assertion |
| 14 | Epic AI | EHR AI; Emmie; Cosmos (310M patients, restricted) | Productivity, engagement, population research | Patient dashboard; local assistant | Partially implemented | EHR integration; population database; patient assistant | IS-6 patient-facing summary; IS-7 research reports; no Cosmos claim | P2 | Summary is generated from local data only; Cosmos not referenced as available |
| 15 | Abridge | Ambient notes; linked evidence; coding; 28 languages | Documentation effort and note review | Ambient SOAP demo; notes | Demo or placeholder only | ASR; linked evidence; note provenance | IS-1 note provenance model; IS-6 handoff summary; no ASR | P1 (provenance only) | Note blocks carry source/author/confidence metadata |
| 16 | Ambience Healthcare | Pre-visit summary; ambient; CDI; coding; discharge summaries | Documentation, coding, handoff completeness | Notes; pharmacy; PDF | Partially implemented | CDI; coding; discharge workflow; order assist | IS-6 transition packet with medication and follow-up checklist | P1 | Packet completeness checklist reaches 100% or lists missing items explicitly |
| 17 | Nabla | Ambient docs; dictation; coding; EHR integrations | Documentation and coding review | Ambient SOAP demo | Demo or placeholder only | ASR; coding; integrations | Decline ASR; adopt documentation-quality checklist | P3 (decline build) | Demo labelled; no productivity claim |
| 18 | Suki | Voice assistant; order staging; coding; UpToDate Q&A | Clinician workflow burden | Local assistant; SOAP | Partially implemented | Order staging; coding; licensed content | IS-5 OMNI tool for structured order **suggestions** with confirmation; no licensed content | P2 | Suggestions require explicit confirmation; no copyrighted content |
| 19 | OpenEvidence | Evidence-graded literature Q&A; NEJM/NCCN collaborations (prior, not re-verified 2026-11-19) | Point-of-care evidence retrieval | OMNI Europe PMC + curated links; `registry.js` claims scanner flags forbidden language but does not bind sources | Partially implemented | Evidence grading; conflict detection; claim-level verification | IS-1 Evidence Ledger: grade, conflict flag, source verification; the T0 scanner is a guardrail, not a ledger | P0/P1 | Each evidence item has grade, source, retrieval date, and conflict status |
| 20 | Regard | Full-chart diagnosis prompts; documentation; HCC; traceability | Missed diagnoses and documentation gaps | Transparent risk scores; notes | Partially implemented | Full-chart review; diagnosis prompts; HCC capture | IS-1 review queue with accept/reject/edit and rationale; no autonomous diagnosis | P1 | Every suggestion has rationale and requires clinician action |
| 21 | Aidoc | Radiology triage; aiOS orchestration; multi-vendor widget | Urgent imaging prioritization | None | Missing | Imaging engine; clearances; PACS integration | Decline; document as out of scope | Not applicable | No imaging claim anywhere |
| 22 | Viz.ai | 50+ cleared algorithms; mobile care coordination | Time-sensitive disease coordination | None (Tele-ICU is a UI concept) | Missing | Detection; clearance; network coordination | Decline; keep Tele-ICU clearly labelled as concept | Not applicable | No detection or clearance claim |
| 23 | Qure.ai | qXR/qER; TB and stroke screening; global access | Accessible imaging screening | Infection-risk content only | Missing | Image interpretation; regulatory clearance | Decline; do not conflate questionnaire with imaging | Not applicable | No imaging equivalence claim |
| 24 | PathAI | Digital pathology; biomarker quantification; AISight | Pathology workflow and biomarkers | None | Missing | Whole-slide imaging; clearance | Decline | Not applicable | No pathology claim |
| 25 | Paige | Pathology foundation models; Paige Prostate De Novo; Tempus company | Cancer detection | None | Missing | Pathology AI; clearance | Decline | Not applicable | No pathology claim |
| 26 | Cleerly | CCTA plaque/stenosis/ischemia quantification | Coronary risk characterization | Cardiovascular risk content | Missing | CCTA analysis; clearance | Decline; keep risk content as education only | Not applicable | No CCTA quantification claim |
| 27 | GE HealthCare Edison | Imaging AI orchestration; AI Orchestrator; data traceability (prior; official page 404 in this pass) | Enterprise imaging AI deployment | OMNI app-level orchestration; `registry.js` intended-use/validation/artifact fields | Partially implemented (concept only; registry foundation added in T0) | Device runtime; imaging apps; installed-base integration | Adopt the *governance* pattern (model status, deployment status) into IS-3; no device runtime | P2 (pattern only) | Registry records intended use and deployment status |
| 28 | Siemens AI-Rad Companion | Multi-modality radiology post-processing; structured DICOM | Radiology workload and measurement consistency | None | Missing | Imaging post-processing; clearance | Decline | Not applicable | No imaging claim |
| 29 | Philips Healthcare AI | Horizon Trends; ST Map; event surveillance; AI Manager | Bedside cognitive load and deterioration recognition | Live vitals ticker; signal quality | Partially implemented | Device integration; validated deterioration algorithms | IS-2 trend-deviation and quality display over existing signals; no monitor claim | P2 | Trend view shows data quality and deviation, not a diagnosis |
| 30 | NVIDIA MONAI | MONAI Core/Label/Auto3DSeg/Model Zoo; FLARE | Medical-imaging AI development | None; the T0 registry borrows the *governance* pattern, but no MONAI dependency was introduced | Not applicable | GPU imaging stack | Decline unless imaging is added later; record as future dependency | P3 (future) | No MONAI dependency introduced |

---

## 2. Adoption decision summary

| Decision | Platforms | What CURA MIND takes | What CURA MIND explicitly does not take |
|---|---|---|---|
| **Adopt the pattern** | Truveta, Google, Abridge, Regard, OpenEvidence, GE | Normalization map, verify view, claim-level citations, review queue, evidence grading, model governance | Their data, clearances, content licences, or UI |
| **Adopt with local scope** | TriNetX, Aetion, Philips, Ambience, Oracle, Epic | Local cohort builder, analysis specification, trend deviation, transition checklist, structured export | Federated network, regulatory audit claim, device integration, EHR write-back |
| **Adapt to a demonstrator** | Tempus, Flatiron, ConcertAI, nference, Suki | Registry fields, report templates, structured suggestions with confirmation | Oncology curation, population data, order execution, licensed content |
| **Retain as labelled simulation** | Owkin, Unlearn, Federated Research, Digital Twin | Governance checklist, trial-design checklist | Any claim of federated training or validated digital twins |
| **Decline** | Aidoc, Viz.ai, Qure.ai, PathAI, Paige, Cleerly, Siemens, Dragon ASR, Nabla ASR, MONAI (for now) | Nothing operational | Imaging/pathology diagnosis, ASR, GPU imaging stack |

**Post-T0 decision check.** The T0 registry and claims scanner strengthen the "adopt the pattern" group (OpenEvidence, GE) and the "decline" boundary (MONAI: no dependency introduced). They do not change any platform's core decision. No platform is newly adopted, because T0 added no capability that a platform uniquely provides.

---

## 3. Cross-platform patterns worth combining

| Pattern | Platforms demonstrating it | CURA MIND integration |
|---|---|---|
| Source-linked synthesis | Google, Abridge, OpenEvidence, Regard | IS-1 Evidence Ledger attached to OMNI outputs |
| Normalization and traceability | Truveta, TriNetX, Flatiron | IS-2 Data Quality & Provenance Layer |
| Versioned datasets and models | GE Edison, NVIDIA, Epic Cosmos governance | IS-3 Model & Dataset Registry |
| Reproducible analysis specification | Aetion, Flatiron | IS-7 Research Report Builder |
| Review queue with human action | Regard, Suki, Abridge | OMNI suggestion objects with accept/reject/edit |
| Workflow-level handoff | Ambience, Oracle, Epic | IS-6 Transition Packet |
| Trend + quality, not single thresholds | Philips | Signal trend view with quality grade |

---

## 4. Priority definitions used in this matrix

| Priority | Meaning |
|---|---|
| **P0** | Reliability, security, data integrity, or scientific correctness. Must be fixed before advanced features. |
| **P1** | Core competitive differentiation. Directly supports the selected primary problem. |
| **P2** | Valuable additional capability. Improves depth but is not required for the first release. |
| **P3** | Future capability requiring resources, data, validation, or partnerships that do not currently exist. |
| **Not applicable** | Outside CURA MIND's legitimate scope; documented to prevent scope creep. |

---

## 5. Traceability rule

Every row above is traceable to:

1. **A documented competitor capability** — see `CURA_MIND_TOP_30_COMPETITIVE_INTELLIGENCE.md` section 4 and the source index.
2. **A verified CURA MIND gap** — see `CURA_MIND_EXISTING_CAPABILITIES_AUDIT.md` section 4.
3. **A real problem** — see `CURA_MIND_REAL_PROBLEM_STUDY.md`.
4. **A feasible implementation** — see `CURA_MIND_PROPOSED_IMPLEMENTATION_PLAN.md`.
5. **A measurable acceptance criterion** — see `CURA_MIND_PRIORITIZED_ROADMAP.md`.

No feature is recommended solely because a competitor has it. Each must also pass the gap, problem, feasibility, and acceptance tests.
