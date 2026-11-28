# CURA MIND — Post-T0 30-Platform Competitive Checkpoint

**Prepared for:** CURA MIND additive intelligence programme  
**Research access date:** 2026-11-19  
**Repository baseline:** `feat/t0-foundation` (uncommitted T0 work on `cf80b40`)  
**Phase:** T0 implemented and verified locally; post-T0 competitive review complete. No merge, push, database migration, or deployment was performed.  
**Approval status:** T1 remains closed, awaiting explicit approval.

**T0 update (2026-11-19):** F-01–F-04 are implemented and verified locally. The FastAPI backend imports and serves `/api/v1/health`; 16 pytest, 28 Vitest, and 3 Playwright smoke tests pass; lint exits 0; the production build passes; the configured provider key value is absent from the production bundle. `src/lib/dataStore.js` is the persistence seam (local default; server mode exposes health and patient profiles only). `src/lib/registry.js` registers the checksum-backed UCI benchmark and separates unregistered demo models. The unsupported `~25%` readmission claim is removed. T1 remains gated on explicit approval.

---

## 1. Executive report

### 1.1 What T0 changed

T0 repaired the foundation; it did not build the differentiated product. The verified changes are:

| Area | Before T0 (`cf80b40`) | After T0 (local) |
|---|---|---|
| Backend | Could not import; app/router defined twice; missing auth dependencies | Imports; serves `/api/v1/health`; OpenAPI exposes 19 paths; auth and patient-profile CRUD pass |
| Tests / CI | No tests outside `node_modules`; no CI | 16 pytest, 28 Vitest, 3 Playwright smoke tests; lint and build pass; CI workflow added (not yet run on GitHub) |
| Persistence | One direct `localStorage` path | `src/lib/dataStore.js` seam; local default; server mode limited to health and patient profiles; app snapshot remains local |
| Registry / claims | Demo catalog; unsupported `~25%` readmission text | Static UCI registry with checksum, metrics, intended/prohibited use, limitations; demo models separated; claim scanner; `~25%` removed |
| Secrets | Build-time `VITE_OPENAI_API_KEY` could be inlined | `VITE_*` provider keys removed; runtime-only key or backend proxy; configured key absent from `dist/` |

### 1.2 What the 30-platform review found

1. **The 30 platforms are six different businesses, not one market.** They sell data networks, oncology RWE, genomics/federated discovery, documentation and EHR agents, point-of-care knowledge, or imaging/pathology diagnostics. None is a direct template for CURA MIND.
2. **The durable product pattern is workflow around the model.** Cohort assembly, note review, coding support, order staging, evidence retrieval, and model governance recur more often than novel model architectures.
3. **Evidence transparency is now a marketed feature.** Google advertises cited timelines; Abridge describes note review and confabulation work; Regard advertises traceability; OpenEvidence has marketed evidence grading (prior material; its page was unavailable in this pass). CURA MIND's provenance-first intent is aligned with this trend, but it is not yet applied at claim level.
4. **Regulatory clearance is concentrated in imaging, pathology, and documentation.** Competing there requires capital, clinical evidence, and partnerships that CURA MIND does not have.
5. **CURA MIND's honest position is a local-first, evidence-linked workflow niche.** It is not at parity with any platform's core domain, and this review does not claim otherwise. Its measurable assets are a reproducible UCI benchmark (AUROC 0.663, 95% CI 0.648–0.677; AUPRC 0.225, 95% CI 0.208–0.243; one patient-disjoint random split, no external/temporal/prospective/fairness validation), deterministic clinical arithmetic, and explicit uncertainty labels.

### 1.3 Access result

28 of 30 official URLs returned HTTP 200. **PathAI** returned HTTP 403 (Cloudflare challenge); **GE HealthCare Edison** returned HTTP 404. **OpenEvidence** returned HTTP 200 but served an "Unavailable" page; **Aetion** redirected to Datavant; **Oracle Health** redirected to its AI Agents page. Detailed rows and limitations are in sections 2 and 7.

### 1.4 Recommended next move

Proceed with **N-01 (PostgreSQL/Alembic parity)** and **N-05 (CI security/regression gate)** as the next P0 work, then **N-02/N-03 (server app-state contract and frontend auth)** before any claim-level capability. The claim-level Evidence Ledger (N-06) is the strongest differentiator, but it is not credible on top of an unverified database and an unauthenticated frontend.

**Decision requested:** approve or reject T1. No T1 work has begun.

---

## 2. Verified 30-platform comparison matrix

### 2.1 Evidence labels

| Label | Meaning in this document |
|---|---|
| **Verified** | The official page returned HTTP 200 in this pass and the stated capability is drawn from that page. |
| **Partially verified** | The official page returned HTTP 200, but the detail relies on a redirect, a company-level page, prior official material, or content obscured by navigation. |
| **Unavailable** | The official page was blocked (403), missing (404), or served an "Unavailable" notice. |
| **Unverified** | Not checked against an official source in this pass; used only for context, never as the basis for a build decision. |

### 2.2 Access summary

| Result | Count | Platforms |
|---|---|---|
| HTTP 200 and evidence verified | 22 | Flatiron, Truveta, TriNetX, ConcertAI, Owkin, Unlearn, nference, Google, Dragon Copilot, Abridge, Ambience, Nabla, Suki, Regard, Aidoc, Viz.ai, Qure.ai, Paige, Cleerly, Siemens, Philips, NVIDIA MONAI |
| HTTP 200 but partially verified | 5 | Tempus, Aetion, SOPHiA, Oracle, Epic |
| Unavailable | 3 | OpenEvidence, PathAI, GE HealthCare Edison |
| **Total** | **30** | |

OpenEvidence is counted as unavailable even though the request returned HTTP 200, because the page content was an "Unavailable" notice. The 28 HTTP 200 responses therefore comprise 22 verified, 5 partially verified, and OpenEvidence.

### 2.3 The 30-platform matrix

| # | Platform | Layer | Strongest documented capability (as checked) | Official access | Evidence | CURA MIND post-T0 actual | Decision |
|---|---|---|---|---|---|---|---|
| 1 | Tempus Lens / Tempus One | Oncology data + research | Multimodal oncology data and cohort/trial workflows | 200, investor relations page | Partially verified | Local cohort explorer; trial matcher page; no oncology data network | Benchmark only |
| 2 | Flatiron Health | Oncology RWE | Curated oncology RWE and endpoint validation | 200 | Verified | Longitudinal records and provenance; no RWE curation | Adopt pattern later: endpoint definitions in reports |
| 3 | Truveta | Longitudinal EHR data | Normalized EHR/claims/notes/images plus "Verify" workflow | 200 | Verified | Local records; `dataStore.js` seam; free-text labels; no normalization | Adopt pattern: IS-2 normalization and quality |
| 4 | TriNetX | Federated cohort research | Federated no-code cohort query | 200 | Verified | Local cohort explorer; no federated query | Adopt pattern: IS-2/IS-4 cohort feasibility and source quality |
| 5 | ConcertAI | Oncology RWD + decision support | Oncology RWD, NCCN-aligned variables, trial matching | 200 | Verified | Trial matcher and guideline content; no oncology RWD | Benchmark only |
| 6 | Aetion | Regulatory RWE | Reproducible causal analysis platform | 200, redirects to Datavant | Partially verified | Exploratory causal pages; no validated causal pipeline | Adopt pattern: IS-7 reproducible analysis |
| 7 | SOPHiA GENETICS | Genomics | Genomic analysis and interpretation (SOPHiA DDM) | 200 | Partially verified | VCF parser and PGx engine; no clinical variant interpretation | Benchmark only |
| 8 | Owkin | Federated discovery | Federated learning for multi-site research | 200 | Verified | Simulated federated page; no infrastructure | Decline: no multi-site governance |
| 9 | Unlearn | Trial digital twins | Digital twins for clinical-trial design | 200 | Verified | Patient Digital Twin simulation; no trial validation | Decline: trial-enrichment product |
| 10 | nference | Federated multimodal RWD | Federated multimodal research (nSights) | 200 | Verified | Local multimodal record; no federated data | Benchmark only |
| 11 | Google Gemini for Healthcare | EHR-adjacent AI | Cited chart timeline, read-only EHR, payer workflows | 200 | Verified | OMNI evidence and local assistant; no EHR connector or cited timeline | Adopt pattern: IS-1/IS-6 cited timeline |
| 12 | Microsoft Dragon Copilot | Ambient documentation | Ambient documentation and voice | 200 | Verified | Ambient SOAP demo; no ASR | Decline: ASR infrastructure |
| 13 | Oracle Health Clinical AI Agent | EHR agent | EHR-native summarization, notes, orders, coding | 200, redirects to AI Agents | Partially verified | SOAP notes and PDF export; no EHR write-back | Benchmark only |
| 14 | Epic AI | EHR AI | EHR AI, Emmie, Cosmos | 200, title "Visit EpicShare" | Partially verified | Patient dashboard and local assistant; no Epic integration | Benchmark only |
| 15 | Abridge | Documentation + review | Ambient notes with review, coding, orders | 200 | Verified | Ambient SOAP demo and notes; no ASR or review queue | Adopt pattern: IS-1/IS-6 note review and source spans |
| 16 | Ambience | Documentation + CDI | Full workflow documentation, CDI, coding | 200 | Verified | Notes, pharmacy, PDF; no CDI or coding | Benchmark only |
| 17 | Nabla | Ambient documentation | Ambient docs, dictation, coding | 200 | Verified | Ambient SOAP demo; no ASR | Decline: ASR infrastructure |
| 18 | Suki | Clinical assistant | Assistant, order staging, coding, Q&A | 200 | Verified | Local assistant and SOAP; no order staging | Benchmark only |
| 19 | OpenEvidence | Point-of-care knowledge | Evidence-graded literature Q&A | 200 but "Unavailable" page | Unavailable | OMNI Europe PMC and curated links; claims scanner; no evidence grading | Adopt pattern: IS-1 evidence grading |
| 20 | Regard | Diagnostic insight | Full-chart diagnosis and documentation prompts | 200 | Verified | Risk scores and notes; no diagnosis prompts | Adopt pattern: IS-1/IS-6 documentation-gap prompts |
| 21 | Aidoc | Radiology | Radiology triage and care coordination | 200 | Verified | None | Decline: imaging diagnosis |
| 22 | Viz.ai | Radiology + coordination | 50+ cleared algorithms and mobile coordination | 200 | Verified | None | Decline: imaging diagnosis |
| 23 | Qure.ai | Radiology | Chest X-ray/TB/stroke AI | 200 | Verified | Infection-risk content only | Decline: imaging diagnosis |
| 24 | PathAI | Pathology | Digital pathology and biomarker AI | 403, Cloudflare | Unavailable | None | Decline: pathology diagnosis |
| 25 | Paige | Pathology | Cancer pathology AI | 200 | Verified | None | Decline: pathology diagnosis |
| 26 | Cleerly | Cardiology imaging | CCTA plaque/ischemia quantification | 200 | Verified | Cardiovascular risk content only | Decline: imaging diagnosis |
| 27 | GE HealthCare Edison | Imaging AI orchestration | Imaging AI orchestration and data traceability | 404 | Unavailable | OMNI app-level orchestration; `registry.js` governance fields | Adopt governance pattern: IS-3 (static done) |
| 28 | Siemens AI-Rad Companion | Radiology | Multi-modality radiology post-processing | 200 | Verified | None | Decline: imaging diagnosis |
| 29 | Philips | Monitoring decision support | Monitoring decision support | 200 | Verified | Vitals ticker and signal quality; no device integration | Benchmark only |
| 30 | NVIDIA MONAI | AI infrastructure | Medical-imaging AI framework and Model Zoo | 200, docs | Verified | None; registry pattern borrowed; no MONAI dependency | Decline: GPU imaging stack |

**Decision counts:** 9 adopt a pattern, 9 benchmark only, 12 decline. "Adopt a pattern" never means copying a product; each pattern is routed into one of the seven integrated systems (IS-1…IS-7).

### 2.4 Source index and access result

All pages were fetched on 2026-11-19. Full profiles and extracted claims are in `CURA_MIND_TOP_30_COMPETITIVE_INTELLIGENCE.md`.

| # | Platform | Official URL | Result |
|---|---|---|---|
| 1 | Tempus | `https://investors.tempus.com/` | 200 (investor relations) |
| 2 | Flatiron Health | `https://flatiron.com/real-world-evidence` | 200 |
| 3 | Truveta | `https://www.truveta.com/data/` | 200 |
| 4 | TriNetX | `https://trinetx.com/solutions/trinetx-live/` | 200 |
| 5 | ConcertAI | `https://www.concertai.com/real-world-evidence` | 200 |
| 6 | Aetion | `https://aetion.com/technology/platform/` | 200, redirects to Datavant |
| 7 | SOPHiA GENETICS | `https://www.sophiagenetics.com/sophia-ddm/` | 200 |
| 8 | Owkin | `https://www.owkin.com/federated-learning` | 200 |
| 9 | Unlearn | `https://www.unlearn.ai/solutions/clinical-trial-design` | 200 |
| 10 | nference | `https://nference.com/nsights` | 200 |
| 11 | Google Gemini for Healthcare | `https://cloud.google.com/gemini/healthcare` | 200 |
| 12 | Microsoft Dragon Copilot | `https://www.microsoft.com/en-us/health-solutions/clinical-workflow/dragon-copilot` | 200 |
| 13 | Oracle Health Clinical AI Agent | `https://www.oracle.com/health/clinical-suite/clinical-ai-agent/` | 200, redirects to AI Agents |
| 14 | Epic AI | `https://www.epic.com/software/ai/` | 200 (title "Visit EpicShare") |
| 15 | Abridge | `https://www.abridge.com/` | 200 |
| 16 | Ambience | `https://www.ambiencehealthcare.com/products` | 200 |
| 17 | Nabla | `https://www.nabla.com/` | 200 |
| 18 | Suki | `https://www.suki.ai/clinicians/` | 200 |
| 19 | OpenEvidence | `https://www.openevidence.com/about` | 200 but "Unavailable" page |
| 20 | Regard | `https://regard.com/` | 200 |
| 21 | Aidoc | `https://www.aidoc.com/solutions/radiology/` | 200 |
| 22 | Viz.ai | `https://viz.ai/` | 200 |
| 23 | Qure.ai | `https://qure.ai/` | 200 |
| 24 | PathAI | `https://pathai.com/` | 403 (Cloudflare challenge) |
| 25 | Paige | `https://www.paige.ai/` | 200 |
| 26 | Cleerly | `https://cleerly.com/` | 200 |
| 27 | GE HealthCare Edison | `https://www.gehealthcare.com/products/edison` | 404 |
| 28 | Siemens AI-Rad Companion | `https://www.siemens-healthineers.com/digital-health-solutions/ai-rad-companion` | 200 |
| 29 | Philips Clinical Decision Support | `https://www.usa.philips.com/healthcare/technology/clinical-decision-support-solutions` | 200 |
| 30 | NVIDIA MONAI | `https://docs.nvidia.com/clara/monai` | 200 |

---

## 3. Updated feature adoption decisions

### 3.1 What changed after T0

T0 did **not** create a new platform-level capability. It changed the **starting point** for three adoption decisions:

| Platform | Pre-T0 decision basis | Post-T0 decision basis |
|---|---|---|
| OpenEvidence (19) | Evidence-graded Q&A is a gap; nothing comparable locally | OMNI already retrieves Europe PMC and curated links; T0 added a claims scanner. The gap is now specifically **claim-level grading and source binding**, not retrieval. |
| GE HealthCare Edison (27) | Imaging orchestration pattern only | T0's `registry.js` implements the governance fields (intended use, validation, artifacts, limitations). No device runtime is adopted. |
| NVIDIA MONAI (30) | Model Zoo pattern; no dependency | The governance pattern is already borrowed in `registry.js`; no MONAI dependency was introduced. Decision unchanged: decline the stack. |

No platform moves from "decline" to "adopt" because of T0. No claim of parity is made.

### 3.2 Adoption by integrated system

| Integrated system | Pattern sources | What T1 should adopt | What it must not become |
|---|---|---|---|
| **IS-1 Evidence Ledger** | OpenEvidence, Google, Abridge, Regard | Claim-level citations, evidence grade, conflict flags, source verification, "no-source" state | A free-text chatbot with links |
| **IS-2 Data Quality & Provenance** | Truveta, TriNetX, Flatiron | Normalization map, completeness/missingness, lineage, dataset manifests | A population data network |
| **IS-3 Model & Dataset Registry** | GE Edison, NVIDIA MONAI, Truveta, Epic Cosmos | Versioned records, intended use, validation status, artifact links, staleness, enforcement | A device runtime or model zoo |
| **IS-4 Verification Workbench** | Aetion, TriNetX, Flatiron | Calibration, subgroup audit, temporal/external validation, comparison guards | A regulatory RWE service |
| **IS-5 OMNI Orchestration** | Suki, Oracle, Epic, Google | Deterministic tools, confirmation gates, audit, cross-module workflows | EHR write-back, order placement, autonomous action |
| **IS-6 Transition Packet** | Abridge, Google, Regard | Evidence-linked transition summary with completeness audit | A clinical discharge document |
| **IS-7 Research Report Builder** | Aetion, Flatiron, Truveta | Reproducible report envelope with data hash, code version, methods, statistics, limitations | Publication-grade RWE |

### 3.3 Platform-level decision table

| Decision | Platforms | Reason |
|---|---|---|
| **Adopt pattern (T1)** | Flatiron (later), Truveta, TriNetX, Aetion, Google, Abridge, OpenEvidence, Regard, GE Edison | The pattern solves a verified CURA MIND gap and is feasible without clinical clearance or a data network |
| **Benchmark only** | Tempus, ConcertAI, SOPHiA, nference, Oracle, Epic, Ambience, Suki, Philips | Useful comparison; adopting the product would require domain data, EHR partnership, or regulated claims |
| **Decline** | Owkin, Unlearn, Dragon, Nabla, Aidoc, Viz.ai, Qure.ai, PathAI, Paige, Cleerly, Siemens, NVIDIA MONAI | Requires imaging/pathology clearance, ASR infrastructure, multi-site governance, or trial-validation capital; outside the defensible niche |

---

## 4. Competitor benchmark vs actual codebase (post-T0)

This table compares the strongest external benchmark with the **actual** post-T0 code. It does not compare marketing claims with intentions.

| Capability | External benchmark (evidence) | Actual CURA MIND after T0 (file-level) | Verdict | Honest distance |
|---|---|---|---|---|
| Durable multi-user data | Truveta, TriNetX (verified): normalized, server-side, multi-site | FastAPI + SQLModel; `/api/v1/health`, auth, patient profiles; SQLite verified; PostgreSQL/Alembic unverified; no deployment | Foundation only | No production database, no multi-tenant deployment |
| Cohort query | TriNetX (verified): federated no-code query | Local cohort explorer; no federated query; no multi-site data | Prototype | Federated infrastructure and data contracts absent |
| RWE / causal analysis | Aetion (partially verified; now Datavant): reproducible causal platform | Exploratory causal pages; no validated pipeline, no pre-registration, no regulatory export | Demo/partial | Statistical validation and regulatory evidence absent |
| Data normalization | Truveta (verified): SNOMED/RxNorm/LOINC normalization | Free-text labels; unit normalization only inside `liverFibrosis.js`; no terminology map | Missing | Terminology service and mapping governance absent |
| Evidence retrieval and grading | OpenEvidence (unavailable page; prior medium confidence): evidence-graded Q&A | OMNI Europe PMC + curated links; `scanClaims` flags forbidden language; no claim IDs, span binding, grading, or conflict detection | Partial | Claim-level ledger, grading, and conflict logic absent |
| Clinical documentation | Abridge, Ambience, Dragon (verified): ambient ASR, note review, coding/orders | `ClinicalNotesSOAP.jsx` keeps notes in component state; "AI Auto-Draft" inserts fixed template text; notes lost on navigation | Demo | No ASR, no persistence, no review queue, no EHR integration |
| EHR action | Epic, Oracle, Suki (partial/verified): notes, orders, coding inside the EHR | No write-back, no order staging, no coding workflow | Missing | Vendor partnership and clinical governance absent |
| Imaging / pathology | Aidoc, Viz.ai, Qure.ai, PathAI, Paige, Cleerly, Siemens (mostly verified): cleared diagnostic AI | No imaging or pathology inference | Missing | Regulatory clearance, clinical evidence, imaging data absent |
| Monitoring | Philips (verified): monitoring decision support | Vitals ticker and signal-quality calculations; no device integration | Partial/demo | Device connectivity and alarm validation absent |
| Model governance | GE Edison (unavailable page; prior medium), NVIDIA MONAI (verified): orchestration and Model Zoo | `src/lib/registry.js`: UCI benchmark with checksum, metrics, intended/prohibited use, limitations; demo models separated; no backend persistence or enforcement | Partial | Persistence, dataset records, deployment status, enforcement absent |
| Validation | Aetion, Flatiron (verified/partial): regulatory-grade evidence | UCI benchmark: AUROC 0.663 (95% CI 0.648–0.677), AUPRC 0.225 (95% CI 0.208–0.243); one patient-disjoint random split; no external, temporal, prospective, or fairness validation | Research benchmark | External/temporal validation and subgroup audit absent |
| Interoperability | Epic, Truveta (verified): FHIR/HL7/EDI-scale exchange | CSV/JSON export in some pages; no FHIR, HL7, or DICOM parser | Missing | Standards implementation and certification absent |
| Audit integrity | Aetion (partially verified): 21 CFR Part 11-aligned claims | `audit.js` appends localStorage events and seeds demo rows; PDF engine has a hash chain for synthetic content only | Demo | Server-side append-only audit and hash chain absent |
| Reproducible reports | Aetion, Flatiron (verified/partial): methods, data, and statistics bound to reports | UCI dataset hash and seed recorded; `researchReports.js` assembles descriptive reports; no report envelope binding data hash, code version, methods, and statistics | Partial | Report envelope and stale-report invalidation absent |

**Conclusion.** CURA MIND's defensible differentiation is not scale, clearance, or clinical accuracy. It is the combination of **local-first operation, explicit uncertainty, and evidence-linked workflow** in a research/administrative setting. That niche is credible only if the Evidence Ledger and registry enforcement are built; otherwise the product remains a broad demo surface.

---

## 5. Prioritized new opportunities (post-T0)

These are the opportunities that remain after T0. Priorities reflect dependency order, not novelty.

| ID | Opportunity | Priority | Why now | Feasibility | Effort | Dependencies | Measurable acceptance criteria |
|---|---|---|---|---|---|---|---|
| **N-01** | PostgreSQL/Alembic parity | **P0** | SQLite passes, but production cannot rely on SQLite; Alembic uses UUID columns while models use string IDs | Medium | M | None | `alembic upgrade head` succeeds on an empty PostgreSQL 16 database; ORM create/read/update/delete round-trips; CI runs the migration and tests against a PostgreSQL service; no UUID/string type mismatch |
| **N-02** | Server app-state contract | **P0 design / P1 enable** | `dataStore.js` honestly declares `appSnapshot: false`; without a contract, server mode cannot persist the app | Medium | M | N-01, N-03 | `GET` and `PUT /api/v1/app-state` with schema version and ETag; two authenticated browsers see the same snapshot; stale write returns 409; adapter capability becomes `true`; existing localStorage snapshot migrates once without data loss |
| **N-03** | Frontend auth and route guard | **P1** | Backend auth exists but the UI is still a role toggle; server mode is unusable without login | Medium | M | N-01 | Unauthenticated visit redirects to login; session token is not stored in `localStorage`; role guard blocks clinician-only routes; Playwright covers patient and clinician paths; logout clears the session |
| **N-04** | Backend registry persistence and enforcement | **P1** | `registry.js` is static; a model can still be used without a governed record | Medium | M | N-01, N-02 | Registry table and API; OMNI and report generation reject an unregistered model; every rejection writes an audit event; staleness is visible; tests cover registered and unregistered paths |
| **N-05** | CI security and regression gate | **P0** | CI exists but has not run; the secret regression is manual | High | S | None | CI runs on pull requests; a deliberately broken test fails the workflow; bundle scan fails if a configured provider key appears in `dist/`; dependency audit is run with a documented threshold; Playwright smoke runs in CI |
| **N-06** | Claim-level Evidence Ledger | **P1** | The strongest differentiator; retrieval exists but claims are not bound to sources | Medium | L | N-04, N-02 | 100% of structured tool claims have a source span or an explicit `no-source`; conflict fixture surfaces disagreement; each claim shows grade and retrieval date; export includes claim IDs; audit records verification decisions |
| **N-07** | Note persistence, provenance, and review queue | **P1** | Notes are lost on navigation; AI suggestions have no accept/reject record | Medium | M | N-02 | A note survives reload; author, timestamp, and source span are recorded; accept/reject/edit stores a rationale; audit event written; Playwright covers the review flow |
| **N-08** | Quality scorecard and terminology normalization | **P1** | Free-text labels and missingness are invisible; a data-quality claim cannot be supported | Medium | M | N-06 | Fixture completeness/missingness values are exact; every imported analyte maps to a code or is flagged; no silent drops; scorecard exported with the report |
| **N-09** | Transition packet | **P1** | The workflow demonstrator that combines the ledger, quality, and registry | Medium | L | N-06, N-07, N-08 | Completeness percentage is exact on a fixture; every medication, follow-up, and appointment has a source or `no-source`; no invented values; packet exports with a schema and limitation statement |
| **N-10** | Reproducible report envelope | **P2** | Reports exist but do not bind data hash, code version, methods, and statistics | Medium | M | N-06, N-08 | Same inputs produce an identical report hash; a dataset or model change invalidates a stale report; envelope includes data hash, code version, methods, statistics, and limitations |
| **N-11** | External and temporal validation | **P2** | The UCI benchmark is a single patient-disjoint random split; no clinical claim is possible without stronger validation | Low/Medium | L | N-05, N-10 | Pre-registered protocol; external or temporal split; calibration and subgroup results reported regardless of direction; no clinical claim is made from the result |

**Sequencing recommendation:** N-01 → N-05 → N-03 → N-02 → N-04 → N-06. N-07/N-08 can run in parallel with N-06 after N-02. N-09/N-10 follow. N-11 requires a data source that does not exist yet.

---

## 6. Explicit non-adoption list

These capabilities are **not** recommended, even though competitors have them. The reason is always a real constraint, not a claim that the competitor is wrong.

| Capability | Example platforms | Reason for non-adoption | What CURA MIND does instead |
|---|---|---|---|
| Imaging and pathology diagnosis | Aidoc, Viz.ai, Qure.ai, PathAI, Paige, Cleerly, Siemens, GE Edison | Requires regulatory clearance, clinical evidence, imaging data, and liability coverage; CURA MIND has none | No imaging inference; clinical content stays educational and explicitly labelled |
| Ambient speech recognition and note generation | Dragon Copilot, Abridge, Ambience, Nabla | Requires ASR infrastructure, EHR integration, and clinical validation; a demo cannot substitute | Structured text, templates, and explicit "AI draft" labels |
| EHR write-back, order placement, coding | Epic, Oracle, Suki, Abridge, Ambience | Requires vendor partnerships, clinical governance, and transaction-level safety; errors can harm patients | Export-only artifacts; no write-back; human review required |
| Population data networks and RWE pooling | Tempus, Flatiron, Truveta, TriNetX, ConcertAI, Aetion, nference | Requires data contracts, de-identification operations, capital, and multi-site governance | Local cohort exploration; no data pooling; provenance on what exists locally |
| Payer and utilization workflows | Google, Oracle (adjacent) | Different buyer and regulatory posture; not aligned with the research/clinical workflow niche | No payer logic; no coverage decisions |
| Digital twins for trial enrichment | Unlearn | Requires statistical validation and regulator interaction; a simulation is not a product | Digital Twin remains a labelled simulation; no trial claim |
| Federated learning infrastructure | Owkin, nference, TriNetX | Requires multi-site governance, secure aggregation, and operational partners; the current page is simulated | Keep the demo labelled; do not claim federated capability |
| Zero-knowledge genomics | Demo page only | No operational need, high complexity, and no verifiable proof pipeline | Keep as a labelled demo or remove from the production narrative |
| Multi-agent autonomous swarms | Demo page only | Autonomous clinical action is unsafe and contradicts the human-review boundary | OMNI deterministic tools with confirmation gates |
| GPU imaging stack and model zoo | NVIDIA MONAI | No imaging models, no GPU infrastructure, and no clinical imaging data | Borrow the registry governance pattern only |
| Autonomous diagnosis or triage | Regard, Aidoc, Viz.ai (adjacent) | Clinical safety and regulatory boundary; CURA MIND is not a diagnostic device | Risk scores and evidence summaries with explicit limitations |
| General chatbot-first assistant | OpenEvidence, Google, Suki | A free-text assistant without claim binding would undermine the evidence-first position | OMNI tool routing and claim-level evidence work |

**Boundary statement.** Declining these capabilities is a scope decision, not evidence that they are ineffective. Each declined area has a documented competitor and a documented constraint.

---

## 7. Evidence and access limitations

### 7.1 Platform access

- **28 of 30** official URLs returned HTTP 200 on 2026-11-19.
- **PathAI** returned HTTP 403 (Cloudflare challenge); the pathology profile relies on prior official material and is treated as unavailable in this pass.
- **GE HealthCare Edison** returned HTTP 404; its orchestration profile is retained at medium confidence and is not the basis for a critical build decision.
- **OpenEvidence** returned HTTP 200 but served an "Unavailable" page; its current feature details and quantitative claims are not treated as verified.
- **Aetion** returned HTTP 200 but redirected to Datavant; causal-analysis details are partially verified.
- **Oracle Health** returned HTTP 200 but redirected to the AI Agents page; detailed Clinical AI Agent claims are partially verified.
- **Epic AI** returned HTTP 200 but the title was "Visit EpicShare"; Epic-specific claims are partially verified.
- **Tempus** returned HTTP 200 on the investor relations page; product-level Lens/Tempus One details are partially verified.
- **SOPHiA GENETICS** returned HTTP 200; some content is obscured by navigation, so the profile is partially verified.

### 7.2 Method limitations

- Only static official pages were reviewed. No product demo, pricing sheet, KLAS report, or peer-reviewed validation study was accessed.
- Vendor performance figures are not clinical evidence. They are labelled "vendor-reported" and are not used to claim superiority or clinical benefit.
- No independent web-search corroboration was used in this pass. Some claims therefore rest on a single official page.
- The code review was executed locally. PostgreSQL was not run; the Alembic migration was not executed; the CI workflow has not run on GitHub; the backend is not deployed.
- The UCI benchmark is a research benchmark, not a clinical model. Its split is patient-disjoint but random, not temporal. It has no external, prospective, or fairness validation.

### 7.3 What would change the conclusions

- Official product documentation or demo access that verifies or contradicts a partially verified capability.
- Peer-reviewed external validation of a competitor's clinical or diagnostic claims.
- A CURA MIND PostgreSQL deployment and migration run.
- A real external validation dataset or partner for the UCI model.
- User research with the intended buyer (research/administrative workflow) that tests whether the evidence-ledger niche is valued.

---

## 8. T0 verification appendix

### 8.1 Verified checks

| Check | Command / method | Result |
|---|---|---|
| Branch | `git branch --show-current` | `feat/t0-foundation` |
| HEAD | `git log -1 --oneline` | `cf80b40` (T0 work uncommitted) |
| Backend tests | `python -m pytest` | 16 passed |
| Frontend tests | `npm test` | 28 passed in 4 files |
| E2E smoke | `npm run test:e2e` | 3 passed in Chromium |
| Lint | `npm run lint` | Exit 0 (warnings only) |
| Build | `npm run build` | Passed (chunk-size warning only) |
| Bundle secret scan | Configured provider key value searched in `dist/` | Absent |
| Backend health | `GET /api/v1/health` | 200 |
| OpenAPI | `GET /api/openapi.json` | 19 paths; no `/api/v1/v1/` duplication |
| Auth | Register, login, `/me`, 401 unauthenticated | Verified |
| Profiles | Patient-profile CRUD against disposable SQLite | Verified |
| Database migration | `alembic upgrade head` | Not run; PostgreSQL parity unverified |
| Deployment | Vercel state | Unchanged; live app remains frontend-only |

### 8.2 T0 files added or changed

- Backend: `backend/app/main.py`, `backend/app/api/v1.py`, `backend/app/core/config.py`, `backend/app/core/security.py`, `backend/app/models.py`, `backend/app/db/types.py`, `backend/app/db/__init__.py`, `backend/tests/`, `backend/pytest.ini`, `backend/requirements.txt`, `backend/requirements-dev.txt`.
- Frontend: `src/lib/dataStore.js`, `src/lib/registry.js`, `src/context/AppDataContext.jsx`, `src/lib/aiService.js`, `src/lib/readmissionRisk.js`, `src/pages/ModelRegistry.jsx`, `vite.config.js`.
- Tests/CI: `src/lib/dataStore.test.js`, `src/lib/registry.test.js`, `src/lib/readmissionRisk.test.js`, `src/pages/ModelRegistry.test.jsx`, `src/test/setup.js`, `playwright.config.js`, `e2e/smoke.spec.js`, `.github/workflows/ci.yml`.
- Documentation/config: `.env.example`, `.gitignore`, `.oxlintrc.json`, `README.md`, `package.json`, `package-lock.json`.
- Reports: all 13 documents in `reports/strategic_research_2026/` plus this checkpoint.

### 8.3 Residual risks

1. **PostgreSQL/Alembic mismatch (P0).** UUID columns in the migration vs string model IDs. No migration has been run.
2. **No deployed backend.** The live app remains frontend-only. Server mode is a local capability, not a production capability.
3. **No frontend authentication.** `RoleContext` remains a UI toggle; no route guard.
4. **No server app-state contract.** The app snapshot remains local even in server mode.
5. **No claim-level evidence ledger.** The scanner is a guardrail, not traceability.
6. **No note provenance.** Notes are still component-state.
7. **No backend registry enforcement.** The static registry does not block an unregistered model.
8. **CI has not run on GitHub.** The workflow is unverified in the hosted environment.
9. **Bundle-size warning.** The production build still emits a chunk-size warning; this is not a T0 regression but remains a performance risk.

---

## 9. Gate status and decision

Per the original brief and the expanded directive:

- **T0 is complete** and verified locally. It was authorized by the checkpoint instruction.
- **T1 has not started.** No Evidence Ledger, note provenance, transition packet, registry enforcement, or external validation was implemented.
- **No merge, push, migration, or deployment** has been performed.
- **The 30-platform review is complete** with the access limitations in section 7.

### 9.1 Decision options

| Option | Meaning |
|---|---|
| **A** | Approve T1 foundation only: N-01, N-05, N-03, N-02, N-04; review again before the Evidence Ledger |
| **B** | Approve N-01 through N-06 (foundation plus the Evidence Ledger) |
| **C** | Approve the research but request changes to scope, problem, or priority |
| **D** | Reject T1; keep the project at the verified T0 baseline |

**Gate state: T1 CLOSED — awaiting explicit approval.**
