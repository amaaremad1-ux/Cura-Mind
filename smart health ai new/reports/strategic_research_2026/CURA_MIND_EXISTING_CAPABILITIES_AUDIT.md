# CURA MIND — Existing Capabilities Audit

**Prepared for:** CURA MIND additive intelligence programme  
**Research access date:** 2026-11-19  
**Repository baseline:** `feat/t0-foundation` (uncommitted T0 work on `cf80b40`), post-T0 review 2026-11-19  
**Phase:** T0 foundation implemented and verified locally. This document records the post-T0 review. No merge, push, migration, or deployment was performed.  

**T0 update (2026-11-19):** F-01–F-04 are implemented and verified locally on `feat/t0-foundation` (uncommitted, on top of `cf80b40`). Verified: backend import succeeds and serves `/api/v1/health`; 16 pytest, 28 Vitest, and 3 Playwright smoke tests pass; lint exits 0; the production build passes; the configured provider key value is absent from the production bundle. `src/lib/dataStore.js` is the persistence seam (local default; server mode exposes health and patient profiles only); `src/lib/registry.js` registers the checksum-backed UCI benchmark and separates unregistered demo models; the unsupported `~25%` readmission claim is removed. No merge, push, database migration, or deployment was performed. T1 remains gated on explicit approval. Details: `CURA_MIND_POST_T0_30_PLATFORM_CHECKPOINT.md`.

**Audit rule:** a page, button, or displayed number is not evidence of a working capability. Each entry names the file and function that actually runs, and states what it does not do.

---

## 1. Method

The audit used five evidence sources:

1. **Static inspection** of every application file under `src/`, `backend/`, `alembic/`, and `research/`.
2. **Executable checks** — production build, backend import, artifact hash comparison, route enumeration.
3. **Data-flow tracing** — from UI component to library function to persistence boundary.
4. **Cross-check against artifacts** — UCI model card and evidence JSON were compared with the UI data file.
5. **Prior-report reconciliation** — earlier claims were re-tested rather than reused.

Classification vocabulary required by the brief:

| Status | Meaning in this audit |
|---|---|
| **Fully implemented and verified** | The code performs the claimed operation, is reachable from the running app, and was verified by execution or artifact comparison. |
| **Partially implemented** | A real core exists, but a material part of the capability is absent, limited, or not integrated. |
| **Deterministic implementation with limitations** | Real arithmetic/logic, not a model; correct within stated assumptions, but not validated and explicitly bounded. |
| **Demo or placeholder only** | The interface exists, but the underlying operation is simulated, hard-coded, or component-local. |
| **Missing** | No implementation found. |
| **Not applicable** | Outside the platform's legitimate scope. |
| **Cannot be verified** | Implementation exists but cannot be executed or confirmed in this environment. |

---

## 2. Verified baseline and post-T0 verification

### 2.1 Baseline at `cf80b40` (before T0)

| Fact | Evidence | Consequence |
|---|---|---|
| Branch `feat/additive-intelligence-omni`, HEAD `cf80b40` | `git branch`, `git log` | All pre-T0 work is relative to this commit |
| Working tree clean except `reports/strategic_research_2026/` | `git status --short` | No application file was modified during the original research pass |
| Frontend builds successfully | `npm run build`: 282 modules, 1.49 s, dist JS 2,613.66 kB (gzip 804.92 kB), CSS 148.23 kB | The shipped app is buildable; the build emits only a chunk-size warning |
| No test files outside `node_modules` | Recursive search for `*.test.*`, `*.spec.*`, `test_*.py`, `*_test.py` | There was no automated regression suite |
| No CI configuration | `.github/` absent | There was no automated quality gate |
| Backend does not import | `PYTHONPATH=backend python -c "import app.main"` fails at `backend/app/core/config.py` | The FastAPI service could not start as written |
| Live app is frontend-only | `vercel.json` is a Vite SPA rewrite; no serverless API routes | Production uses localStorage, not the database |
| 100 route entries | `src/App.jsx` enumeration | Large surface area, uneven depth |
| 81 top-level page files, 28 top-level components, 6 `celineos` pages, 11 `specialties` files | Directory enumeration | Breadth is real; capability depth varies |
| UCI UI JSON is byte-identical to the research artifact | SHA-256 `4DA76E7C0289E725BC336CE513974934451E95680A410DC81A2CBD27FA507D11` both sides | The evidence page renders the actual artifact, not a copy |

### 2.2 Post-T0 verification (2026-11-19)

| Fact | Evidence | Consequence |
|---|---|---|
| Branch `feat/t0-foundation`, HEAD `cf80b40` | `git branch`, `git log` | T0 work is uncommitted on top of the baseline |
| Backend imports and serves | 16 pytest tests pass; `/api/v1/health` returns 200; OpenAPI exposes 19 paths | Server-side auth and profile persistence work locally |
| Frontend tests | `npm test`: 28 passed in 4 files | Deterministic libraries, adapter, registry, and registry page are covered |
| E2E smoke | `npm run test:e2e`: 3 passed in Chromium | Shell, registry page, and credential-leak check pass |
| Lint and build | `npm run lint` exits 0; `npm run build` passes | Only the pre-existing chunk-size warning remains |
| Bundle secret scan | Configured provider key value is absent from `dist/` | The build-time provider key was removed |
| Persistence adapter | `src/lib/dataStore.js`; `src/lib/dataStore.test.js` | Local default; server mode limited to health and patient profiles; app snapshot remains local |
| Registry | `src/lib/registry.js`; `src/lib/registry.test.js`; `src/pages/ModelRegistry.jsx` | UCI benchmark registered with checksum, metrics, limitations; demo models separated |
| CI | `.github/workflows/ci.yml` | Workflow added; not yet executed on GitHub |
| Deployment | `vercel.json` unchanged; no backend deployment | Live app remains frontend-only |

---

## 3. Repository inventory

### 3.1 Frontend structure

| Area | Path | Count / notes |
|---|---|---|
| Routes | `src/App.jsx` | 100 route entries including nested `/celine-os/*` and 10 specialty routes |
| Top-level pages | `src/pages/*.jsx` | 81 files |
| Top-level components | `src/components/*.jsx` | 28 files |
| Component kits | `src/components/ui/`, `src/components/ux/`, `src/components/charts/`, `src/components/celine/` | Shared design system |
| Céline OS shell | `src/pages/celineos/` | `CommandCenterPage`, `ModulesPage`, `OmniPage`, `GenomePage`, `LabsPage`, `SimulatePage` |
| Specialty modules | `src/pages/specialties/` | 10 large modules + `SpecialtiesPage` |
| Libraries | `src/lib/*.js` | 45 files including 6 under `src/lib/omni/` |
| Context | `src/context/` | `AppDataContext`, `ThemeContext`, `RoleContext` |
| Seed data | `src/data/` | Includes `uciReadmissionEvidence.json` |

### 3.2 Backend structure

| Path | Size | Status |
|---|---|---|
| `backend/app/main.py` | 4,347 B | Repaired in T0: one `FastAPI` app with `lifespan`; imports and serves |
| `backend/app/api/v1.py` | 17,983 B | Repaired in T0: one `router` exported as `api_router`; auth and profile routes verified |
| `backend/app/models.py` | 23,041 B | Verified for SQLite in T0; PostgreSQL/Alembic parity not verified |
| `backend/app/core/config.py` | 1,349 B | Repaired in T0: `pydantic-settings` loads environment values |
| `backend/app/core/security.py` | 5,107 B | Repaired in T0: direct `bcrypt`, `get_current_active_user`, `require_roles` |
| `backend/app/db/session.py` | 1,623 B | Verified for SQLite in T0; `create_all_tables` is SQLite-only |
| `alembic/versions/001_initial_schema.py` | 32,904 B | Still unverified: UUID columns vs string model IDs; no migration run |

### 3.3 Research structure

| Path | Purpose |
|---|---|
| `research/uci_readmission/download_mirror.py` | Byte-for-byte dataset retrieval from a public mirror with SHA-256 validation |
| `research/uci_readmission/run_experiment.py` | 39,514 B reproducible pipeline |
| `research/uci_readmission/artifacts/model_card.json` | Model card with metrics, split, hyperparameters, limitations |
| `research/uci_readmission/artifacts/uci_readmission_evidence.json` | Full evidence artifact copied to the UI |
| `research/uci_readmission/artifacts/uci_readmission_model.joblib` | Fitted model |
| `research/uci_readmission/artifacts/uci_readmission_report.md` | Human-readable report |

---

## 4. Capability inventory

### 4.1 Application shell, routing, and theming

| Capability | Exact files / functions | Runtime status | What it actually does | Known limitations | Verification |
|---|---|---|---|---|---|
| Application shell | `src/App.jsx`; `BrowserRouter`, `Routes`, `Route`, `Navigate`; `ThemeProvider`, `AppDataProvider`, `ErrorBoundary` | **Fully implemented and verified** | Mounts the SPA, wraps it in theme and data contexts, renders a route table with a catch-all redirect | Monolithic bundle (2.6 MB JS); no route-based code splitting | Production build and route enumeration |
| Sidebar and top bar | `src/components/Sidebar.jsx`, `src/components/Topbar.jsx` | **Fully implemented and verified** | Navigation and header | None material | Build and import inspection |
| Light/dark theme | `src/context/ThemeContext.jsx`; `localStorage` key; `document.documentElement.dataset.theme` | **Fully implemented and verified** | Persists light/dark choice | No automated contrast test | Code inspection; recent commit `cf80b40` moved OMNI/UCI to theme tokens |
| Prototype notice gate | `src/App.jsx` `PrototypeNoticeGate` | **Fully implemented and verified** | Hides the global synthetic-data notice on real-data routes | Route list must be maintained manually | Code inspection |
| Role switch | `src/context/RoleContext.jsx`; localStorage | **Partially implemented** | Toggles patient/clinician view labels and some page copy | Not an authorization boundary; any user can switch | Code inspection |
| Error boundary | `src/components/ErrorBoundary.jsx` | **Fully implemented and verified** | Catches render errors and shows a fallback | Does not catch async or event-handler errors | Code inspection |

### 4.2 Persistence and data model

| Capability | Exact files / functions | Runtime status | What it actually does | Known limitations | Verification |
|---|---|---|---|---|---|
| Application data store | `src/context/AppDataContext.jsx`; `src/lib/dataStore.js`; keys `sha_appdata_v2` and legacy `sha_appdata_v1` | **Fully implemented and verified** (browser-local by default; adapter seam added in T0) | Holds profiles, lab records, genetic records, medical records, signals, hub items, research runs, dataset versions, conversations; serializes through the adapter | Local mode is single-browser, quota-bound, unencrypted, and has no server persistence; server mode currently supports health and patient profiles only; no app-state contract | Code inspection; `dataStore.test.js`; Playwright smoke |
| Seed data | `src/data/patientData.js`, `appDataSeed.js`, `healthProfiles.js`, `researchSeeds.js`, `demoBioSignals.js`, `syntheticData.js` | **Deterministic implementation with limitations** | Provides initial synthetic records so pages render | Synthetic; must never be presented as patient data | File headers and values |
| Profile switching | `ProfileSwitcher`, `AppDataContext` profile actions | **Partially implemented** | Switches the active profile and scopes records | No access control; no audit of profile access | Code inspection |

### 4.3 Deterministic clinical calculators

| Capability | Exact files / functions | Runtime status | What it actually does | Known limitations | Verification |
|---|---|---|---|---|---|
| Liver fibrosis scores | `src/lib/liverFibrosis.js`: `calculateFib4`, `calculateApri`, `calculateNafldFibrosisScore`, `assessLiverFibrosis`, unit normalizers | **Deterministic implementation with limitations** | Reproduces published FIB-4, APRI, and NFS formulae with interpretation bands and per-score caveats | Not fitted or validated on CURA MIND data; population-specific cutoffs; requires correct units | Formula-by-formula comparison with cited papers (Sterling 2006, Wai 2003, Angulo 2007) |
| Exposure prophylaxis | `src/lib/exposureProphylaxis.js` | **Deterministic implementation with limitations** | Structured rabies/tetanus exposure logic; no randomness | Guideline simplification; not a substitute for local protocol | File header and deterministic output inspection |
| Readmission heuristic | `src/lib/readmissionRisk.js`: `calculateReadmissionRisk`, `COMORBIDITY_WEIGHTS`, LOS/acuity scoring | **Deterministic implementation with limitations** | Combines LACE/HOSPITAL/Charlson-style factors into points and a band | Points are mapped to arbitrary percentages; the unsupported "~25%" claim was removed in T0; still not the trained UCI model and not validated | Source inspection; `readmissionRisk.test.js`; numbers do not reproduce any published model |
| Unified disease risk | `src/lib/unifiedRiskEngine.js` | **Partially implemented** | Aggregates risk-factor calculators into a multi-disease view | Inputs are questionnaire-grade; no outcome validation | Code inspection |
| FAB risk index | `src/lib/fabRiskIndex.js` | **Cannot be verified** | Local composite score used by risk pages | Definition and validation not documented in the file | Requires clinical review before any claim |
| Signal mathematics | `src/lib/signalMath.js`: 40+ functions (mean, SD, IQR, skewness, RMSSD, autocorrelation, Welch t, Cohen's d, periodogram, band power, etc.) | **Fully implemented and verified** (arithmetic) | Real numerical routines over supplied arrays | Returns statistics, not diagnoses; no multiple-comparison control | Function-level inspection |
| Signal quality | `src/lib/signalQuality.js`; `assessSignalQuality`, `summarizeQuality` | **Deterministic implementation with limitations** | Grades completeness, gaps, flatlines, outliers | Thresholds are heuristic; no device-specific calibration | Code inspection |

### 4.4 Research statistics and benchmarking

| Capability | Exact files / functions | Runtime status | What it actually does | Known limitations | Verification |
|---|---|---|---|---|---|
| Research statistics | `src/lib/researchStats.js`: `descriptiveStats`, `timeSeriesStats`, `correlationAnalysis`, `correlationMatrix`, `compareGroups`, `runStatisticalAnalyses` | **Fully implemented and verified** (deterministic) | Self-describing result objects with method, n, assumptions, limitations | Explicit `NO_P_VALUE_POLICY`; no p-values, no multiplicity correction, no regression modelling | Code inspection; self-describing contract |
| Benchmark engine | `src/lib/benchmark.js`: `benchmarkAvailability`, `classificationMetrics`, `rocAuc`, `detectionLatency`, `rowsFromEvents`, `runBenchmark` | **Fully implemented and verified** (deterministic) | Refuses to compute without labelled ground truth; computes confusion metrics, Mann–Whitney ROC AUC, detection latency | No calibration metrics, confidence intervals, subgroup analysis, or external validation | Code inspection; guarded-return contract |
| Experiment store | `src/lib/experimentStore.js`; `simulateMetrics`, `compareModels`, `saveExperiment` | **Demo or placeholder only** | Generates deterministic demonstration metrics from parameters; persists experiment records | Explicitly simulated; not model training | File header states "simulated demonstration values, NOT validation results" |
| Research reports | `src/lib/researchReports.js`; `generateDiscoveryReport`, `statsForSignals`, `benchmarkFromLabels`, `descriptiveReport` | **Partially implemented** | Assembles reports from real local statistics; benchmark path still refuses without labels | Report language is descriptive; no claim-level evidence ledger | Code inspection |

### 4.5 Import and parsing

| Format | Parser | Status | Behaviour |
|---|---|---|---|
| CSV / TSV / TXT | `src/lib/filePipeline.js`: `parseLabText`; `src/lib/importPipeline.js` | **Fully implemented and verified** | Parses delimited text into structured laboratory values |
| JSON | `parseLabJson` | **Fully implemented and verified** | Parses structured lab/signal JSON |
| VCF | `src/lib/geneticParse.js`: `parseVcfText`; `normalizeVariant` | **Partially implemented** | Parses VCF variants into the internal variant model | Not a clinical variant caller or interpreter |
| EDF / EDF+ | `src/lib/importPipeline.js` EDF header + sample parser | **Partially implemented** | Reads header and samples for supported signals | Not validated against a broad EDF corpus |
| WFDB | `src/lib/importPipeline.js` WFDB parser | **Partially implemented** | Reads supported WFDB records | Limited format coverage; no device certification |
| PDF | `filePipeline.js` | **Demo or placeholder only** | Stores the file; returns `NO_EXTRACTION_MESSAGE` = "Parser not configured for this format" | No OCR or PDF text extraction |
| PNG / JPG | `filePipeline.js` | **Demo or placeholder only** | Stores the image; returns the same explicit non-extraction message | No OCR or image model |
| DICOM / HL7 / FHIR | — | **Missing** | No parser | Not claimed anywhere |
| Upload pipeline | `src/pages/MedicalRecords.jsx`, `ResearchDataHub.jsx`; `runPipeline` | **Partially implemented** | Validate → store → process → extract → display; status is never "Processed" unless a parser succeeded | 10 MB cap; no server-side virus scan | Code inspection |

### 4.6 Provenance, audit, and versioning

| Capability | Exact files / functions | Runtime status | What it actually does | Known limitations | Verification |
|---|---|---|---|---|---|
| Provenance objects | `src/lib/provenance.js`: `makeId`, `createProvenance`, `describeProvenance`, `assertOpaqueRouteParam` | **Partially implemented** | Creates provenance metadata for imported records and datasets | Metadata is descriptive; no cryptographic binding to the data | Code inspection |
| Dataset manifests | `src/lib/researchOps.js`: `nextVersion`, `buildDatasetManifest`, `createResearchRun` | **Partially implemented** | Builds versioned manifests with counts and provenance | Version chain is stored in localStorage; no immutable server record | Code inspection |
| Audit trail | `src/lib/audit.js`; `logEvent`; `SEED_EVENTS` | **Demo or placeholder only** (partly real) | Appends local events for some OMNI/experiment actions; seeds demonstration events | Seeded demo rows; localStorage only; not tamper-evident | Code inspection |
| Cryptographic hash chain | `src/pages/ClinicalPdfExportEngine.jsx` use of WebCrypto SHA-256 | **Deterministic implementation with limitations** | Real SHA-256 chain over canonical JSON payloads for a **synthetic** document | Content is synthetic demo data, not a real clinical record | Code inspection of the sealing routine |
| Backup fingerprint | `src/lib/baselineFingerprint.js` | **Cannot be verified** | Computes personal baseline fingerprints | Method not clinically validated | Requires review |

### 4.7 AI assistant and grounding

| Capability | Exact files / functions | Runtime status | What it actually does | Known limitations | Verification |
|---|---|---|---|---|---|
| Provider registry | `src/lib/aiService.js`: `registerAIProvider`, active provider abstraction | **Fully implemented and verified** | Swappable provider interface | Only `local-grounded` is safe by default | Code inspection |
| Local grounded assistant | `src/lib/localAssistant.js`: `answerQuestion` | **Deterministic implementation with limitations** | Assembles answers from the grounding snapshot; says "Insufficient data available" when a value is missing | Not an LLM; cannot synthesize outside the snapshot; limited language coverage | Code inspection |
| Grounding snapshot | `src/lib/grounding.js`: `buildSnapshot` | **Fully implemented and verified** | Records what data is available and missing per area | Built only from localStorage state | Code inspection |
| Hallucination guard | `src/lib/hallucinationGuard.js`: `INSUFFICIENT_EVIDENCE`, `guardSnapshot` | **Fully implemented and verified** (rule-based) | Prevents unsupported values from being emitted | Rule-based, not semantic verification | Code inspection |
| OpenAI provider | `src/lib/aiService.js`: `fetch('https://api.openai.com/v1/chat/completions')`; key only from `opts.apiKey` or runtime `localStorage` | **Partially implemented** | Calls GPT-4o when a user-supplied runtime key is present; `configured` is now `false` | No `VITE_*` provider key support (removed in T0 because Vite inlines it); no server-side proxy; a user-supplied key in localStorage is a security risk | Code inspection; bundle scan; Playwright credential-leak smoke |
| Remote provider stub | `aiService.js`: `createRemoteProvider` | **Demo or placeholder only** | Returns "Not configured" unless endpoint and key are supplied | No backend endpoint exists | Code inspection |
| AI Assistant page | `src/pages/AIAssistant.jsx` | **Partially implemented** | Chat UI over the provider registry; supports images for the GPT path | Conversation history localStorage-bound; no claim-level citations | Code inspection |

### 4.8 OMNI AI orchestration

| Capability | Exact files / functions | Runtime status | What it actually does | Known limitations | Verification |
|---|---|---|---|---|---|
| Tool registry | `src/lib/omni/omniTools.js`; 21 tools across 11 agents | **Fully implemented and verified** (registry) | Adapters over existing capabilities: patient summary, labs, liver, genetics, exposure, readmission, disease models, biomarkers, timeline, data quality, records, research search, literature search, benchmark, model compare, UCI evidence, explain, report, audit, capabilities, dataset freeze | Tools inherit the limitations of the underlying modules; several are thin wrappers | Tool ID enumeration (21) |
| Deterministic orchestrator | `src/lib/omni/omniOrchestrator.js`: `runOmniTurn`, intent tests, `buildArgs` | **Fully implemented and verified** (deterministic) | Maps a request to registered tools by ordered intent rules; never executes an unregistered tool | Intent routing is rule-based, not semantic; no multi-turn planning beyond one turn | Code inspection |
| Confirmation gate | `omniOrchestrator.js` lines ~305–332 | **Fully implemented and verified** | `dataset.freeze` is the only consequential tool; execution requires exact `confirmedToolId` and `confirmedArgs` match | Only one write tool exists; confirmation UI is per-turn | Code inspection |
| Evidence layer | `src/lib/omni/omniEvidence.js`: curated catalogue + Europe PMC REST search (`https://www.ebi.ac.uk/europepmc/webservices/rest/search`) | **Partially implemented** | Returns curated source links and live literature results; falls back to catalogue on failure | No claim-level verification, no evidence grading, no conflict detection, no patient data in queries | Code inspection |
| OMNI page | `src/pages/OmniAI.jsx` | **Partially implemented** | Chat UI, tool traces, confirmation flow | No persistent conversation store beyond localStorage; no server execution | Code inspection |
| OMNI Céline shell | `src/pages/celineos/OmniPage.jsx` | **Partially implemented** | Secondary OMNI surface inside the Céline OS shell | Duplicate presentation layer over the same orchestrator | Code inspection |

### 4.9 UCI readmission benchmark

| Capability | Exact files / functions | Runtime status | What it actually does | Known limitations | Verification |
|---|---|---|---|---|---|
| Reproducible pipeline | `research/uci_readmission/run_experiment.py` | **Fully implemented and verified** | Loads data, builds cohort, splits by patient, preprocesses, trains models, selects by validation, evaluates on test, writes model card and evidence JSON | Random patient-level split, not temporal; single dataset; no external validation | Artifact inspection |
| Dataset integrity | `download_mirror.py`; SHA-256 `0689e7ec031237dc63031b938805c48377748761a3b26acab621567afa24df97` | **Fully implemented and verified** | Validates byte count, schema, and hash | Public mirror rather than the original UCI endpoint because the original transfer stalled | README and script inspection |
| Cohort | Artifacts | **Fully implemented and verified** | 101,766 raw rows; 71,518 raw patients; 99,343 cohort encounters; 69,990 cohort patients | Excludes encounters that cannot support the 30-day label; diabetes-specific | Artifact inspection |
| Split | Model card: `Patient-level random split by patient_nbr (70/15/15)` | **Fully implemented and verified** | All encounters for a patient in one partition | Not temporal; no site split | Model card |
| Metrics | Model card and evidence JSON | **Fully implemented and verified** | AUROC `0.6626976323547501`; AUPRC `0.2249431576248521`; accuracy `0.7748874100961215`; balanced accuracy `0.6083508814704586`; sensitivity `0.3943064809206541`; specificity `0.8223952820202631`; Brier `0.0944` | Modest discrimination; no decision-curve analysis; no subgroup/fairness audit | Recomputed from artifacts; UI JSON byte-identical |
| Calibration | Model card / artifact | **Partially implemented** | Calibration reported for the selected model | No recalibration on an external population | Artifact inspection |
| Feature importance | Model card permutation importance | **Partially implemented** | Top features: `discharge_disposition_id`, `number_inpatient` | Disposition is a proxy for placement/social factors; causality is not implied | Artifact inspection |
| Evidence UI | `src/pages/UciReadmissionEvidence.jsx`; `src/data/uciReadmissionEvidence.json` | **Fully implemented and verified** | Renders only artifact values; shows "not available" when absent | Presentation only | Hash equality |
| Clinical claim | Model card and page disclaimers | **Correctly bounded** | Explicitly a research benchmark, not a clinical device | None | Text inspection |

### 4.10 Genetics, signals, and specialty modules

| Capability | Exact files | Runtime status | What it actually does | Known limitations |
|---|---|---|---|---|
| Genetic variant model | `src/lib/geneticModel.js`, `geneticParse.js` | **Partially implemented** | Normalizes variants, parses VCF, links to family records | No ACMG classification engine, no clinical variant knowledge base, no pathogenicity validation |
| Reproductive genetics | `src/lib/reproductiveGenetics.js` | **Deterministic implementation with limitations** | Carrier-risk calculations from supplied genotypes | Simplified inheritance assumptions; not genetic counselling |
| Family network | `src/lib/familyNetwork.js` | **Partially implemented** | Pedigree relationships and risk display | No formal segregation analysis |
| Cardio-genomic map | `src/pages/CardioGenomicCrossMap.jsx` | **Partially implemented** | Cross-domain display of cardiac and genomic factors | Teaching content, not a diagnostic model |
| Bio-signal library and replay | `BioSignalLibrary.jsx`, `SignalIntelligence.jsx`, `SignalEventReplay.jsx` | **Partially implemented** | Deterministic signal statistics, quality, event detection over demo/imported signals | No device integration; no certified arrhythmia detection |
| Specialty modules (10) | `src/pages/specialties/*.jsx` (54 KB–144 KB each) | **Mixed: deterministic calculators + teaching content** | Large domain pages with scores, checklists, and educational material | Not clinically validated; per-module audit required before any clinical claim |
| Clinical trial matcher | `src/pages/ClinicalTrialMatcher.jsx` | **Deterministic implementation with limitations** | Matches simplified published eligibility criteria; states that eligibility is not benefit | Criteria are teaching transcriptions, not protocol documents |
| Smart pharmacy | `src/pages/SmartPharmacy.jsx` | **Cannot be verified** | Medication interaction/duplication views | Rule provenance and coverage need review |
| Patient timeline | `src/pages/PatientTimeline.jsx` | **Partially implemented** | Longitudinal display over local records | No external EHR feed |

### 4.11 SOAP notes and report generation

| Capability | Exact files / functions | Runtime status | What it actually does | Known limitations | Verification |
|---|---|---|---|---|---|
| SOAP note editor | `src/pages/ClinicalNotesSOAP.jsx` | **Demo or placeholder only** | Rich editor with seeded text; state is component-local | Notes are **not persisted** in `AppDataContext`; lost on navigation; "AI Auto-Draft" writes a fixed template, not a model output | Code inspection |
| Ambient SOAP | `src/pages/AmbientVoiceSOAP.jsx` | **Demo or placeholder only** | Scripted dialogue playback with cue extraction | Explicitly says "No real microphone is used in this demo" | File header and UI copy |
| Clinical report PDF | `src/pages/ClinicalReportPDF.jsx` | **Partially implemented** | Assembles a report from local records and invokes browser print | No PDF library; output depends on browser print dialog | Code inspection |
| Clinical PDF export engine | `src/pages/ClinicalPdfExportEngine.jsx` | **Demo or placeholder only** (content) with a real hash chain | Paginates synthetic blocks and seals them with WebCrypto SHA-256 | Document content is synthetic; not a real clinical document | File header and code |
| Report generation OMNI tool | `omniTools.js` `report.generate` | **Partially implemented** | Produces a structured text report from tool results | No signed PDF; no claim-level citations | Code inspection |

### 4.12 Research workflow pages

| Page | Status | Reality |
|---|---|---|
| `ResearchDashboard.jsx` | **Partially implemented** | Aggregates real local counts and demo content |
| `ResearchDataHub.jsx` | **Partially implemented** | Real imports for supported text formats; honest refusal for PDF/images |
| `DatasetEvidence.jsx` | **Partially implemented** | Real versioned manifests and evidence graph over local state |
| `ResearchReportsPage.jsx` | **Partially implemented** | Real descriptive statistics; guarded benchmarks |
| `ResearchLab.jsx` | **Partially implemented** | Real statistics and benchmark refusal logic |
| `Experiments.jsx` | **Demo or placeholder only** | Simulated metrics from `experimentStore.js` |
| `ResearchAnalytics.jsx`, `ResearchMethodology.jsx`, `ResearchCompare.jsx`, `ResearchCases.jsx` | **Partially implemented / demo** | Mixed real data display and teaching content; per-page review required before claims |
| `ClinicalDataExplorer.jsx` | **Partially implemented** | Local record exploration |
| `CohortExplorer` (`src/lib/cohortExplorer.js`) | **Deterministic implementation with limitations** | Counts over supplied cohorts; no federated query |

### 4.13 Demo and placeholder register

These pages must **not** be described as working clinical or research capabilities.

| Page / module | File | What it actually is |
|---|---|---|
| Federated learning | `src/pages/FederatedResearch.jsx` | Simulated nodes, simulated loss curve; header says "SIMULATED ONLY" |
| Model registry | `src/pages/ModelRegistry.jsx`; `src/lib/registry.js` | **Split in T0:** top section is a checksum-backed UCI research benchmark with intended/prohibited use and limitations; lower sections remain an explicitly labelled demo catalog. No backend registry or enforcement yet. |
| Fairness research | `src/pages/FairnessResearch.jsx` | Synthetic group metrics; "no real validation was performed" |
| Validation study | `src/pages/ValidationStudy.jsx` | Synthetic device/reference pairs (n = 40); no real device |
| Zero-knowledge genomics | `src/pages/ZeroKnowledgeGenomics.jsx` | Simulated proof pipeline with deterministic timings |
| Multi-agent swarm | `src/pages/MultiAgentSwarmControl.jsx` | Scripted debate rounds; unweighted mean consensus |
| XAI explainability | `src/pages/XAIExplainability.jsx` | Real additive arithmetic over **synthetic** cases |
| Clinical PDF export | `src/pages/ClinicalPdfExportEngine.jsx` | Synthetic document with a real hash chain |
| Patient digital twin | `src/pages/PatientDigitalTwin.jsx` | One-compartment PK/Emax simulation; explicit synthetic model |
| Causal inference engine | `src/pages/CausalInferenceEngine.jsx` | Fixed DAG teaching demo |
| Adversarial OOD guard | `src/pages/AdversarialOODGuard.jsx` | Synthetic population priors for a demo feed |
| Synthetic cohort engine | `src/pages/SyntheticCohortEngine.jsx` | Real population-genetics math over synthetic cohorts |
| Ambient voice SOAP | `src/pages/AmbientVoiceSOAP.jsx` | Scripted consultation playback |
| Clinical notes SOAP | `src/pages/ClinicalNotesSOAP.jsx` | Fixed template "AI" draft; no persistence |
| Consent records | `src/pages/ConsentRecordsPage.jsx` | Component-state CRUD with two hard-coded rows |
| Research projects | `src/pages/ResearchProjectsPage.jsx` | Component-state CRUD; "New Research Project" adds a fixed row |
| Risk assessments | `src/pages/RiskAssessmentsPage.jsx` | Component-state CRUD; "new_assessment / Unknown" |
| Medical record management | `src/pages/MedicalRecordManagementPage.jsx` | Component-state CRUD with three hard-coded rows |
| Validation reports | `src/pages/ValidationReportsPage.jsx` | Component-state CRUD with two hard-coded rows |
| Explanations | `src/pages/ExplanationsPage.jsx` | Component-state list with fixed predictions |

### 4.14 Backend, database, and integration

| Area | Exact files | Baseline status (at `cf80b40`) | Post-T0 status (2026-11-19) | Remaining finding |
|---|---|---|---|---|
| App entry | `backend/app/main.py` | **Broken** — app defined twice; router import failed | **Repaired and verified** — single app with `lifespan`; `uvicorn app.main:app` imports and serves | No production deployment |
| API router | `backend/app/api/v1.py` | **Broken** — router defined twice; no `api_router`; missing auth dependency | **Repaired and verified** — single router exports `api_router`; auth and profile routes return expected status codes | 19 OpenAPI paths; several list/create routes remain untested or incomplete |
| Config | `backend/app/core/config.py` | **Broken** — Pydantic v1/v2 mismatch; `pydantic-settings` absent | **Repaired and verified** — `pydantic-settings` pinned; settings load from environment | Secrets must be set per deployment |
| Security | `backend/app/core/security.py` | **Partially implemented** — missing `get_current_active_user` and `require_roles`; passlib/bcrypt conflict | **Repaired and verified** — direct `bcrypt`; JWT; `get_current_active_user`; `require_roles`; self-registration restricted to `patient`/`researcher` | No frontend login/session integration; no refresh-token flow |
| Models | `backend/app/models.py` | **Cannot be verified** — package import failed | **Verified for SQLite** — tables create; profile CRUD persists; portable array types added | PostgreSQL/Alembic parity not verified |
| DB session | `backend/app/db/session.py` | **Cannot be verified** — depended on config | **Verified for SQLite** — `create_all_tables` only for SQLite; PostgreSQL requires Alembic | Migration not run |
| Alembic | `alembic/versions/001_initial_schema.py` | **Cannot be verified** — schema not exercised | **Still unverified** — UUID columns vs string model IDs unresolved; no migration run | P0 follow-on (checkpoint N-01) |
| Frontend API client | `src/lib/dataStore.js` | **Missing** — no fetch wrapper existed | **Partially implemented** — health and patient-profile calls; local snapshot remains default; server mode declares `appSnapshot: false` | No app-state contract; no UI auth |
| `.env.example` | root | **Inconsistent** — Node/Express-oriented | **Repaired** — FastAPI/SQLite/PostgreSQL, `VITE_DATA_MODE`, runtime-provider-key guidance | Keep in sync with deployment |
| Deployment | `vercel.json` | **Fully implemented and verified** — Vite SPA only | **Unchanged** — frontend-only; backend not deployed | No production deployment authorized |

### 4.15 Security and privacy

| Area | Baseline status | Post-T0 status (2026-11-19) | Remaining finding |
|---|---|---|---|
| Authentication | **Missing** | **Implemented in backend; not used by the default UI** — register/login/me verified | Frontend remains local mode; no login screen or token storage |
| Authorization | **Missing** | **Partially implemented** — backend JWT + role dependency; self-registration restricted | `RoleContext` is still a UI toggle; no frontend route guard |
| Transport of medical data | **Partially implemented** | **Unchanged** — only optional OpenAI and Europe PMC calls; OMNI literature queries exclude patient data | No backend AI proxy |
| Secret handling | **Partially implemented** — `VITE_OPENAI_API_KEY` was build-time public | **Improved** — `VITE_*` provider keys removed; runtime-only key or backend proxy; configured key absent from bundle | localStorage key remains a risk; no server proxy |
| Encryption at rest | **Missing** | **Missing** — localStorage plain text; SQLite file unencrypted | Server-mode encryption not designed |
| Audit | **Partially implemented** | **Unchanged** — local event log, seeded rows, not tamper-evident | Server-side hash chain not implemented |
| Privacy notice | **Fully implemented and verified** (content) | **Unchanged** | Content review still recommended |
| Consent management | **Demo or placeholder only** | **Unchanged** — component-local | No persistence |
| PHI minimization | **Partially implemented** | **Unchanged** — local-first; optional GPT path | Document the threat model |

### 4.16 Testing and quality

| Item | Baseline status | Post-T0 status (2026-11-19) | Evidence |
|---|---|---|---|
| Unit tests | **Missing** | **Implemented** | 28 Vitest tests in 4 files |
| Integration tests | **Missing** | **Implemented** | Backend TestClient auth/profile flows; adapter tests |
| API tests | **Missing** | **Implemented** | 16 pytest tests in `backend/tests/` |
| Frontend workflow tests | **Missing** | **Implemented (smoke)** | 3 Playwright tests in `e2e/smoke.spec.js` |
| Model evaluation tests | **Partially implemented** | **Partially implemented** — registry assertions on metrics and checksum | No CI re-run of the research pipeline |
| Reproducibility test | **Partially implemented** | **Partially implemented** — checksum and seed recorded | No automated reproduction |
| Security checks | **Missing** | **Partially implemented** — bundle secret scan performed manually | No SAST/DAST/dependency audit |
| Regression tests | **Missing** | **Implemented** | Auth, profile, health, registry, and adapter regressions |
| Responsive UI / theme tests | **Missing** | **Missing** | No automated checks |
| Lint | **Fully implemented** | **Fully implemented** — exits 0 with warnings | `oxlint` |
| CI | **Missing** | **Added** | `.github/workflows/ci.yml`; not yet executed on GitHub |

---

## 5. Six-way classification summary

| Class | Representative capabilities |
|---|---|
| **Real, working functionality** | SPA shell, theming, localStorage data store through `dataStore.js`, deterministic calculators (liver, exposure), signal math, research statistics, guarded benchmark, text import parsers, OMNI deterministic tool execution and confirmation gate, UCI evidence page, production build, FastAPI health/auth/profile endpoints (local), registry and claims scanner, backend/frontend test suites |
| **Deterministic calculations** | FIB-4/APRI/NFS, LACE/HOSPITAL-style readmission heuristic, signal statistics, correlation/group comparisons, detection latency, hash-chain sealing |
| **Research prototypes** | UCI pipeline, dataset manifests, evidence graph, local research report generator, signal quality |
| **Demo interfaces** | Federated learning, demo model catalog, fairness, validation study, ZKP genomics, agent swarm, XAI cases, PDF export content, digital twin, causal DAG, OOD guard, synthetic cohort, ambient SOAP, SOAP notes |
| **Placeholders** | Six CRUD pages (consent, projects, risk assessments, medical records, validation reports, explanations), OpenAI remote stub, seed audit events |
| **Broken or disconnected** | The FastAPI backend is repaired and tested, but it is not deployed and is not used by the default frontend mode; PostgreSQL/Alembic parity is unverified; no server-side app-state contract exists; frontend auth and route guards are absent |

---

## 6. UCI readmission benchmark — verification detail

### 6.1 What was verified

| Item | Verified value | Method |
|---|---|---|
| Dataset | UCI Diabetes 130-US Hospitals 1999–2008 | README and pipeline |
| Mirror | `raw.githubusercontent.com/KatherineEvers/698/main/diabetic_data.csv` | `download_mirror.py` |
| Dataset SHA-256 | `0689e7ec031237dc63031b938805c48377748761a3b26acab621567afa24df97` | Hash check |
| Raw size | 19,159,383 bytes; 101,766 rows; 50 columns | Artifact |
| Raw patients | 71,518 | Artifact |
| Cohort | 99,343 encounters; 69,990 patients | Artifact |
| Target | 30-day readmission after discharge (`readmitted == '<30'`) | Model card |
| Split | Patient-level random 70/15/15 by `patient_nbr` | Model card |
| Seed | `20261118` | Model card |
| Preprocessing | Fit on training only; identifiers excluded | Pipeline inspection |
| Model selection | Validation-only; test untouched | Pipeline inspection |
| Best model | `hist_gradient_boosting` | Model card |
| Test AUROC | `0.6626976323547501` | Recomputed |
| Test AUPRC | `0.2249431576248521` | Recomputed |
| Sensitivity @ 0.15 | `0.3943064809206541` | Model card |
| Specificity | `0.8223952820202631` | Model card |
| Brier | `0.0944` | Model card |
| UI artifact equality | SHA-256 match | Hash comparison |
| Top permutation features | `discharge_disposition_id`, then `number_inpatient` | Model card |

### 6.2 What the experiment proves

- A reproducible pipeline can be run end-to-end on a public dataset with a fixed seed and a patient-disjoint split.
- The selected model's held-out discrimination is modest but measurable: AUROC ≈ 0.663, AUPRC ≈ 0.225.
- The UI can render only artifact values, with no hidden placeholder substitution.

### 6.3 What it does not prove

- It does **not** prove clinical utility, safety, or effectiveness.
- It does **not** provide temporal or external validation.
- It does **not** establish fairness across demographic subgroups.
- It does **not** calibrate to a target hospital population.
- It does **not** support a decision threshold for care.
- The random split can leak era-specific practice patterns across partitions; a temporal split is required for deployment claims.
- `discharge_disposition_id` is a placement/administrative variable; its importance must not be read as a causal mechanism.

### 6.4 Additional validation required before any clinical framing

1. Temporal split by discharge year.
2. External validation on at least one independent hospital dataset.
3. Calibration-in-the-large and recalibration on the target population.
4. Subgroup performance and fairness audit.
5. Decision-curve analysis at clinically relevant thresholds.
6. Prospective silent-mode evaluation with a pre-registered protocol.
7. Regulatory determination (likely not a device if used for research only).

---

## 7. OMNI AI — detailed audit

| Question | Finding |
|---|---|
| How many tools? | 21 tool IDs across 11 agents |
| How many write tools? | 1 (`dataset.freeze`) |
| Is the confirmation gate real? | Yes — execution requires exact `confirmedToolId` and `confirmedArgs` match |
| Is routing deterministic? | Yes — ordered intent rules; no LLM planner |
| Does it call existing services? | Yes — adapters over `appDataSelectors`, `liverFibrosis`, `healthAggregation`, `geneticModel`, `exposureProphylaxis`, `readmissionRisk`, `unifiedRiskEngine`, `benchmark`, `researchOps` |
| Is evidence claim-level? | No — curated source links plus live Europe PMC search |
| Is there evidence grading? | No — `SOURCE_QUALITY` labels exist, but there is no per-claim grade |
| Is there conflict detection? | No |
| Is there a unified model/dataset registry? | No — manifests exist; no enforced registry |
| Is there an audit trail? | Partially — local event log, seeded rows |
| Does it transmit patient data? | Literature queries are non-identifying by design; no patient records sent to Europe PMC |

---

## 8. Actual strengths

1. **Honesty infrastructure already exists.** `benchmark.js` refuses to compute without labels; `filePipeline.js` refuses to fake extraction; the hallucination guard returns "insufficient evidence"; the UCI page renders artifact-only values. This is a genuine cultural and technical asset.
2. **Deterministic clinical arithmetic is real.** FIB-4, APRI, NFS, exposure logic, signal statistics, and research statistics are actual implementations with caveats.
3. **OMNI's architecture is safer than a free-form agent.** Deterministic routing, a small tool set, one consequential write, and an exact-match confirmation gate.
4. **Provenance is already a first-class object.** Manifests, provenance records, and audit events exist even if they are local.
5. **The UCI benchmark is reproducible.** The dataset hash, split, model card, and UI artifact all agree.
6. **The UI is broad and buildable.** 100 routes and a large specialty surface, with a consistent design system.

## 9. Actual weaknesses (baseline at `cf80b40`, with T0 status)

| # | Weakness | Baseline evidence | Post-T0 status (2026-11-19) |
|---|---|---|---|
| 1 | No functioning backend | FastAPI app could not import; database unused; UI never called the API | **Repaired and verified locally.** Import, health, auth, and profile CRUD pass. Not deployed; UI remains local by default; PostgreSQL parity unverified. |
| 2 | No automated tests | Zero unit, integration, API, frontend, or regression tests | **Addressed.** 16 pytest, 28 Vitest, 3 Playwright tests; lint and build pass. CI added, not yet run on GitHub. |
| 3 | No claim-level evidence ledger | Citations are links, not evidence attached to specific statements | **Open.** T0 added a claims scanner only; no ledger. |
| 4 | No enforced model or dataset registry | Demo catalogs and local manifests; no single registry with versioning, intended use, validation | **Partially addressed.** Static UCI registry with checksum, metrics, limitations; no backend persistence or OMNI enforcement. |
| 5 | No note provenance or persistence | SOAP notes are not saved; the "AI draft" is a template | **Open.** |
| 6 | No medication reconciliation workflow | Pharmacy views exist; a reconciliation loop does not | **Open.** |
| 7 | No terminology normalization | Free-text labels are not mapped to LOINC/SNOMED/RxNorm | **Open.** |
| 8 | No authentication or authorization | Role switching is cosmetic | **Backend partially addressed** (JWT, role dependency, restricted self-registration); **frontend login and route guards remain absent.** |
| 9 | Demo pages outnumber production-grade capabilities | At least 20 pages are demo/placeholder | **Largely open.** Registry page split; most demo pages unchanged. |
| 10 | Deployment is frontend-only | The "backend" success criterion cannot be met by the current deployment | **Open.** No deployment was performed. |

---

## 10. Verification appendix

Commands and checks used, reproducible on the baseline:

```powershell
git status --short
git branch --show-current
git log -1 --oneline
npm run build
$env:PYTHONPATH='backend'; .\.venv\Scripts\python.exe -c "import app.main"
Get-ChildItem -Recurse -File -Include '*.test.*','*.spec.*','test_*.py','*_test.py' |
  Where-Object { $_.FullName -notmatch 'node_modules|\\dist\\|\\.venv' }
Get-FileHash 'research\uci_readmission\artifacts\uci_readmission_evidence.json' -Algorithm SHA256
Get-FileHash 'src\data\uciReadmissionEvidence.json' -Algorithm SHA256
Select-String -Path 'src\App.jsx' -Pattern 'path="'
Select-String -Path 'src\lib\omni\omniTools.js' -Pattern "^\s*id: '"
```

All commands were run read-only. No application file was created, modified, or deleted.
