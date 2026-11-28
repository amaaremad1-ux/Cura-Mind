# CURA MIND — Final Competitive Report

**Prepared for:** CURA MIND additive intelligence programme  
**Research access date:** 2026-11-19  
**Repository baseline:** `feat/t0-foundation` (uncommitted T0 work on `cf80b40`), post-T0 review 2026-11-19  
**Live application:** `https://smart-health-ai-six.vercel.app`  
**Phase:** T0 foundation implemented and verified locally. This document records the post-T0 review. No merge, push, migration, or deployment was performed.  
**Approval status:** Awaiting explicit user approval.

**T0 update (2026-11-19):** F-01–F-04 are implemented and verified locally on `feat/t0-foundation` (uncommitted, on top of `cf80b40`). Verified: backend import succeeds and serves `/api/v1/health`; 16 pytest, 28 Vitest, and 3 Playwright smoke tests pass; lint exits 0; the production build passes; the configured provider key value is absent from the production bundle. `src/lib/dataStore.js` is the persistence seam (local default; server mode exposes health and patient profiles only); `src/lib/registry.js` registers the checksum-backed UCI benchmark and separates unregistered demo models; the unsupported `~25%` readmission claim is removed. No merge, push, database migration, or deployment was performed. T1 remains gated on explicit approval. Details: `CURA_MIND_POST_T0_30_PLATFORM_CHECKPOINT.md`.

---

## 1. Executive statement

CURA MIND should not try to become a smaller version of the 30 platforms. Those platforms win on population data, regulated imaging, ambient capture, or EHR integration — advantages that cannot be reproduced additively and should not be faked.

CURA MIND can win on a different axis: **verifiability**. Its own modules already refuse to fabricate when labels, parsers, or evidence are missing. That refusal-first behaviour is the seed of a coherent product: a local-first workspace where every medical and research conclusion is bound to its data, method, and source, and where the system says "insufficient evidence" rather than inventing an answer.

This report closes the research phase, states what was verified, states what the repository actually contains, selects the primary problem, names the features that should be added, and explains how they can be added without disrupting the existing app. It then stops for approval.

---

## 2. Scope and method

| Item | Result |
|---|---|
| Platforms researched | 30 of 30 |
| Official sources accessed | 2026-11-19 |
| Blocked or partial official pages | PathAI (HTTP 403, Cloudflare); GE HealthCare Edison (HTTP 404); OpenEvidence (HTTP 200 but an "Unavailable" page); Aetion (redirects to Datavant); Oracle (redirects to AI Agents); Epic (page title "Visit EpicShare"); Tempus (investor page only); SOPHiA (navigation-obscured) |
| Mitigation | Alternative official sources, prior official material where necessary, explicit confidence downgrades |
| Repository inspected | Frontend, backend, database, APIs, auth, AI services, OMNI, medical modules, research modules, pipelines, parsers, statistics, validation, persistence, security, deployment, tests |
| Executable checks | Baseline: `npm run build` passed; backend import failed. Post-T0: backend import succeeds; 16 pytest, 28 Vitest, 3 Playwright tests pass; UCI artifact hash comparison matches; 100 route entries enumerated. |
| Evidence standard | A capability is recorded only when a public source supports it; vendor figures are labelled; missing independent validation is stated |

---

## 3. The 30 platforms researched

| Group | Platforms | Category | Typical confidence |
|---|---|---|---|
| A. Medical data, RWE, research intelligence | Tempus Lens/Tempus One, Flatiron, Truveta, TriNetX, ConcertAI, Aetion | Direct/adjacent data platforms | High–medium |
| B. Genomics and federated discovery | SOPHiA GENETICS, Owkin, Unlearn, nference | Adjacent research platforms | High–medium |
| C. Documentation and EHR agents | Google Gemini for Healthcare, Microsoft Dragon Copilot, Oracle Health, Epic AI, Abridge, Ambience, Nabla, Suki | Adjacent workflow platforms | High–medium |
| D. Point-of-care knowledge | OpenEvidence, Regard | Adjacent knowledge/decision tools | Medium–high |
| E. Imaging, pathology, cardiology | Aidoc, Viz.ai, Qure.ai, PathAI, Paige, Cleerly, GE HealthCare Edison, Siemens AI-Rad Companion, Philips | Non-competing specialized platforms | High–medium |
| F. AI infrastructure | NVIDIA MONAI | Infrastructure provider | High |

Full profiles, sources, and confidence labels are in `CURA_MIND_TOP_30_COMPETITIVE_INTELLIGENCE.md`.

---

## 4. Strongest verified capabilities across the 30 platforms

1. **Longitudinal, normalized data with provenance** — Truveta (SNOMED/RxNorm/LOINC mapping, daily refresh, claims/mortality linkage); TriNetX (federated query); Flatiron (curated oncology endpoints).
2. **Cohort discovery and trial feasibility** — TriNetX, Tempus, ConcertAI, Flatiron.
3. **Cited chart synthesis** — Google Gemini for Healthcare (cited timeline, read-only EHR); Epic and Oracle (chart summarization).
4. **Ambient documentation with review** — Dragon Copilot, Abridge, Ambience, Nabla, Suki.
5. **Coding and order support with human review** — Ambience, Suki, Oracle, Regard.
6. **Evidence-graded literature retrieval** — OpenEvidence (EvidenceGrade); Google and Abridge (citations).
7. **Diagnosis prompts with traceability** — Regard.
8. **Regulated imaging triage and quantification** — Aidoc, Viz.ai, Qure.ai, Cleerly, Siemens, Philips.
9. **Digital pathology and biomarker quantification** — PathAI, Paige.
10. **Reproducible causal analysis and regulatory evidence** — Aetion.
11. **Digital twins and trial simulation** — Unlearn.
12. **Federated learning** — Owkin, NVIDIA FLARE.
13. **Model and imaging infrastructure** — NVIDIA MONAI, GE Edison.
14. **Genomic interpretation and reporting** — SOPHiA GENETICS.
15. **Patient engagement at scale** — Epic Emmie/MyChart.

---

## 5. Documented limitations across the 30 platforms

| Limitation | Platforms | Consequence |
|---|---|---|
| Data access is contractual and enterprise-only | Truveta, TriNetX, Flatiron, Tempus, ConcertAI, Epic Cosmos | Not reproducible for an individual or small team |
| Imaging/pathology claims are indication-specific and clearance-bound | Aidoc, Viz, Qure, PathAI, Paige, Cleerly, Siemens, Philips | Cannot be generalized; CURA MIND must not imply equivalence |
| Ambient products require audio, language coverage, and EHR integration | Dragon, Abridge, Ambience, Nabla, Suki | Not reproducible locally |
| Citation is often document-level, not claim-level | Google, Abridge, OpenEvidence, Regard | Users still cannot verify a specific sentence easily |
| Evidence grading is vendor-specific and not transparent | OpenEvidence (medium confidence) | Hard to audit the grade |
| Validation is vendor-reported and often lacks external/temporal testing | Most clinical AI vendors | Marketing is not clinical evidence |
| EHR coupling and lock-in | Oracle, Epic | Not portable |
| Access restrictions are geographic or institutional | OpenEvidence, Epic Cosmos | Not universally available |
| Generative features require governance the buyer must supply | Google, Oracle, Epic | Value depends on the customer's controls |
| Some "agentic" claims are workflow-specific, not general | Documentation vendors | The word "agent" is used loosely |

**Important:** these are boundaries and access restrictions, not invented weaknesses. A capability that is not publicly documented is recorded as "not disclosed", not as missing.

---

## 6. What CURA MIND already does (verified)

| Capability | Evidence | Status |
|---|---|---|
| Buildable React SPA with 100 routes and a consistent design system | `npm run build` passes; route enumeration | Fully implemented and verified |
| Light/dark theming with persisted choice | `ThemeContext.jsx` | Fully implemented and verified |
| Browser-local data store with profiles and records | `AppDataContext.jsx`, `sha_appdata_v2` | Fully implemented and verified (local only) |
| Deterministic liver fibrosis scores (FIB-4, APRI, NFS) | `liverFibrosis.js` | Deterministic implementation with limitations |
| Deterministic exposure prophylaxis logic | `exposureProphylaxis.js` | Deterministic implementation with limitations |
| Deterministic readmission heuristic | `readmissionRisk.js` | Deterministic implementation with limitations; arbitrary percentage mapping |
| Signal mathematics and quality assessment | `signalMath.js`, `signalQuality.js` | Fully implemented and verified (arithmetic) |
| Research statistics with self-describing results | `researchStats.js` | Fully implemented and verified (deterministic) |
| Guarded benchmark engine that refuses without labels | `benchmark.js` | Fully implemented and verified (deterministic) |
| Real import parsers for CSV/JSON/TXT/VCF/EDF/WFDB | `importPipeline.js`, `filePipeline.js`, `geneticParse.js` | Partially implemented |
| Explicit refusal for PDF/image extraction | `filePipeline.js` `NO_EXTRACTION_MESSAGE` | Fully implemented and verified (refusal) |
| Provenance objects and dataset manifests | `provenance.js`, `researchOps.js` | Partially implemented |
| Local grounded assistant with hallucination guard | `localAssistant.js`, `grounding.js`, `hallucinationGuard.js` | Deterministic implementation with limitations |
| OMNI 21-tool registry and deterministic orchestrator | `src/lib/omni/` | Fully implemented and verified (registry/orchestration) |
| One confirmation-gated write (`dataset.freeze`) | `omniOrchestrator.js` | Fully implemented and verified |
| Europe PMC retrieval with curated fallback | `omniEvidence.js` | Partially implemented |
| Reproducible UCI readmission benchmark | `research/uci_readmission/` | Fully implemented and verified as a research benchmark |
| Artifact-only UCI evidence page | `UciReadmissionEvidence.jsx` | Fully implemented and verified |
| Real SHA-256 hash chain for the PDF demo | `ClinicalPdfExportEngine.jsx` | Deterministic implementation with limitations (synthetic content) |

---

## 7. What CURA MIND actually lacks (verified)

1. **A functioning backend.** The FastAPI app fails to import; the database is unused; the frontend never calls the API.
2. **Authentication and authorization.** Role switching is cosmetic.
3. **Automated tests and CI.** None exist.
4. **Claim-level evidence traceability.** Citations are links, not bound claims.
5. **Evidence grading and conflict detection.** Source-quality labels exist; no per-claim grade or conflict logic.
6. **An enforced model/dataset registry.** A demo catalog and local manifests exist; no governance.
7. **Note persistence and provenance.** SOAP notes are component state; the "AI draft" is a template.
8. **A review queue for AI suggestions.** Outputs are displayed, not adjudicated.
9. **Terminology normalization and a cohort quality scorecard.** Free-text labels; completeness helpers only.
10. **Calibration, subgroup, and external validation tooling.** Discrimination metrics only.
11. **A reproducible report envelope.** Reports are documents without input binding.
12. **A transition packet with a completeness audit.** Current PDF pages print or export synthetic content.
13. **Consistent honesty labels on demo pages.** Some pages label themselves; six CRUD pages do not.
14. **Secure secret handling for the optional OpenAI path.** The key can live in the browser.
15. **Tamper-evident audit.** The local audit trail is editable and partly seeded.

---

## 8. The selected primary problem

> **Medical and research conclusions produced or supported by the platform cannot be verified: users cannot determine which claims are supported by data, which are deterministic calculations, which are heuristic, and which are simulated, and there is no claim-level chain from a conclusion to its inputs, method, and sources.**

### Why this problem

- It is named, in substance, in the original brief (weak evidence traceability, lack of transparent AI outputs) and explicitly in the expanded directive (unverifiable AI-generated medical conclusions).
- It matches CURA MIND's existing assets: provenance objects, a hallucination guard, an OMNI evidence layer, a guarded benchmark, deterministic calculators, and reproducible UCI artifacts.
- It is feasible in additive scope: claim objects, source binding, grading, conflict flags, review queues, and report manifests are metadata and workflow work.
- It is measurable: percentage of claims with a source, percentage `no-source`, conflicts surfaced, time to trace, reproducibility rate, reviewer decisions.
- It is ethically aligned: it reduces the risk of acting on unsupported AI output.

### Why not the other candidates

- **Readmission prediction** is not in either candidate list, and the models are modestly discriminative (UCI AUROC 0.663; Kansagara 2011; Mahmoudi 2020). Making it the primary problem would overclaim.
- **Fragmented medical data** is a real problem but a broader infrastructure problem; CURA MIND cannot solve interoperability at scale.
- **Dataset shift** requires production monitoring data that does not exist.
- **Research workflow inefficiency** is an outcome, not a problem with a clear verification boundary.
- **Poor reproducibility** and **model evaluation limitations** are tightly coupled to the selected problem and are included as secondary problems.

### The role of transition of care

Transition of care is retained as the **demonstrator workflow**, not as the problem statement. A discharge/transition packet is where unverifiable conclusions cause immediate harm: a missing medication, an unsupported follow-up instruction, or an unexplained risk score. Building the packet forces the evidence ledger, quality layer, and completeness audit to work together. The readmission heuristic and the UCI model remain clearly labelled research artifacts.

---

## 9. Evidence supporting the selection

| Evidence | Source |
|---|---|
| Language models can generate fluent but unsupported or fabricated statements | Ji 2023; Singhal 2023; Thirunavukarasu 2023 |
| Transparency, traceability, and human oversight are required for health AI | WHO 2024 LMM guidance |
| Citations, evidence grading, and traceability are becoming product features | Google, Abridge, OpenEvidence, Regard |
| Reproducibility failures are widespread | Ioannidis 2005; Begley & Ellis 2012; Open Science Collaboration 2015 |
| Prediction models need calibration, not just discrimination | Van Calster 2019; TRIPOD+AI 2024; PROBAST 2019 |
| Dataset shift silently degrades models | Finlayson 2021 |
| EHR data quality and missingness shape every downstream result | Weiskopf & Weng 2013; Sterne 2009 |
| The UCI benchmark is reproducible but clinically unvalidated | CURA MIND model card and artifact |
| The repository already implements refusal behaviour | `benchmark.js`, `filePipeline.js`, `hallucinationGuard.js` |

---

## 10. Features to add and why

| Feature | Why it is important | Additive change |
|---|---|---|
| **F-01 Backend recovery** | Without a working service there is no durable, auditable storage | Repair existing files; no rebuild |
| **F-02 Tests and CI** | No change can be shown safe without a baseline | New tests/CI only |
| **F-03 Secure config and persistence adapter** | Protects secrets and enables server mode without breaking local mode | New adapter behind a flag |
| **F-04 Registry foundation + claims hygiene** | Establishes model/dataset identity and removes unsupported claims | New registry module; text fixes |
| **F-05 Evidence Ledger** | Makes every claim traceable | New claim module + UI panel |
| **F-06 Grading and conflicts** | Prevents a single confident answer from hiding disagreement | Deterministic rules |
| **F-07 Review queue + note persistence** | Provides human oversight and durable notes | Store fields + review panel |
| **F-08 Quality scorecard + normalization** | Makes missingness and unmapped terms visible | New quality module |
| **F-09 Verification Workbench** | Adds calibration, subgroups, temporal split, fair comparison | Extends `benchmark.js` |
| **F-10 Report Envelope** | Makes reports reproducible and stale-aware | New envelope module |
| **F-11 Transition Packet** | Demonstrates the problem in a high-stakes workflow | New assembler; existing records |
| **F-12 Note provenance** | Links notes to the ledger | Extends notes |
| **F-13 Medication reconciliation** | Surfaces discrepancies | New matcher; existing pharmacy page |
| **F-14 Cohort quality gates** | Discloses cohort limits | Extends cohort explorer |
| **F-15 Interoperability export** | Provides a documented export format | New exporter |

F-16 to F-18 are conditional and not recommended for the first programme.

---

## 11. How implementation preserves the existing app

| Constraint | How it is satisfied |
|---|---|
| No rebuild | Only new modules and targeted repairs to named files |
| No architecture replacement | The existing React/Vite structure and localStorage path remain the default |
| No UI redesign | New panels use the existing `ux`/`ui` kits; no route is renamed |
| No removal or duplication | Every feature names the module it extends; demo pages are labelled, not deleted |
| No broken routes/APIs | A 15-route smoke suite is added before feature work |
| No unnecessary migration | No migration in B0–B3; server mode is opt-in |
| No production config change | `vercel.json` and deployment are untouched |
| No deployment | Production deployment requires separate explicit authorization |
| Backward compatibility | `sha_appdata_v2` is read first; the old key is retained |
| Real, connected, testable | Each batch has acceptance criteria and tests |

---

## 12. How success will be measured

| Measure | Baseline | Target | Post-T0 actual (2026-11-19) |
|---|---|---|---|
| Frontend build | Passes | Still passes | Passes (chunk-size warning only) |
| Route smoke suite | Not present | 15 critical routes pass | 3 Playwright smoke tests pass; not yet 15 routes |
| Backend import | Fails | Succeeds | Succeeds |
| `/api/v1/health` | Not available | 200 | 200 |
| Claims with a bound source | 0% (links only) | ≥ 90% of structured tool claims | Not yet implemented; claims scanner only |
| Claims marked `no-source` | Not represented | 100% of unsupported claims visible | Not yet represented |
| Conflicts surfaced | 0 | Fixture conflicts detected | Not yet implemented |
| Note persistence | Lost on navigation | Survives reload | Not yet changed |
| Quality scorecard | Not present | Exact metrics on fixtures | Not yet implemented |
| Comparisons with mismatched splits | Allowed | Blocked | Not yet changed |
| Reports with a complete envelope | 0% | 100% of new reports | Not yet implemented |
| Transition packet completeness | Not present | Correct percentage on fixture | Not yet implemented |
| Audit integrity | Editable local log | Tamper detected in server mode | Still an editable local log |
| Unsupported claims in UI | Present (e.g., "~25%") | Removed or qualified | `~25%` removed in T0; scanner added |

---

## 13. What remains uncertain

1. Whether users will value click-through traceability enough to change behaviour.
2. Whether the heuristic grading rubric can be useful without appearing to be a validated standard.
3. Whether conflict detection can avoid excessive false positives.
4. Whether the backend can be repaired without a schema migration. **T0 answer:** yes for SQLite; PostgreSQL/Alembic parity remains open (N-01).
5. Whether external validation data can be obtained for the UCI model.
6. Whether the first programme's scope is small enough to finish before scope creep.
7. Whether the optional server mode is needed by the first users at all.

These uncertainties are explicit risks in the implementation plan, not hidden assumptions.

---

## 14. Corrections to prior reports

| Prior claim | Current finding | Action |
|---|---|---|
| Flatiron "1,000+ publications" | Current page: 2,000+ | Updated |
| Tempus Lens "~9M cancer cases" | Investor page: 45M+ research records | Replaced and labelled company-reported |
| Paige independent | Paige is "a Tempus company" | Updated |
| PathAI independent | Prior material reports a definitive merger agreement with Roche; not re-verified in this pass (HTTP 403) | Noted; confidence downgraded |
| Siemens chest CT cleared generally | Chest X-ray pending 510(k) in the US | Qualified |
| Cleerly PARAMOUNT effect claims | Not re-verified | Removed/qualified |
| Regard–Microsoft partnership | Not re-verified | Removed/qualified |
| OpenEvidence metrics current | Official page returned HTTP 200 but served an "Unavailable" page | Medium confidence; metrics not used |
| GE Edison fully verified | Page returned 404 | Medium confidence |
| Prior gap analysis "Working" labels | Audit finds demo/heuristic/disconnected implementations | Replaced with seven status categories |
| Readmission heuristic "~25%" | Unsupported mapping | Removed in T0; heuristic remains unvalidated |
| CURA MIND has no backend or tests | T0 repaired the backend and added 16 pytest, 28 Vitest, and 3 Playwright tests | Updated in the audit and checkpoint |
| CURA MIND is localStorage-only | `src/lib/dataStore.js` is the seam; local remains default; server mode is partial | Qualified |
| Model registry is only a demo catalog | T0 separates a registered UCI benchmark from the demo catalog | Qualified; no backend enforcement |

---

## 15. Approval request

The research phase and T0 are complete. Per the original brief §6 and the expanded directive §12/§14, T1 does not begin until explicit approval.

### Decision options

| Option | Meaning |
|---|---|
| **A (recommended)** | Approve the T1 foundation only — N-01, N-05, N-03, N-02, N-04 — and review again before the Evidence Ledger |
| **B** | Approve N-01 through N-06 (foundation plus the claim-level Evidence Ledger) and implement in batches with checkpoints |
| **C** | Approve the research but request changes to the problem, scope, or priority |
| **D** | Reject T1; keep the verified T0 baseline |

### What is not requested

- Production deployment.
- A branch merge or push.
- A database migration against real data.
- Any T1 change before approval.

### Gate state

**T1 CLOSED — awaiting explicit approval.**

---

## 16. Deliverable index

| Document | Purpose |
|---|---|
| `CURA_MIND_TOP_30_COMPETITIVE_INTELLIGENCE.md` | 30 platform profiles, sources, confidence, corrections |
| `CURA_MIND_EXISTING_CAPABILITIES_AUDIT.md` | Exact paths, functions, statuses, limitations |
| `CURA_MIND_COMPETITIVE_GAP_MATRIX.md` | 20 verified gaps + declined capabilities |
| `CURA_MIND_BLUE_OCEAN_STRATEGY.md` | Canvas, four actions, six paths, value proposition |
| `CURA_MIND_REAL_PROBLEM_STUDY.md` | Candidate analysis, selection, evidence, reconciliation |
| `CURA_MIND_FEATURE_PRIORITIZATION.md` | P0–P3 features with the required fields |
| `CURA_MIND_PROPOSED_IMPLEMENTATION_PLAN.md` | Additive architecture, batches, tests, rollback |
| `CURA_MIND_FINAL_COMPETITIVE_REPORT.md` | This document |
| `CURA_MIND_FEATURE_ADOPTION_MATRIX.md` | 30-row required matrix |
| `CURA_MIND_CROSS_PLATFORM_INNOVATION_PLAN.md` | Seven integrated systems |
| `CURA_MIND_DIFFERENTIATORS.md` | Ten target differentiators with acceptance criteria |
| `CURA_MIND_PRIORITIZED_ROADMAP.md` | 17-field roadmap per feature |
| `CURA_MIND_REQUIREMENT_TRACEABILITY.md` | Requirement checklist and conflict register |
| `CURA_MIND_POST_T0_30_PLATFORM_CHECKPOINT.md` | Post-T0 30-platform matrix, adoption decisions, codebase comparison, opportunities, non-adoption list |

All 14 documents are in `reports/strategic_research_2026/`.
