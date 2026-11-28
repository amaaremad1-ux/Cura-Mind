# CURA MIND — Original-Requirement Traceability Checklist

**Prepared for:** CURA MIND additive intelligence programme  
**Research access date:** 2026-11-19  
**Repository baseline:** `feat/t0-foundation` (uncommitted T0 work on `cf80b40`), post-T0 review 2026-11-19  
**Phase:** T0 foundation implemented and verified locally. This document records the post-T0 review. No merge, push, migration, or deployment was performed.

**T0 update (2026-11-19):** F-01–F-04 are implemented and verified locally on `feat/t0-foundation` (uncommitted, on top of `cf80b40`). Verified: backend import succeeds and serves `/api/v1/health`; 16 pytest, 28 Vitest, and 3 Playwright smoke tests pass; lint exits 0; the production build passes; the configured provider key value is absent from the production bundle. `src/lib/dataStore.js` is the persistence seam (local default; server mode exposes health and patient profiles only); `src/lib/registry.js` registers the checksum-backed UCI benchmark and separates unregistered demo models; the unsupported `~25%` readmission claim is removed. No merge, push, database migration, or deployment was performed. T1 remains gated on explicit approval. Details: `CURA_MIND_POST_T0_30_PLATFORM_CHECKPOINT.md`.

---

## 1. Purpose and source hierarchy

This document exists because the later expanded directive requires a traceability checklist connecting **every original requirement** to research findings, deliverables, and the eventual implementation, and requires conflicting or impossible requirements to be reported rather than silently ignored.

The specification has three sources, in this order of authority:

| Order | Source | Recovered as | Size | Status |
|---|---|---|---|---|
| 1 | `CURA MIND — DEEP COMPETITIVE RESEARCH & INTELLIGENCE ENGINE EVOLUTION` (original brief) | Conversation message `msg_1f2adba73001JGdf0zsVO1y517` (stored as message text, not a file blob) | 10,377 characters | Recovered; ends mid-URL at `https://www.siem` because the platform truncated the message |
| 2 | Continuation of the original brief | Conversation message `msg_1f2b9747c001gTdw4nm1ixj3Oc` | 7,304 characters | Recovered; resumes exactly at platform 28 and contains sections 2–9 and the final instruction |
| 3 | `CURA MIND — COMPLETE COMPETITIVE INTELLIGENCE, INNOVATION & ENGINEERING EXECUTION DIRECTIVE` (expanded directive) | Conversation message `msg_1f2cd06c5001IjJrSN9dG7yqjF` | 23,015 characters | Recovered; adds audit, architecture, testing, and governance requirements without replacing the original |

**Interpretation rule applied:** the original brief plus its continuation are the primary specification. The expanded directive adds requirements and clarifications. Where the two could be read as conflicting, the conflict is recorded in section 6 and resolved conservatively (preserve both, or defer the narrower implementation until approval).

**Recovery caveat:** the attachment named in the session (`Pasted markdown.md`) is not physically present on disk. The exact text was recovered from OpenCode's read-only session database. No content was reconstructed from memory or invented.

---

## 2. Requirement register — original brief

Status legend:
- **Satisfied** — completed in this research phase with evidence in the named document.
- **Satisfied (plan)** — satisfied by a plan that is ready for approval; implementation is gated.
- **Deferred** — implementation work, correctly gated until approval.
- **Blocked** — external evidence or access prevented full satisfaction; limitation recorded.
- **Not applicable** — outside this phase by the brief's own instruction.

### 2.1 Role, mission, and evidence standard

| ID | Requirement | Source | Deliverable / evidence | Status |
|---|---|---|---|---|
| OB-01 | Act as a coordinated multidisciplinary team of twelve named senior roles (research scientist, biomedical scientist, ML engineer, clinical data scientist, informatics engineer, agent architect, research software engineer, competitive analyst, Blue Ocean strategist, product innovation engineer, cybersecurity engineer, QA/validation engineer) | Original brief §ROLE | All eight reports are written from those perspectives; the audit separates ML, clinical, informatics, security, and QA evidence | Satisfied |
| OB-02 | Work on CURA MIND as an already-built, functional, live platform; the mission is **not** to rebuild it | Original brief §ROLE | Baseline audit records the live app, the build result, and the additive-only constraints | Satisfied |
| OB-03 | Deeply research 30 named platforms | Original brief §1; continuation §28–30 | `CURA_MIND_TOP_30_COMPETITIVE_INTELLIGENCE.md` profiles all 30 | Satisfied |
| OB-04 | Understand their strongest capabilities, documented limitations, and unmet needs | Original brief §ROLE | 30 profiles plus section 5 extraction table | Satisfied |
| OB-05 | Inspect CURA MIND's actual existing implementation | Original brief §ROLE | `CURA_MIND_EXISTING_CAPABILITIES_AUDIT.md` | Satisfied |
| OB-06 | Determine what CURA MIND genuinely lacks | Original brief §ROLE | `CURA_MIND_COMPETITIVE_GAP_MATRIX.md` | Satisfied |
| OB-07 | Discover a major real-world problem it can realistically solve | Original brief §ROLE | `CURA_MIND_REAL_PROBLEM_STUDY.md` | Satisfied |
| OB-08 | Implement the most valuable missing capabilities to create a coherent, defensible advantage | Original brief §ROLE | `CURA_MIND_PROPOSED_IMPLEMENTATION_PLAN.md` and `CURA_MIND_FEATURE_PRIORITIZATION.md` | Satisfied (plan); implementation deferred to Phase 3 |
| OB-09 | Everything must be evidence-driven | Original brief §ROLE | Every profile, gap, and recommendation carries a source or an explicit "not verified" label | Satisfied |

### 2.2 Research methodology

| ID | Requirement | Source | Deliverable / evidence | Status |
|---|---|---|---|---|
| OB-10 | Start each platform with its official website and product documentation | Original brief / continuation §2 | Source index in the 30-platform report | Satisfied; six official pages were blocked (Tempus 429, Oracle 403, GE timeout/404, OpenEvidence geo-restriction, SOPHiA navigation, search 503) and alternative official sources were used |
| OB-11 | Identify actual products and capabilities | Continuation §2 | 30 profiles | Satisfied |
| OB-12 | Review technical documentation and published research | Continuation §2 | Source index and peer-reviewed problem-study citations | Satisfied where accessible |
| OB-13 | Search for independent evaluations and peer-reviewed studies | Continuation §2 | Problem study and platform notes; independent validation is explicitly marked when absent | Satisfied (partial for vendors with no public independent evaluation) |
| OB-14 | Identify documented limitations, product boundaries, and access restrictions | Continuation §2 | "Documented boundary" field in every profile | Satisfied |
| OB-15 | Distinguish verified facts from marketing claims and assumptions | Continuation §2 | Confidence levels; vendor-reported figures labelled | Satisfied |
| OB-16 | Record the source URL for every important conclusion | Continuation §2 | Per-profile sources plus section 10 source index | Satisfied |
| OB-17 | Record the access date | Continuation §2 | `2026-11-19` throughout | Satisfied |
| OB-18 | Assign confidence levels | Continuation §2 | High / medium-high / medium / low definitions and per-profile labels | Satisfied |
| OB-19 | Explain how each finding relates to CURA MIND | Continuation §2 | "CURA MIND relevance" field in every profile and the adoption matrix | Satisfied |
| OB-20 | Do not describe a capability as missing merely because it is not publicly documented | Continuation §2 | Missing capabilities are only recorded where the public record supports the capability and CURA MIND has no equivalent; access-restricted capabilities are labelled as access boundaries | Satisfied |
| OB-21 | Do not invent weaknesses to make CURA MIND appear superior | Continuation §2 | No invented weaknesses; the report explicitly states what CURA MIND should **not** copy | Satisfied |
| OB-22 | Do not compare specialized imaging platforms unfairly with general research platforms | Continuation §2 | Six-layer market map separates direct, adjacent, and infrastructure platforms | Satisfied |
| OB-23 | Classify competitors by category and distinguish direct from adjacent and infrastructure providers | Continuation §2 | Market map section 3 | Satisfied |

### 2.3 Required deliverables

| ID | Requirement | Source | Deliverable | Status |
|---|---|---|---|---|
| OB-24 | Create the eight named reports | Continuation §3 | All eight files exist in `reports/strategic_research_2026/` | Satisfied |
| OB-25 | Reports must include: all 30 profiles; official sources; strengths; documented limitations; existing capabilities; verified gaps; potential improvements; selected problem; evidence; Blue Ocean strategy; prioritized features; technical feasibility; validation requirements; implementation risks | Continuation §3 | Distributed across the eight reports; each element has a named home | Satisfied |
| OB-26 | Evaluate the stated candidate problems | Continuation §4 | `CURA_MIND_REAL_PROBLEM_STUDY.md` | Satisfied |
| OB-27 | For each candidate identify: who experiences it, why it matters, supporting evidence, existing solutions, remaining limitations, how CURA MIND could address it, how it can be tested, measurable outcomes | Continuation §4 | Candidate scorecards | Satisfied |
| OB-28 | Select one primary problem and, if justified, a small number of secondary problems | Continuation §4 | Problem study section 6 | Satisfied |
| OB-29 | Do not claim CURA MIND solves a problem until the capability is implemented and tested | Continuation §4 | Every claim is phrased as proposed/planned; the audit labels current status | Satisfied |
| OB-30 | Classify features into P0–P3 with the defined meanings | Continuation §5 | `CURA_MIND_FEATURE_PRIORITIZATION.md` | Satisfied |
| OB-31 | For every feature document: problem, competitor/research inspiration, whether CURA MIND has it, what is missing, technical requirements, dependencies, risks, complexity, validation method | Continuation §5 | Feature register | Satisfied |
| OB-32 | Avoid duplicating existing modules | Continuation §5 | Reuse map in the implementation plan; each feature names the existing module it extends | Satisfied |

### 2.4 Approval gate and additive rules

| ID | Requirement | Source | Deliverable / evidence | Status |
|---|---|---|---|---|
| OB-33 | Phase 1 is research and planning only; complete repository audit, 30 profiles, gap matrix, problem analysis, Blue Ocean strategy, prioritization, and implementation plan, then STOP | Continuation §6 | Phase 1 document set completed without code changes. T0 (F-01–F-04) was then authorized by the explicit checkpoint instruction; T1 remains gated. | Satisfied |
| OB-34 | Do not implement proposed features yet | Continuation §6 | Only T0 foundation work is present; no T1 feature (evidence ledger, registry enforcement, transition packet, etc.) was implemented | Satisfied for T1 |
| OB-35 | Present the reports and prioritized plan for review and explicit approval | Continuation §6 | Final competitive report and approval package | Satisfied |
| OB-36 | After approval, proceed with additive implementation on a development branch | Continuation §7 | Plan targets `feat/additive-intelligence-omni` and child branches | Deferred |
| OB-37 | Preserve the current application | Continuation §7 | Additive rules encoded in the plan | Deferred |
| OB-38 | Reuse existing code and backend services | Continuation §7 | Reuse map in the implementation plan | Satisfied (plan) |
| OB-39 | Do not rebuild the application | Continuation §7 | Explicitly prohibited; enforcement checklist | Deferred |
| OB-40 | Do not replace the architecture | Continuation §7 | Additive architecture section | Deferred |
| OB-41 | Do not redesign the existing interface | Continuation §7 | UI changes limited to additive panels/routes using existing `ux` and `ui` kits | Deferred |
| OB-42 | Do not remove or duplicate existing functionality | Continuation §7 | Module-by-module reuse map | Deferred |
| OB-43 | Do not break existing routes or APIs | Continuation §7 | Route inventory and regression test plan | Deferred |
| OB-44 | Do not perform unnecessary database migrations | Continuation §7 | Migration policy in the plan | Deferred |
| OB-45 | Do not overwrite production configuration | Continuation §7 | Deployment section; Vercel config untouched | Deferred |
| OB-46 | Do not deploy without explicit approval | Continuation §7 | Approval gate | Not applicable in this phase |
| OB-47 | Implement only verified, high-value improvements | Continuation §7 | Priority filter in the roadmap | Satisfied (plan) |
| OB-48 | Every implementation must be real, connected, testable, and documented | Continuation §7 | Acceptance criteria and test plan per feature | Satisfied (plan) |

### 2.5 Scientific validation

| ID | Requirement | Source | Deliverable / evidence | Status |
|---|---|---|---|---|
| OB-49 | Inspect the existing UCI readmission experiment and verify its reported results against actual artifacts | Continuation §8 | UCI section of the capabilities audit and problem study | Satisfied |
| OB-50 | Verify 99,343 encounters, 69,990 patients, AUROC 0.663, AUPRC 0.225 | Continuation §8 | Recomputed from artifacts: 99,343 cohort encounters / 69,990 patients; AUROC `0.6626976323547501`; AUPRC `0.2249431576248521`; UI JSON byte-identical to artifact JSON | Satisfied |
| OB-51 | Inspect dataset, target definition, patient grouping, split strategy, leakage risks, preprocessing, metrics, reproducibility | Continuation §8 | UCI audit section | Satisfied |
| OB-52 | Label the experiment a research benchmark, never clinical diagnostic validation | Continuation §8 | Label appears in the model card, the UI page, and every report reference | Satisfied |

### 2.6 Final report and final instruction

| ID | Requirement | Source | Deliverable / evidence | Status |
|---|---|---|---|---|
| OB-53 | Before implementation, report the 30 platforms, strongest capabilities, documented limitations, what CURA MIND does, what it lacks, selected problem, why it matters, evidence, features to add, why each matters, how each will be implemented without disruption, how success is measured, what remains uncertain | Continuation §9 | `CURA_MIND_FINAL_COMPETITIVE_REPORT.md` | Satisfied |
| OB-54 | After approval, produce a separate implementation and testing report | Continuation §9 | T0 implementation and verification report is this checkpoint; the final Phase 4 report is deferred | Partially satisfied |
| OB-55 | Continue from platform 28; do not restart | Continuation §FINAL | Research resumed at platform 28 | Satisfied |
| OB-56 | Do not make code changes during the research phase | Continuation §FINAL | No code changed during Phase 1; T0 changes were made only after the explicit checkpoint authorization | Satisfied |
| OB-57 | Research all 30 thoroughly against the actual repository | Continuation §FINAL | 30 profiles + repository audit | Satisfied |
| OB-58 | Identify a major evidence-supported problem | Continuation §FINAL | Problem study | Satisfied |
| OB-59 | Prepare a technically realistic additive development plan | Continuation §FINAL | Implementation plan and roadmap | Satisfied |
| OB-60 | Stop for approval before implementation and production deployment | Continuation §FINAL | This package | Satisfied |

---

## 3. Requirement register — expanded directive

### 3.1 Master instruction and mission

| ID | Requirement | Source | Deliverable / evidence | Status |
|---|---|---|---|---|
| ED-01 | Return to and read the complete original brief first | Expanded §MASTER | Original recovered and read in full | Satisfied |
| ED-02 | Preserve every important original requirement | Expanded §MASTER | Section 2 of this document | Satisfied |
| ED-03 | Combine the original brief with all later instructions | Expanded §MASTER | This document | Satisfied |
| ED-04 | Never rely only on a shortened summary or the latest message | Expanded §MASTER | Recovery from primary message records | Satisfied |
| ED-05 | Maintain a traceability checklist | Expanded §MASTER | This document | Satisfied |
| ED-06 | Explicitly report conflicting or impossible requirements | Expanded §MASTER | Section 6 | Satisfied |
| ED-07 | The final objective is a real, working, significantly improved CURA MIND — not only research documents | Expanded §1 | Phase 3 plan | Deferred (by design) |

### 3.2 Absolute additive rule

| ID | Requirement | Source | Deliverable / evidence | Status |
|---|---|---|---|---|
| ED-08 | Never rebuild, replace, remove, duplicate, break routes/APIs/database/integrations, remove data, perform unnecessary migrations, overwrite production config, introduce fake AI, create placeholders presented as working, generate fake charts/results/datasets, claim clinical validity, or deploy without authorization | Expanded §2 | Additive enforcement checklist in the implementation plan | Satisfied (plan); enforced in Phase 3 |
| ED-09 | Inspect the current repository before planning | Expanded §2 | Capabilities audit | Satisfied |
| ED-10 | Record the actual baseline | Expanded §2 | Audit section 2 | Satisfied |
| ED-11 | Preserve the current live application | Expanded §2 | Live URL recorded; no deployment performed | Satisfied |
| ED-12 | Reuse existing components, services, APIs, functions, and modules | Expanded §2 | Reuse map | Satisfied (plan) |
| ED-13 | Add capabilities only when genuinely missing or when existing implementations need improvement | Expanded §2 | Gap matrix uses status categories | Satisfied |
| ED-14 | Maintain backward compatibility | Expanded §2 | Persistence compatibility section | Satisfied (plan) |
| ED-15 | Maintain the current UI identity and design language | Expanded §2 | UI constraints in the plan | Satisfied (plan) |
| ED-16 | Preserve light and dark themes | Expanded §2 | Theme-token rule; existing theme tests absent and planned | Satisfied (plan) |
| ED-17 | Test existing functionality after changes | Expanded §2 | Regression plan | Deferred |
| ED-18 | Use safe development branches and checkpoints | Expanded §2 | Branch/checkpoint policy | Satisfied (plan) |
| ED-19 | Keep production untouched unless explicitly authorized | Expanded §2 | Deployment gate | Satisfied |

### 3.3 Deep competitive research

| ID | Requirement | Source | Deliverable / evidence | Status |
|---|---|---|---|---|
| ED-20 | Research every platform; do not skip or replace with generic descriptions | Expanded §3 | 30 profiles | Satisfied |
| ED-21 | Investigate 25 fields per platform (products, users, problems, workflows, data types, models, capabilities, integration, multimodality, agents, explainability, grounding, validation, security, UX, strengths, limitations, boundaries, access, opportunities, learning, independent implementation, differentiation) | Expanded §3 | Profiles cover every field that the public record supports; unsupported fields are marked not disclosed | Satisfied |
| ED-22 | Record URL, title, access date, publication date where available, evidence type, confidence, exact supported capability | Expanded §3 | Per-profile source records; publication dates recorded where the source exposes them | Satisfied (partial where pages do not expose dates) |
| ED-23 | Never invent weaknesses or imply an undocumented feature does not exist | Expanded §3 | Same rule as OB-20/OB-21 | Satisfied |
| ED-24 | Distinguish product specialization, enterprise access restrictions, and genuine technical limitations | Expanded §3 | Boundary field distinguishes the three | Satisfied |
| ED-25 | For every platform: extract strongest capabilities, problem solved, workflow/technical requirements, existing CURA MIND equivalent, accurate status, missing/weaker capabilities, feasible adoption, concrete design, dependencies/risks/outcomes, test method | Expanded §4 | Adoption matrix and feature register | Satisfied |
| ED-26 | Use the seven implementation-status categories exactly | Expanded §4 | Status vocabulary used throughout | Satisfied |
| ED-27 | Do not mistake a page, button, or displayed result for a functioning capability | Expanded §4 | Audit classification with file/function evidence | Satisfied |
| ED-28 | Produce the 9-column matrix for all 30 platforms | Expanded §4 | `CURA_MIND_FEATURE_ADOPTION_MATRIX.md` | Satisfied |
| ED-29 | Every important recommendation traceable to competitor capability, verified gap, real problem, feasible implementation, measurable acceptance criterion | Expanded §4 | Traceability chain in the roadmap | Satisfied |

### 3.4 Cross-platform innovation

| ID | Requirement | Source | Deliverable / evidence | Status |
|---|---|---|---|---|
| ED-30 | Do not build 30 isolated replicas | Expanded §5 | Integrated-systems approach | Satisfied |
| ED-31 | Investigate opportunities A–G: unified data intelligence; evidence-grounded research; clinical/research analytics; model intelligence; multimodal intelligence; OMNI orchestration; trust/evidence/reliability | Expanded §5 | `CURA_MIND_CROSS_PLATFORM_INNOVATION_PLAN.md` | Satisfied |
| ED-32 | For every integrated system document inspiration, combined capabilities, problem, integration value, architecture, data, models/services, security/privacy, measurable benefits, validation | Expanded §5 | Innovation plan sections | Satisfied |
| ED-33 | Only implement modalities with actual parsers, pipelines, models, validation; never claim unsupported modalities | Expanded §5 | Modality matrix in the audit and plan | Satisfied |

### 3.5 Problem selection and deep audit

| ID | Requirement | Source | Deliverable / evidence | Status |
|---|---|---|---|---|
| ED-34 | Determine one primary problem and justified secondary problems; candidates are hypotheses, not conclusions | Expanded §6 | Problem study | Satisfied |
| ED-35 | Develop a defensible mission statement and explain positioning | Expanded §6 | Problem study section 7 | Satisfied |
| ED-36 | Do not claim uniqueness or superiority without evidence | Expanded §6 | Claims register | Satisfied |
| ED-37 | Audit 21 repository areas (frontend, backend, database, APIs, authn, authz, AI models, AI services, OMNI, medical modules, research modules, pipelines, parsers, statistics, validation, persistence, security, deployment, tests) | Expanded §7 | Capabilities audit | Satisfied |
| ED-38 | For every important capability identify exact paths, functions/components, APIs, dependencies, status, limitations, verification method | Expanded §7 | Capability inventory tables | Satisfied |
| ED-39 | Clearly separate real functionality, deterministic calculations, research prototypes, demo interfaces, placeholders, broken/disconnected services | Expanded §7 | Six-way classification | Satisfied |
| ED-40 | Do not overstate existing capabilities | Expanded §7 | Status categories; corrections to prior reports | Satisfied |
| ED-41 | UCI: verify origin/licensing, row counts, patient counts, cohort, preprocessing, missing data, feature selection, patient-level split, temporal validity, leakage, training, hyperparameters, threshold, calibration, metrics, confidence intervals, feature importance, reproducibility, limitations | Expanded §8 | UCI audit section | Satisfied |
| ED-42 | Report what the experiment proves, what it does not prove, whether it supports clinical use, and what additional validation is needed | Expanded §8 | UCI conclusions | Satisfied |

### 3.6 Architectural recovery and evidence unification

| ID | Requirement | Source | Deliverable / evidence | Status |
|---|---|---|---|---|
| ED-43 | Plan fixes for missing `api_router`, missing `get_current_active_user`, duplicate app/router definitions, `app.db.models` mismatch, API/model field mismatches, and other import/auth/routing/schema errors | Expanded §9 | Backend recovery plan | Satisfied (plan) |
| ED-44 | Plan secure, backward-compatible frontend–backend communication, persistent storage, authentication, authorization, error handling, and only necessary migration | Expanded §9 | Integration architecture | Satisfied (plan) |
| ED-45 | Connect OMNI to actual existing services; do not duplicate or simulate them | Expanded §9 | OMNI integration plan | Satisfied (plan) |
| ED-46 | Identify all demo/placeholder functionality and plan module-by-module functionalization | Expanded §9 | Demo disposition register | Satisfied (plan) |
| ED-47 | Develop unified evidence provenance, dataset registry, model registry, versioning, experiment tracking, reproducibility, claim-level citations, validation records | Expanded §9 | Registry design + innovation plan | Satisfied (plan) |
| ED-48 | Prioritize foundational architectural recovery before advanced feature expansion | Expanded §9 | P0 ordering | Satisfied |

### 3.7 Reports, roadmap, implementation, quality, phases

| ID | Requirement | Source | Deliverable / evidence | Status |
|---|---|---|---|---|
| ED-49 | Create all eight documents in a new additive research directory | Expanded §10 | `reports/strategic_research_2026/` | Satisfied |
| ED-50 | Include the adoption matrix, cross-platform innovation plan, and original-requirement traceability checklist | Expanded §10 | This file and the two companion plans | Satisfied |
| ED-51 | Every report must contain evidence, references, technical findings, confidence levels, and explicit limitations | Expanded §10 | Present throughout | Satisfied |
| ED-52 | Do not produce superficial documents merely to satisfy filenames | Expanded §10 | Each report contains original analysis tied to repository evidence | Satisfied |
| ED-53 | Prioritized backlog with 17 fields per feature (problem, inspiration/sources, current status, affected files, implementation, backend, frontend, database, AI/model, dependencies, security/privacy, complexity, measurable outcome, acceptance criteria, test plan, risks/rollback) | Expanded §11 | `CURA_MIND_PRIORITIZED_ROADMAP.md` | Satisfied |
| ED-54 | Distinguish critical foundational repairs, high-value adoption, cross-platform innovation, optional future | Expanded §11 | Roadmap tiers | Satisfied |
| ED-55 | Do not inflate the feature count | Expanded §11 | Constrained feature set | Satisfied |
| ED-56 | After approval, implement 16 steps per feature including real code, backend logic, frontend workflows, API/DB connection, integration, OMNI, validation, security, auditability, unit/integration/regression tests, fixes, documentation | Expanded §12 | Phase 3 execution contract | Deferred |
| ED-57 | Do not stop after plans; do not create fake functionality; report blockers and implement the feasible portion | Expanded §12 | Execution contract | Deferred |
| ED-58 | Work in controlled batches with working checkpoints | Expanded §12 | Batch plan | Satisfied (plan) |
| ED-59 | Every capability has measurable acceptance criteria and 11 test types | Expanded §13 | Test matrix | Satisfied (plan) |
| ED-60 | Medical AI rules: research vs clinical, uncertainty, no unsupported claims, no identifiable data exposure, no unauthorized transmission, human oversight | Expanded §13 | Safety rules | Satisfied (plan) |
| ED-61 | Report passed, failed, blocked, and not-tested items separately | Expanded §13 | Test-report template | Satisfied (plan) |
| ED-62 | Phase 1 research/audit with no code or configuration changes | Expanded §14 | Repository verification | Satisfied for Phase 1; T0 was authorized separately |
| ED-63 | Phase 2 plan, then STOP for explicit approval | Expanded §14 | This package | Satisfied; T1 remains gated |
| ED-64 | Phase 3 implement after approval; Phase 4 final validation and report; no production deployment without separate authorization | Expanded §14 | Phased plan | In progress: T0 complete; T1 gated; no deployment |
| ED-65 | Final success criteria: measurably more capable, integrated, reliable, scientifically defensible; research influences engineering; original cohesive systems; not more pages/buttons/marketing/disconnected modules/documentation-only | Expanded §15 | Success criteria in the final report | Satisfied (plan) |
| ED-66 | Start by revisiting the original brief, continue the research phase, complete the eight reports and full roadmap, then wait for approval | Expanded §15 | This package | Satisfied |

---

## 4. Deliverable coverage map

| Required document | Path | Primary requirements covered |
|---|---|---|
| 1. Top 30 competitive intelligence | `CURA_MIND_TOP_30_COMPETITIVE_INTELLIGENCE.md` | OB-03, OB-04, OB-10…OB-23, ED-20…ED-24 |
| 2. Existing capabilities audit | `CURA_MIND_EXISTING_CAPABILITIES_AUDIT.md` | OB-05, ED-09, ED-10, ED-37…ED-42 |
| 3. Competitive gap matrix | `CURA_MIND_COMPETITIVE_GAP_MATRIX.md` | OB-06, ED-25…ED-29 |
| 4. Blue Ocean strategy | `CURA_MIND_BLUE_OCEAN_STRATEGY.md` | OB-25, ED-30…ED-33 |
| 5. Real problem study | `CURA_MIND_REAL_PROBLEM_STUDY.md` | OB-07, OB-26…OB-29, ED-34…ED-36 |
| 6. Feature prioritization | `CURA_MIND_FEATURE_PRIORITIZATION.md` | OB-30…OB-32, ED-53…ED-55 |
| 7. Proposed implementation plan | `CURA_MIND_PROPOSED_IMPLEMENTATION_PLAN.md` | OB-08, OB-33…OB-48, ED-43…ED-48, ED-56…ED-61 |
| 8. Final competitive report | `CURA_MIND_FINAL_COMPETITIVE_REPORT.md` | OB-53, ED-65 |
| Companion: adoption matrix | `CURA_MIND_FEATURE_ADOPTION_MATRIX.md` | ED-28 |
| Companion: cross-platform innovation | `CURA_MIND_CROSS_PLATFORM_INNOVATION_PLAN.md` | ED-31, ED-32 |
| Companion: differentiators | `CURA_MIND_DIFFERENTIATORS.md` | OB-08, ED-30 |
| Companion: prioritized roadmap | `CURA_MIND_PRIORITIZED_ROADMAP.md` | ED-53, ED-54 |
| Companion: traceability | `CURA_MIND_REQUIREMENT_TRACEABILITY.md` | ED-05, ED-06 |

---

## 5. Requirement-to-finding traceability

This section connects the most consequential requirements to the actual research and audit findings, so the chain "requirement → evidence → decision" is auditable.

| Requirement | Finding | Decision |
|---|---|---|
| OB-03 / ED-20: research all 30 | All 30 profiles completed; six official pages blocked, alternatives used | Proceed; confidence labelled |
| OB-05 / ED-37: audit the actual repository | Baseline: frontend built; backend did not import; many demo pages were interfaces only. T0 repaired the backend import and added tests; demo-page labelling remains incomplete. | Foundation repair treated as P0; T0 closed the import defect, labelling continues in T1 |
| OB-06 / ED-25: identify genuine gaps | No claim-level evidence ledger, no backend-enforced model/dataset registry, no note provenance, no medication reconciliation, no server app-state contract, and no PostgreSQL migration verification. T0 closed the backend-import, test/CI, secret-handling, and static-registry gaps. | Gap matrix; T0 follow-ons in the checkpoint |
| OB-07 / ED-34: select a real problem | The strongest evidence-backed problem aligned with actual assets is unverifiable medical AI conclusions / weak evidence traceability, with fragmented data and reproducibility as secondary | Problem study |
| OB-49 / ED-41: verify UCI | Metrics reproduce exactly; split is patient-disjoint but random, not temporal; no external validation | Benchmark only; not clinical |
| ED-43: fix backend | Baseline: `config.py` failed on Pydantic v2; `v1.py` never exported `api_router`; `security.py` lacked `get_current_active_user`; `main.py` defined the app twice. T0 repaired these; backend import, health, auth, and profile CRUD pass. | P0 backend recovery — T0 complete for SQLite |
| ED-44: frontend persistence | Baseline: `AppDataContext` was localStorage-only; no API client was wired. T0 added `src/lib/dataStore.js` with a local default and a server store for health/profiles; the app snapshot remains local. | P0 adapter seam — partial |
| ED-45: OMNI real services | 21 tools, 11 agents, one confirmation-gated write, deterministic routing; evidence is links + Europe PMC, not claim-level | Extend, do not replace |
| ED-46: demo modules | At least 8 research/clinical pages are explicitly demo or simulation; 6 CRUD pages use component state only | Disposition register |
| OB-30 / ED-53: prioritize | Foundation first, then evidence ledger, then registries, then workflow applications | P0–P3 roadmap |

---

## 6. Conflict, ambiguity, and impossibility register

The expanded directive requires conflicts to be reported explicitly. The following items were identified and resolved as stated.

| ID | Item | Nature | Resolution |
|---|---|---|---|
| C-01 | The original brief's candidate problems are research/data-centric and do not name readmission or transition of care; the earlier working proposal had selected transition-of-care/readmission | Conflict between a prior working assumption and the primary specification | Re-evaluated in the problem study. Transition of care is retained only as a **demonstrator workflow** for the evidence-traceability problem, not as the primary problem. Readmission prediction is downgraded from "the problem" to a benchmark/use case. |
| C-02 | The expanded directive asks for a "functioning backend" as a success criterion, while the original brief forbids unnecessary migrations and disruption | Potential conflict between repair scope and additive constraint | Backend recovery was executed in T0 without a schema migration. PostgreSQL/Alembic parity remains unverified and is a separate P0 follow-on (checkpoint N-01); no migration was run. |
| C-03 | The live deployment is frontend-only; the FastAPI backend is not used by the UI | Architectural inconsistency (not a requirements conflict) | Recorded as a baseline fact. T0 added an optional `DataStore` adapter with local as the default; server mode is limited to health and patient profiles. The live app is unchanged. |
| C-04 | `.env.example` described a Node/Express + PostgreSQL API, while the actual backend is FastAPI + SQLModel | Documentation inconsistency | Fixed in T0: `.env.example` now documents FastAPI, SQLite/PostgreSQL, `VITE_DATA_MODE`, and runtime-only provider keys. |
| C-05 | The original brief says "do not describe a capability as missing merely because it is not publicly documented"; several vendors do not disclose model details | Evidence limitation | Profiles mark undisclosed details as "not disclosed", not as "missing". |
| C-06 | Six official sources were blocked (Tempus 429, Oracle 403, GE timeout/404, OpenEvidence geo-restriction, SOPHiA navigation, search 503) | Access limitation | Alternative official sources used where possible; confidence lowered; no claim depends solely on a blocked page. |
| C-07 | The full original brief arrived in two messages with the first truncated mid-URL | Recovery limitation | Both segments recovered and reconciled; the seam is at platform 28, which the continuation explicitly resumes. |
| C-08 | The attachment `Pasted markdown.md` is not present on disk | Recovery limitation | Exact text recovered from the session database; recorded rather than claiming a physical file exists. |
| C-09 | The brief requests imaging/pathology capability extraction but also forbids claiming unsupported modalities | Scope boundary | Imaging/pathology capabilities are documented and explicitly declined; no imaging engine is proposed. |
| C-10 | "Do not inflate the feature count" versus the breadth of the 30-platform research | Scope tension | The roadmap is constrained to 12 core features plus 3 optional future items; declined capabilities are listed explicitly. |
| C-11 | Prior competitive reports contained figures that could not be re-verified (e.g., Cleerly PARAMOUNT, Regard–Microsoft partnership, OpenEvidence metrics) | Evidence conflict | Corrections table in the 30-platform report; unverified claims removed or qualified. |
| C-12 | UCI results are reproducible but not clinically validated | Interpretation risk | Labelled a research benchmark everywhere; clinical-use statement is explicitly negative. |

---

## 7. Repository verification — post-T0 evidence

The first table preserves the pre-T0 baseline; the second records the T0 state verified on 2026-11-19.

### 7.1 Baseline at `cf80b40`

| Check | Command / method | Result |
|---|---|---|
| Branch | `git branch --show-current` | `feat/additive-intelligence-omni` |
| HEAD | `git log -1 --oneline` | `cf80b40 fix(ui): use theme tokens on OMNI and UCI pages` |
| Working tree | `git status --short` | Only `?? reports/strategic_research_2026/` |
| Application code changed | File inspection | None during Phase 1 |
| Configuration changed | File inspection | None during Phase 1 |
| Migration added | File inspection | None |
| Deployment performed | Vercel state inspection | None |
| Frontend build | `npm run build` | Passed: 282 modules, 1.49 s; chunk-size warning only |
| Backend import | `python -c "import app.main"` with `PYTHONPATH=backend` | Failed at `app/core/config.py` |
| Test files outside `node_modules` | Recursive search | None found |
| UCI artifact / UI JSON equality | SHA-256 comparison | Both `4DA76E7C0289E725BC336CE513974934451E95680A410DC81A2CBD27FA507D11` |

### 7.2 Post-T0 verification (2026-11-19)

| Check | Command / method | Result |
|---|---|---|
| Branch | `git branch --show-current` | `feat/t0-foundation` |
| HEAD | `git log -1 --oneline` | `cf80b40` (T0 work is uncommitted) |
| Working tree | `git status --short` | Modified/new T0 files plus untracked research reports |
| Backend tests | `python -m pytest` | 16 passed |
| Frontend tests | `npm test` | 28 passed in 4 files |
| E2E smoke | `npm run test:e2e` | 3 passed in Chromium |
| Lint | `npm run lint` | Exit 0 with warnings |
| Build | `npm run build` | Passed; chunk-size warning only |
| Bundle secret scan | Configured provider key value searched in `dist/` | Absent |
| Backend health | `GET /api/v1/health` | 200 |
| OpenAPI | `GET /api/openapi.json` | 19 paths; no `/v1/v1/` duplication |
| Database migration | `alembic upgrade head` | Not run; PostgreSQL parity unverified |
| Deployment | Vercel state inspection | None; live app unchanged |

---

## 8. Approval gate status

T0 (F-01–F-04) is complete and verified locally. The post-T0 30-platform review is complete. Per OB-33/OB-34/OB-60 and ED-62/ED-63:

- **T0 was authorized by the checkpoint instruction; no T1 feature has been implemented.**
- **No branch merge, push, or deployment will occur without a separate explicit authorization.**
- The proposed T1 batch and its rollback plan are described in `CURA_MIND_PROPOSED_IMPLEMENTATION_PLAN.md` and `CURA_MIND_PRIORITIZED_ROADMAP.md`.
- If the user approves only part of the plan, the P0/P1 batches are designed to be independently valuable and independently reversible.

**Gate state: T1 CLOSED — awaiting explicit approval.**
