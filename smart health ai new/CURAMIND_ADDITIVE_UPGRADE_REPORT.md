# CURA MIND — Additive Upgrade Report

**Document:** `CURAMIND_ADDITIVE_UPGRADE_REPORT.md`  
**Date:** 19 November 2026  
**Status:** Implementation and verification complete. **Not deployed.**  
**Branch:** `feat/additive-intelligence-omni`  
**Baseline:** `main` @ `811e94d`  
**Implementation commits:** `2bd1fa9` (feature), `cb94a20` (artifact provenance refresh)  
**Scope:** Additive intelligence, OMNI AI orchestration, real research evidence, 30-platform competitive audit, blue-ocean strategy, business model, and competition package.

> **Deployment gate:** No production deployment, database migration, infrastructure change, or release has been performed. Deployment requires explicit approval (Section 13).

---

## Executive summary

The upgrade adds two working capabilities and a complete strategy package **without rebuilding or redesigning the existing application**:

1. **OMNI AI** at `/omni-ai` — a deterministic orchestrator over **21 registered tools across 11 agent roles**. Every tool adapts an existing CURA MIND engine, selector, artifact, or application-state function. OMNI validates inputs, uses the active profile context, redacts identifiers, returns a structured evidence envelope, links to the owning module, and writes an audit event. It is read-only by default; the single write tool (`dataset.freeze`) requires explicit confirmation. It has no SQL, shell, or arbitrary-code execution path.
2. **A real UCI 30-day readmission benchmark** at `/uci-readmission-evidence`, backed by `research/uci_readmission/`. The experiment uses a patient-disjoint split, training-only preprocessing, validation-only calibration, 500 bootstrap resamples, a model card, and a full provenance artifact. The page renders metrics only when the artifact says `complete`.

**Measured held-out result:** histogram gradient boosting achieved **AUROC 0.6627 (95% CI 0.6476–0.6767)** and **AUPRC 0.2249 (0.2083–0.2432)** on 14,877 patient-disjoint test encounters (1,651 positives). At the validation-selected threshold of 0.15, sensitivity was **39.4%** and specificity **82.2%** — a deliberately reported weakness, not a clinical claim.

| Area | Result |
|---|---|
| Existing application | Preserved. Only 4 existing tracked files modified, all additive (+25 lines, 0 deletions). |
| Existing routes/APIs | No route, API, database schema, integration, or workflow renamed or deleted. Two routes and two nav entries added. |
| OMNI | 11 agents, 21 tools (20 read, 1 write), evidence envelope, confirmation gate, audit trail, identifier redaction. |
| UCI evidence | 101,766 raw encounters → 99,343 analysis encounters; patient-disjoint 70/15/15; real held-out metrics; model card and SHA-256. |
| Competitive research | 30 named platforms audited in 4 documents; no invented prices or market sizes. |
| Strategy/business | 4 blue-ocean documents, 5 business documents, 10 competition documents. |
| Verification | Build passes; full lint exits 0 (warnings only); 8 preserved routes and all tested OMNI flows render with zero console errors. |
| Deployment | **None. Awaiting explicit approval.** |

---

## 1. Directive coverage

| Requirement | Status | Evidence |
|---|---|---|
| Add intelligence without rebuilding or redesigning | Complete | Isolated `/omni-ai`; existing UI/theme/routes preserved |
| Safe branch/checkpoint and baseline tests | Complete | Branch from `811e94d`; baseline build recorded |
| 30-platform competitive audit | Complete | `reports/competitive_audit/` (4 documents) |
| Blue-ocean strategy | Complete | `reports/blue_ocean/` (4 documents) |
| Business model | Complete | `reports/business/` (5 documents) |
| Competition package | Complete | `competition/` (10 documents) |
| Central OMNI AI orchestrator | Complete | `/omni-ai`, `src/lib/omni/` |
| Execute existing functions, not duplicate them | Complete | 21 adapters over existing engines |
| Validate inputs and check authorization context | Complete | Tool validators; active-profile context; no privilege elevation |
| Explain results, show evidence/sources, link modules | Complete | Uniform evidence envelope and module links |
| Generate reports | Complete | `report.generate`; 6,163-byte Markdown export verified |
| Read-only by default; confirmation for consequences | Complete | 20 read tools; `dataset.freeze` gated |
| Never execute arbitrary SQL/shell; never expose identifiers | Complete | Execution-pattern guard, redaction, no code path |
| Evidence provenance and dataset/model version tracking | Complete | SHA-256, git commit, hyperparameters, seed, environment |
| Reproducible inference | Complete | Pipeline script, requirements, artifact, model card |
| Timelines, multimodal linking, explainability, quality, benchmarking | Complete where genuinely missing; otherwise adapted | Existing timeline/quality/benchmark reused; UCI benchmark and provenance added |
| Final additive-upgrade report | Complete | This document |
| No deployment without approval | Honored | Section 13 |

---

## 2. Preservation status

### 2.1 Baseline and branch

- Protected baseline: `main` at **`811e94d`** (`Add Tailwind packages to lockfile`).
- Work branch: **`feat/additive-intelligence-omni`**.
- Feature commit: **`2bd1fa9`** — 41 files, 8,867 insertions.
- Provenance refresh: **`cb94a20`** — 4 generated artifact files, +8/−8; all metrics unchanged.
- Working tree was clean before this report. This report is the only pending addition.

The baseline build was recorded before feature work: **275 Rollup modules**, JavaScript bundle **2,500.16 kB**, CSS **145.64 kB**.

### 2.2 Change surface

Only four pre-existing tracked files were modified. Every change is additive:

| File | Change | Why |
|---|---|---|
| `.gitignore` | +10 lines | Ignore raw/interim/processed research data and model binaries; keep metrics/provenance JSON tracked |
| `src/App.jsx` | +5 lines | Add two routes; exclude the UCI evidence page from the global synthetic-data notice |
| `src/data/navigation.js` | +2 lines | Add nav entries for OMNI and UCI evidence |
| `vite.config.js` | +8 lines | Exclude `research/**` from the dev watcher to avoid Windows file locks during Python runs |

No existing line was deleted in these files. No existing route, page, API, database schema, data model, integration, workflow, or deployment configuration was renamed or removed. The existing `AIAssistant`, Celine OS `OmniPage`, specialty modules, and all clinical engines are untouched.

The UCI page is excluded from the global synthetic-data notice because it presents a real public dataset. It retains its own medical disclaimer, which is why a research-use notice is still visible on that page.

### 2.3 Routes added

| Route | Page | Purpose |
|---|---|---|
| `/omni-ai` | `src/pages/OmniAI.jsx` | Isolated OMNI console |
| `/uci-readmission-evidence` | `src/pages/UciReadmissionEvidence.jsx` | Artifact-backed UCI benchmark |

No existing route was changed. The two new routes are additive entries in the existing router.

### 2.4 Build comparison

| Metric | Baseline `811e94d` | Final `cb94a20` |
|---|---|---|
| Rollup modules | 275 | 282 |
| JavaScript bundle | 2,500.16 kB (`index-BC6qVKm0.js`) | 2,612.60 kB (`index-DNajCqmc.js`) |
| CSS bundle | 145.64 kB | 147.44 kB (`index-DhpRvQO6.css`) |
| Build result | Pass | Pass |
| Warning | Chunk > 500 kB | Same pre-existing warning |

The JavaScript increase is approximately 112 kB and includes OMNI, the UCI page, and the embedded evidence artifact. The chunk-size warning is pre-existing and was not introduced by this upgrade.

---

## 3. OMNI AI

### 3.1 What OMNI is — and is not

OMNI is a **deterministic router and evidence assembler** over functions that already exist in CURA MIND. It is not a new diagnostic model, a new chatbot over the app, or a replacement for existing agents.

The existing app already contains:

- `AIAssistant` at `/assistant` — grounded chat over application state;
- Celine OS `OmniPage` — a diagnostic classifier;
- specialty clinical modules, calculators, timelines, quality checks, benchmarks, and audit.

The new `/omni-ai` console is justified because none of those is a central orchestrator that can execute the app's existing functions, validate inputs, apply a confirmation gate, and return a uniform evidence object with a module link.

### 3.2 Architecture and execution path

```
User request
  -> execution-pattern guard (rejects SQL/shell/free-form execution)
  -> identifier screen for external literature queries
  -> deterministic intent router (ordered rules, static registry)
  -> tool input validation (typed arguments; needs-input state)
  -> active application profile context (AppDataContext)
  -> existing engine / selector / artifact / application-state function
  -> evidence envelope (facts, sources, limitations, explanation)
  -> identifier redaction
  -> audit event (existing audit service)
  -> UI result + link to the owning module
       \-> if write tool: confirmation card
             -> explicit user confirmation
             -> execute existing write function
             -> audit event
```

The calculation path contains **no language model**. The language model is not asked to compute FIB-4, APRI, the NAFLD Fibrosis Score, readmission points, risk scores, or benchmark metrics. Those values come from the named function or artifact.

### 3.3 Components

| File | Responsibility |
|---|---|
| `src/lib/omni/omniTools.js` | 21-tool registry, 11 agents, input validators, adapters to existing engines, report assembly |
| `src/lib/omni/omniOrchestrator.js` | Ordered intent routing, confirmation state, evidence assembly, module links |
| `src/lib/omni/omniPrivacy.js` | Identifier redaction, execution-pattern detection, text clamping |
| `src/lib/omni/omniEvidence.js` | Curated sources and live Europe PMC retrieval with identifier screening |
| `src/pages/OmniAI.jsx` | Isolated console UI using existing `Panel`, `Badge`, icons, and theme |
| `src/lib/audit.js` | Existing audit service, reused for execution events |
| `src/context/AppDataContext.jsx` | Existing data and write functions, reused through the active profile |

### 3.4 Safety invariants

| Invariant | Implementation |
|---|---|
| Read-only by default | 20 of 21 tools are `mode: 'read'`; only `dataset.freeze` is `write` |
| Consequential action requires confirmation | The orchestrator returns a confirmation card; the tool does not run until **Confirm and run** is clicked |
| No SQL, shell, or arbitrary code | `looksLikeExecutionRequest()` blocks execution-style requests; there is no interpreter path |
| No patient identifiers in outputs | `redactIdentifiers()` is applied to results; tool summaries use counts, values, and record types |
| External literature queries are screened | Identifier-like text is blocked before any Europe PMC request |
| Every action is auditable | Executions call the existing `logEvent()` service |
| Results are explainable | Each result carries facts, evidence, limitations, and a plain-language explanation |
| Failures are visible | Missing inputs return `needs-input`; absent ground truth returns `insufficient-data`; unavailable literature is reported, not invented |
| No privilege elevation | OMNI uses the active authorized profile; it does not add a login, RBAC layer, or server-side authorization bypass |
| No deployment capability | OMNI cannot deploy, migrate a database, or export raw data |

**Honest boundary:** OMNI is a single-profile, client-side console over `AppDataContext`. It is not a multi-user authorization system, and the FastAPI service is preserved but not wired into OMNI. A production multi-user deployment would need server-side authentication, authorization, encryption at rest, and a tamper-resistant audit store.

### 3.5 Evidence envelope

Every tool returns a structured result with:

- **status** — `ok`, `warn`, `needs-input`, `insufficient-data`, or `error`;
- **summary** — one-paragraph result;
- **facts** — labeled values with notes;
- **evidence** — inputs, calculations, source rows, or provenance;
- **citations** — literature or authoritative references where applicable;
- **limitations** — what the result cannot establish;
- **explain** — how the result was produced;
- **data** — structured details for rendering;
- **module link** — the existing page that owns the underlying function;
- **tool ID and duration** — traceability and execution metadata.

This is what makes the result defensible: the user can see the number, the inputs, the function, the source, the version, and the boundary of the claim in one place.

### 3.6 Confirmation gate

`dataset.freeze` is the only consequential tool. It creates a versioned dataset manifest from current record identifiers through the existing Dataset Builder service.

Tested behavior:

1. A request to freeze the dataset returns a confirmation card showing the action, dataset name, next version, scope, and the write target.
2. No write occurs while the card is waiting.
3. **Cancel** closes the card and reports: "Cancelled. No data was changed and no write tool ran."
4. **Confirm and run** is the only path that executes the existing write function.

This is the practical meaning of "read-only by default."

### 3.7 Intent routing

The router uses ordered, inspectable rules rather than an opaque planner. It covers clinical data review, liver, genetics, infection, readmission, multi-disease risk, timeline, data quality, records, biomarkers, local knowledge, live literature, validation, model comparison, UCI evidence, explanation, report generation, audit, capabilities, dataset freeze, and blocked execution.

A real routing bug was found during browser verification: the suggestion **"Find research about diabetes readmission"** initially routed to the readmission calculator because the clinical keyword matched first. A high-priority explicit `literature-request` intent was added, without changing clinical routing. The retest returned six live Europe PMC records for "diabetes readmission." The finding and fix are documented here rather than hidden.

---

## 4. Connected functions, agents, and tools

### 4.1 Agents

| Agent | Responsibility |
|---|---|
| Clinical Data Agent | Profile overview, labs, biomarkers, records, timeline |
| Liver Agent | Published fibrosis formulae and concordance review |
| Genetics Agent | Variant review without pathogenicity inference |
| Infection Research Agent | Rabies/tetanus exposure classification and PEP planning |
| Risk Assessment Agent | Readmission scenarios and multi-disease risk models |
| Literature Research Agent | Local knowledge, hub search, live biomedical citations |
| Data Quality Agent | Missing fields, duplicates, conflicts, signal quality |
| Validation Agent | Benchmarks and the reproducible UCI experiment |
| Explainability Agent | Explains how an existing result was produced |
| Report Generation Agent | Assembles a unified research report from read-only tools |
| Governance Agent | Audit, capability discovery, confirmed dataset freezes |

### 4.2 Tools

| Tool ID | Agent | Mode | Existing function / source |
|---|---|---|---|
| `patient.summary` | Clinical Data | read | `buildSnapshot`, application-state counts |
| `labs.review` | Clinical Data | read | Latest values, ranges, trends via `appDataSelectors` |
| `biomarkers.review` | Clinical Data | read | `buildProfileHealthSnapshot`, biomarker data |
| `liver.assess` | Liver | read | `assessLiverFibrosis` (FIB-4, APRI, NAFLD Fibrosis Score) |
| `genetics.review` | Genetics | read | `variantOverview` and recorded variants |
| `infection.exposure` | Infection | read | `classifyRabiesExposure`, `rabiesPepPlan` |
| `risk.readmission` | Risk | read | `calculateReadmissionRisk`, `COMORBIDITY_WEIGHTS` |
| `risk.disease_models` | Risk | read | `assessHealthRisks` |
| `records.timeline` | Clinical Data | read | Existing timeline events and `buildSnapshot` |
| `data.quality` | Quality | read | `completenessReport`, `outOfRangeEntries`, `assessSignalQuality` |
| `records.review` | Clinical Data | read | Uploaded records and extracted values |
| `research.search` | Literature | read | `searchKnowledgeBase` |
| `literature.search` | Literature | read | `searchAuthoritativeSources`, `searchEuropePmc` |
| `validation.benchmark` | Validation | read | `runBenchmark` (only with labelled ground truth) |
| `models.compare` | Validation | read | UCI artifact model metrics and existing model families |
| `uci.evidence` | Validation | read | `src/data/uciReadmissionEvidence.json` |
| `explain.result` | Explainability | read | Explanation trail from a previous result |
| `report.generate` | Report | read | Assembles read-only tools and provenance into Markdown |
| `audit.review` | Governance | read | `getEvents()` from the existing audit service |
| `system.capabilities` | Governance | read | Static agent/tool registry and permissions |
| `dataset.freeze` | Governance | **write** | Existing `freezeDataset()` and `addResearchRun()` after confirmation |

No tool duplicates a clinical engine. The adapters normalize inputs and outputs; the underlying calculations, data access, and writes remain in the existing modules.

---

## 5. Real research evidence: UCI 30-day readmission benchmark

### 5.1 Claim boundary

This is a **30-day hospital readmission prediction benchmark** on the public UCI *Diabetes 130-US Hospitals for Years 1999–2008* dataset. It is **not** a general diabetes diagnostic model, not a clinical decision tool, and not a regulatory submission.

### 5.2 Dataset provenance

| Field | Value |
|---|---|
| Dataset | Diabetes 130-US Hospitals for Years 1999–2008 |
| Official source | UCI Machine Learning Repository |
| DOI | `10.24432/C5230J` |
| Licence | CC BY 4.0 |
| File | `diabetic_data.csv` |
| Size | 19,159,383 bytes |
| Rows | 101,766 |
| Columns | 50 |
| SHA-256 | `0689e7ec031237dc63031b938805c48377748761a3b26acab621567afa24df97` |

**Retrieval disclosure:** the official UCI archive ZIP could not be downloaded completely from this environment. The transfer stalled around 2 MB, and the UCI endpoint did not honour HTTP Range requests. The CSV was fetched byte-for-byte from the public GitHub mirror `https://raw.githubusercontent.com/KatherineEvers/698/main/diabetic_data.csv` using HTTP Range requests, then validated against the official schema (50 columns) and row count (101,766). The mirror, method, and exact hash are recorded in the artifact and on the evidence page. `research/uci_readmission/download_mirror.py` reproduces the retrieval and validation.

No duplicate encounter IDs were found. The raw CSV is gitignored and can be re-downloaded; the metrics, model card, and provenance JSON are tracked.

### 5.3 Cohort

| Stage | Encounters | Patients | 30-day positive rate |
|---|---|---|---|
| Raw dataset | 101,766 | 71,518 | 11.160% |
| Excluded death/hospice | 2,423 | — | — |
| Analysis cohort | 99,343 | 69,990 | 11.389% |

Exclusions use `discharge_disposition_id` in `{11, 13, 14, 19, 20, 21}` (death or hospice). The exclusion is reported explicitly because it changes prevalence and removes the sickest patients. The analysis cohort, not the raw row count, is used for all reported metrics.

### 5.4 Split and leakage controls

- **Split variable:** `patient_nbr`; all encounters for a patient are in exactly one partition.
- **Ratio:** 70% train / 15% validation / 15% test.
- **Seed:** `20261118`.
- **Disjointness:** asserted in code; the artifact records `patient_disjoint_check: true`.

| Partition | Encounters | Patients | Positive rate |
|---|---:|---:|---:|
| Train | 69,621 | 48,993 | 11.449% |
| Validation | 14,845 | 10,498 | 11.398% |
| Test | 14,877 | 10,499 | 11.098% |

Leakage controls:

- Imputation, scaling, and one-hot vocabulary are fitted on the **training partition only**.
- Threshold selection is performed on the **validation partition only**.
- Platt calibration is fitted on the **validation partition only**.
- The **test partition is evaluated once**.
- `encounter_id`, `patient_nbr`, and `readmitted` are excluded from features.
- 122 features remain after encoding.

### 5.5 Models and calibration

Four models are reported:

1. **Prevalence baseline** — predicts the training prevalence for every encounter.
2. **Clinical baseline** — a deliberately simple six-feature model.
3. **L2 logistic regression** — a standard linear baseline.
4. **Histogram gradient boosting** — the best model, with fixed hyperparameters:
   - `max_iter: 300`
   - `learning_rate: 0.06`
   - `max_leaf_nodes: 31`
   - `min_samples_leaf: 40`
   - `l2_regularization: 1.0`
   - `early_stopping: false`

Uncertainty is estimated with **500 bootstrap resamples** for AUROC and AUPRC confidence intervals.

### 5.6 Held-out test results

| Model | AUROC | 95% CI | AUPRC | 95% CI |
|---|---:|---|---:|---|
| Prevalence baseline | 0.5000 | — | 0.1110 | — |
| Clinical baseline | 0.6339 | — | 0.1960 | — |
| Logistic L2 | 0.6557 | — | 0.2048 | — |
| Histogram gradient boosting | **0.6627** | **0.6476–0.6767** | **0.2249** | **0.2083–0.2432** |

Operating point for the best model (threshold **0.15**, selected by maximum F1 on validation):

| Metric | Value |
|---|---:|
| Accuracy | 0.7749 |
| Balanced accuracy | 0.6084 |
| Precision | 0.2170 |
| Sensitivity / recall | 0.3943 |
| Specificity | 0.8224 |
| F1 | 0.2799 |
| True positives | 651 |
| False positives | 2,349 |
| True negatives | 10,877 |
| False negatives | 1,000 |

The headline accuracy is inflated by the 11.1% positive rate. Balanced accuracy, AUPRC, sensitivity, and calibration are the more informative metrics. At this threshold the model **misses 1,000 of 1,651 readmissions**; it is not a deployable clinical rule.

### 5.7 Calibration

Platt scaling was fitted on the validation partition for each model.

| Model | Brier score, raw → calibrated | ECE, raw → calibrated |
|---|---:|---:|
| Clinical baseline | 0.2300 → 0.0956 | 0.3640 → 0.0045 |
| Logistic L2 | 0.2247 → 0.0950 | 0.3529 → 0.0037 |
| Histogram gradient boosting | 0.0941 → 0.0944 | 0.0054 → 0.0098 |

The tree model was already well calibrated; Platt scaling slightly worsened its ECE. That negative result is reported rather than hidden. The large improvement for the clinical and logistic baselines reflects how badly their raw probabilities were miscalibrated.

### 5.8 Feature importance

Permutation importance on a 4,000-row validation sample, three repeats, AUROC scoring:

| Feature | Mean importance | Std. |
|---|---:|---:|
| `discharge_disposition_id` | 0.0617 | 0.0018 |
| `number_inpatient` | 0.0402 | 0.0013 |
| `diag_1_group` | 0.0180 | 0.0015 |
| `medical_specialty` | 0.0126 | 0.0039 |
| `num_medications` | 0.0110 | 0.0013 |
| `number_diagnoses` | 0.0104 | 0.0016 |
| `payer_code` | 0.0104 | 0.0007 |
| `insulin` | 0.0096 | 0.0006 |

`discharge_disposition_id` is recorded at discharge and is available at scoring time, but it is a proxy for post-acute setting, case mix, and social circumstances — not a causal driver. Permutation importance is association, not causation; correlated features share importance.

### 5.9 Reproducibility artifact

| Field | Value |
|---|---|
| Artifact status | `complete` |
| Generated at | `2026-11-19T04:40:56Z` |
| Git commit | `2bd1fa9931ef5ed1a9f351de63baee1cf2d8a1e9` |
| Python | 3.12.10 |
| scikit-learn | 1.9.1 |
| pandas | 3.1.0 |
| numpy | 2.5.4 |
| Platform | `Windows-11-10.0.26300-SP0` |
| Seed | 20261118 |
| Bootstrap resamples | 500 |
| Encoded features | 122 |
| Split check | `patient_disjoint_check: true` |

Committed artifacts:

- `research/uci_readmission/artifacts/uci_readmission_evidence.json`
- `research/uci_readmission/artifacts/model_card.json`
- `research/uci_readmission/artifacts/uci_readmission_report.md`
- `src/data/uciReadmissionEvidence.json` (the UI copy)
- `research/uci_readmission/run_experiment.py`
- `research/uci_readmission/download_mirror.py`
- `research/uci_readmission/README.md`
- `research/uci_readmission/requirements.txt`

The fitted `.joblib` model and raw CSV are gitignored because they are reproducible. The pipeline completes in approximately 34 seconds on this machine.

### 5.10 Interpretation: what this proves and what it does not

**What it proves:**

- The pipeline is reproducible from the exact file hash and recorded environment.
- The split is patient-disjoint and the preprocessing/calibration protocol is leakage-controlled.
- The metrics are real held-out results, including uncertainty intervals and a poor sensitivity result.
- The evidence page refuses to display metrics unless the artifact says `complete`.
- The application can carry dataset and model provenance from experiment to UI to exported report.

**What it does not prove:**

- Clinical utility, treatment benefit, or readmission reduction.
- Transportability to another health system, country, or era.
- Fairness across race, sex, age, payer, or other protected groups.
- State-of-the-art performance. The AUROC is modest and the report says so.
- That the model should be used to allocate care or deny services.

The intended contribution is the **reproducible evidence chain**, not a headline accuracy claim. Any team reporting a much higher number on this dataset should be asked for its split and preprocessing code.

### 5.11 Evidence page

`/uci-readmission-evidence` renders:

- dataset identity, licence, mirror disclosure, and SHA-256;
- raw and analysis cohort counts with exclusion reasons;
- split method, seed, patient-disjoint check, and partition sizes;
- held-out AUROC/AUPRC with confidence intervals;
- operating-point metrics and calibration;
- permutation feature importance;
- explicit limitations;
- artifact status and generation time.

The page is excluded from the global synthetic-data notice because the dataset is real. It keeps its own medical disclaimer. Browser verification showed `pipeline complete`, 99,343 analysis encounters, 69,990 patients, AUROC 0.663, and the dataset hash.

---

## 6. Competitive research: 30 platforms

### 6.1 Method and evidence standard

The audit covers the 30 platforms named in the directive. Each capability statement is attributed to the vendor's public product page, documentation, regulatory notice, or peer-reviewed publication. Vendor-reported figures are labeled as vendor-reported. No independent benchmark is implied unless one is cited. No confidential data, paid analyst report, or invented price is used.

Audit date: **18 November 2026**; positioning and strategy documents dated **18–19 November 2026**. The market moves quickly, so claims are dated and sourced.

### 6.2 The 30 platforms

| Group | Platforms |
|---|---|
| **A. Real-world data and evidence** | Tempus Lens, Flatiron Health, Truveta, TriNetX, ConcertAI, Aetion Evidence Platform |
| **B. Genomics, federated learning, discovery** | SOPHiA GENETICS, Owkin, Unlearn, nference |
| **C. Documentation, ambient AI, EHR agents** | Google Gemini for Healthcare, Microsoft Dragon Copilot, Oracle Health Clinical AI Agent, Epic AI, Abridge, Ambience Healthcare, Nabla Copilot, Suki Assistant |
| **D. Point-of-care knowledge and diagnostic insight** | OpenEvidence, Regard |
| **E. Imaging, cardiology, enterprise AI** | Aidoc, Viz.ai, Qure.ai, PathAI, Paige, Cleerly, GE HealthCare Edison, Siemens Healthineers AI-Rad Companion, Philips Healthcare AI |
| **F. AI infrastructure** | NVIDIA MONAI / Clara |

### 6.3 Findings

1. **These 30 companies are not one market.** They cluster into population data networks, genomics/discovery, clinical documentation, point-of-care knowledge, regulated imaging/pathology, and infrastructure. Treating them as a single competitor set would produce a misleading strategy.
2. **CURA MIND does not compete head-on with any of them.** It does not have population-scale data, regulatory clearances for imaging/pathology, EHR distribution, scribe parity, or coding/revenue-cycle features. The audit says this explicitly.
3. **The nearest adjacencies are four different products for four different reasons:**
   - **OpenEvidence** — evidence-grounded knowledge, but no patient record and no execution of the app's functions.
   - **Regard** — chart-wide insight, but diagnosis/coding-oriented and not local-first.
   - **Epic AI** — patient plus research data, but EHR-locked and enterprise-distributed.
   - **Aetion** — regulatory-grade reproducibility, but population-scale and enterprise-priced.
4. **The genuine gap is the individual-level evidence layer:** one patient's fragmented labs, records, genetics, signals, and timeline; deterministic execution of existing clinical functions; a uniform evidence envelope; local-first operation; and an artifact-backed benchmark rather than a marketing claim.
5. **Vendor-reported scale figures are attributed, not independently verified.** Examples in the audit include Truveta at 140M+ patients, Epic Cosmos at approximately 320M, ConcertAI at 13M, and Tempus at roughly 9M cancer cases. These are context, not proof of product quality.
6. **Google Gemini for Healthcare** is included as a platform entry following its public launch on 10 November 2026; the audit notes that it is a general healthcare AI platform rather than a direct substitute for a patient-scoped research workspace.

### 6.4 Positioning boundaries

CURA MIND is **not**:

- a diagnostic device — no FDA clearance, CE mark, or clinical validation;
- an EHR — no attempt at Epic/Oracle replacement or certification;
- a scribe — ambient SOAP is a workflow prototype, not Abridge/Nabla/Dragon parity;
- a population data network — it cannot match Truveta, TriNetX, Flatiron, Tempus, or ConcertAI on cohort scale;
- an imaging/pathology AI — Aidoc, Viz, Qure, PathAI, Paige, Cleerly, Siemens, and GE are regulated and years ahead;
- a coding/CDI/revenue-cycle product — that is a different buyer and regulatory posture.

The positioning statement is intentionally narrower:

> **For** research-minded clinicians, health-data scientists, and highly engaged patients **who** need to make sense of fragmented records, labs, genetics, and longitudinal signals, **CURA MIND** is a local-first medical research intelligence workspace **that** links multimodal evidence, runs transparent clinical and research models, and explains every result with its source and limitations, **unlike** population data platforms that cannot see one patient in depth or ambient scribes that automate notes but do not reason across the record.

### 6.5 Deliverables

| Document | Contents |
|---|---|
| `reports/competitive_audit/top_30_platforms.md` | 30 profiles: category, documented capabilities, evidence/maturity, integrations, limitations, overlap, sources |
| `reports/competitive_audit/top_30_feature_matrix.md` | Cross-platform capability matrix |
| `reports/competitive_audit/competitor_gap_analysis.md` | Overlap, white space, and duplicate-work avoidance |
| `reports/competitive_audit/competitive_positioning.md` | Market map, positioning, differentiation pillars, guardrails |

---

## 7. Blue-ocean strategy

### 7.1 Value innovation

The core shift is from **"here is a prediction"** to:

> "Here is a conclusion, the records it came from, the function that computed it, the evidence that supports it, the version that produced it, and what it cannot tell you."

That changes the unit of value from a score to a **defensible evidence bundle**. It also changes the buyer from an enterprise data-network customer to a research team or individual that needs depth on one patient or a small cohort.

### 7.2 ERRC summary

| Eliminate | Reduce |
|---|---|
| Population-scale data ownership as a prerequisite; diagnostic-device claims; coding/CDI/revenue-cycle features; imaging/pathology interpretation; mandatory cloud upload; enterprise per-seat sales complexity; uncited "AI-powered" scores | Time to first useful answer; number of tools per question; dependence on a general LLM for calculations; integration surface; setup cost; documentation burden (consume notes, do not rebuild a scribe) |
| **Raise** | **Create** |
| Provenance on every conclusion; reproducibility (hash, seed, model card, version); patient-specific explainability; cross-domain multimodal linkage; auditability of AI actions; honest limitation reporting; patient ownership and portability | OMNI deterministic orchestrator; evidence envelope; artifact-backed benchmark page; dataset/model passport; confirmation-gated consequential action; local research notebook linking claim → source → calculation; "what this cannot tell you" as a first-class output |

### 7.3 Three tiers of noncustomers

- **Tier 1 — soon-to-be noncustomers:** research-minded clinicians, small health-data science teams and labs, clinical informatics teams without enterprise budget. They currently use spreadsheets, R/Python, PubMed, and manual chart review; friction, not desire, keeps them out.
- **Tier 2 — refusing noncustomers:** privacy-restricted institutions, engaged patients and rare-disease communities, low-resource/non-US research settings. They deliberately refuse cloud platforms or find them irrelevant; local-first operation and no mandatory upload are the unlock.
- **Tier 3 — unexplored noncustomers:** educators, students, science communicators, and other evidence users who have never considered the category. They need evidence literacy and provenance, not another diagnostic product.

These are **segment hypotheses**, not validated market sizing. The documents explicitly avoid market-share or revenue-potential claims.

### 7.4 Strategic condition

The cost advantage is conditional: **local-first only lowers cost if setup is genuinely simple.** If a buyer needs a data engineer to install the product, the advantage disappears. This is why the roadmap puts data import and packaged local installation ahead of broad sales.

### 7.5 Deliverables

- `reports/blue_ocean/strategy_canvas.md`
- `reports/blue_ocean/errc_grid.md`
- `reports/blue_ocean/three_tiers_noncustomers.md`
- `reports/blue_ocean/value_innovation.md`

---

## 8. Business model

### 8.1 Positioning

CURA MIND is positioned initially as a **Medical Research Intelligence Workspace** for universities, medical research teams, laboratories, and health-data science groups. It is not positioned as a hospital EHR add-on, a consumer diagnosis app, or a population data marketplace.

One-line definition:

> A local-first software workspace that turns a patient or cohort's fragmented health data into evidence-linked, reproducible research assessments, sold to research teams that cannot or will not use population-scale cloud platforms.

### 8.2 Buyers and value

| Buyer | Job to be done | Value | Proof required |
|---|---|---|---|
| Principal investigator | Turn a research question into a defensible analysis | Faster iteration; reproducible outputs | A completed study on their data; exportable methods |
| Lab / core facility | Standardize analysis across projects | Consistency; audit trail; less rework | Templates; model cards; versioning |
| Health-data science group | Link multimodal data without a platform team | Local deployment; no data licence | Install in a day; no upload |
| University / department | Support research without enterprise cost | Low cost; teaching/research dual use | Procurement-friendly licence; privacy review |
| Clinical informatics team | Answer a quality question | Transparent readmission/risk analysis | Local pilot; report export |

### 8.3 Revenue hypotheses

- **A. Institutional licence (primary hypothesis):** annual licence per department or research group, deployed locally or in the institution's environment, including updates, evidence curation, and support.
- **B. Per-seat subscription (secondary):** monthly/annual seat for individual researchers, with a free local tier.
- **C. Private deployment / support contract:** one-time deployment plus annual support for privacy-restricted institutions.
- **D. Sponsored research / grants:** grant-funded pilots with universities and public-health partners.
- **E. Evidence partnership (later, carefully):** curated evidence packs or benchmark collaborations; never sell patient data.

Recommended sequence: **A + C for the first 12 months**, with a free local tier to seed adoption; **B** as an expansion motion; **D** for non-dilutive validation; **E** only if governance is unambiguous.

### 8.4 What is not claimed

- No market size, revenue projection, conversion rate, or margin is claimed.
- Willingness to pay is **not proven**.
- The pricing hypotheses are explicitly labeled as hypotheses; no competitor price is invented.
- The gross-margin discussion is qualitative because no cost data exists.

### 8.5 90-day validation gates

The go-to-market plan sets concrete gates rather than a story:

- 15 interviews (clinicians/researchers, lab leads, privacy officers, patients);
- 10 discovery calls;
- 2 design partners with paid or grant-funded pilots;
- at least 1 pilot completes a real analysis and asks for a second;
- 1 converted department licence or funded extension, with a signed or verbally committed paid expansion.

If those fail, the product changes - not the claims.

### 8.6 Moats and risks

| Moat | Strength | Why |
|---|---|---|
| Provenance schema and accumulated evidence | Medium–high | Switching cost grows with every project |
| Local-first deployment | Medium | Hard for cloud incumbents to match without cannibalising |
| Domain workflows (liver, metabolic, infection, readmission) | Medium | Specific, validated calculations; not generic chat |
| Reproducible benchmark and model cards | Medium | Trust asset; hard to fake |
| Academic relationships | Medium | Slow to build, slow to lose |
| Model weights | Low | Commodity; not a moat |
| UI | Low | Copyable |

The full risk register is in `reports/business/risk_register.md`. It covers willingness to pay, data import difficulty, clinical overclaim/regulatory action, incumbent response, services swamping product, key-person dependency, and evidence-source drift.

### 8.7 Deliverables

- `reports/business/business_model.md`
- `reports/business/customer_segments.md`
- `reports/business/pricing_hypotheses.md`
- `reports/business/go_to_market.md`
- `reports/business/risk_register.md`

---

## 9. Competition package

A 10-document package is available in `competition/`:

| Document | Purpose |
|---|---|
| `one_page_project_summary.md` | The project on one page |
| `problem_and_innovation.md` | Problem, gap, and what is genuinely new |
| `top_30_competitor_comparison.md` | Condensed competitor comparison |
| `competitive_advantage.md` | Defensible advantages and their limits |
| `blue_ocean_summary.md` | Strategy canvas and ERRC in brief |
| `scientific_proof.md` | Dataset, method, metrics, calibration, limitations |
| `business_model.md` | Buyer, value, revenue hypotheses, validation gates |
| `five_minute_pitch.md` | Five-minute pitch |
| `five_minute_demo_script.md` | Demo sequence and failure playbook |
| `judges_faq.md` | 24 grounded questions and answers |

The package is written for technical and business judges. It states where the product does **not** compete, reports the modest AUROC, and distinguishes verified facts from hypotheses.

Two claims a judge can verify directly:

1. Open `/omni-ai`, run the liver assessment, and check that the values come from the existing liver module rather than a generated paragraph.
2. Open `/uci-readmission-evidence`, compare the displayed SHA-256 with the artifact on disk, and re-run the pipeline.

---

## 10. Verification and regression results

### 10.1 Build

| Check | Result |
|---|---|
| Baseline build | Pass, 275 modules |
| Final build | Pass, 282 modules |
| Final JS | `dist/assets/index-DNajCqmc.js`, 2,612,596 bytes |
| Final CSS | `dist/assets/index-DhpRvQO6.css`, 147,437 bytes |
| Chunk-size warning | Present at baseline and final; pre-existing |

### 10.2 Lint

- `npm run lint` exits **0**.
- 1,687 warnings remain, predominantly pre-existing unused-variable warnings in specialty modules.
- The new OMNI and UCI files pass `oxlint` with **zero warnings** after cleanup (unused imports and a render-time `Date.now` issue were fixed).
- No lint errors.

### 10.3 Browser tests: new capabilities

The app was run on a local Vite server and exercised in Chromium. The OMNI console rendered **11 agents / 21 registered tools** with **zero console errors**.

| Flow | Observed result |
|---|---|
| Patient overview | Returned profile counts, completeness, and limitations |
| Liver assessment | Returned `insufficient-data`; explicitly listed missing platelets and albumin; did not invent scores |
| Genetics review | Executed; returned variant review without pathogenicity inference |
| Infection exposure | Executed; returned exposure assessment and PEP context |
| Readmission scenario | Returned points, contributing factors, and a limitation that it is a prototype score |
| Timeline | Returned dated laboratory and record events |
| Data quality | 99.6% field completeness, 0 same-day conflicts, 0 exact duplicate lab rows, 6 low-quality signal flags |
| Model comparison | Executed; returned recorded model metrics |
| Audit review | Executed against the local audit trail |
| Capabilities | Listed registered tools and read/write permissions |
| Literature search | Returned **6 live Europe PMC records** for "diabetes readmission" |
| Report generation | Downloaded a 6,163-byte Markdown report with dataset hash, model, hyperparameters, split seed, environment, artifact status, and no direct identifier values |
| Confirmation gate | Waited for explicit confirmation; **Cancel** reported no data change and no write |
| UCI evidence page | `pipeline complete`, 99,343 encounters, 69,990 patients, AUROC 0.663, dataset hash displayed |

The generated report's only occurrence of `patient_nbr` is in the split-method description; a scan for MRN, `encounter_id`, SSN-like patterns, and record-ID patterns found no identifier values.

### 10.4 Preserved-route regression

Eight representative pre-existing routes were loaded after the upgrade. All rendered with **zero console errors**:

| Route | Heading observed |
|---|---|
| `/` | Application data (live state) |
| `/assistant` | Conversations |
| `/readmission` | 30-Day Hospital Readmission Forecast |
| `/liver-cirrhosis-lab` | Liver Cirrhosis Lab — Non-Invasive Fibrosis Scores |
| `/timeline` | Longitudinal Patient Timeline & Analytics |
| `/validation` | Sensor vs reference validation |
| `/patients` | Patient Roster & FAB Risk Intelligence |
| `/notes` | Clinical Notes & AI Scribe (SOAP) |

This is a smoke test of representative routes, not a claim that every one of the app's route definitions was individually clicked. The production build compiles all imported modules.

### 10.5 What verification does not cover

- There is **no automated test suite** in the repository. Verification is build + lint + artifact schema + manual browser smoke tests.
- There is no load, penetration, accessibility, or cross-browser certification.
- There is no adversarial prompt-injection suite against untrusted documents at scale.
- There is no temporal or external validation of the UCI model.
- There is no fairness audit.
- There is no clinical or regulatory validation.

These gaps are listed in Section 12.

---

## 11. Files added and modified

### 11.1 Modified existing files

| File | Lines |
|---|---|
| `.gitignore` | +10 |
| `src/App.jsx` | +5 |
| `src/data/navigation.js` | +2 |
| `vite.config.js` | +8 |

Total: **+25 lines, 0 deletions**.

### 11.2 Added implementation and research files

| File | Purpose |
|---|---|
| `src/lib/omni/omniTools.js` | 21-tool registry and adapters |
| `src/lib/omni/omniOrchestrator.js` | Routing, confirmation, evidence assembly |
| `src/lib/omni/omniPrivacy.js` | Redaction and execution guard |
| `src/lib/omni/omniEvidence.js` | Curated and live literature sources |
| `src/pages/OmniAI.jsx` | OMNI console |
| `src/pages/UciReadmissionEvidence.jsx` | Artifact-backed UCI page |
| `src/data/uciReadmissionEvidence.json` | UI evidence artifact |
| `research/uci_readmission/run_experiment.py` | Reproducible experiment |
| `research/uci_readmission/download_mirror.py` | Validated data retrieval |
| `research/uci_readmission/README.md` | Reproduction guide |
| `research/uci_readmission/requirements.txt` | Direct dependencies |
| `research/uci_readmission/artifacts/model_card.json` | Model card |
| `research/uci_readmission/artifacts/uci_readmission_evidence.json` | Full artifact |
| `research/uci_readmission/artifacts/uci_readmission_report.md` | Human-readable report |

### 11.3 Added strategy, audit, and competition documents

- `reports/competitive_audit/` — 4 documents
- `reports/blue_ocean/` — 4 documents
- `reports/business/` — 5 documents
- `competition/` — 10 documents

The complete 41-file manifest is in Appendix C. This report adds one file, bringing the branch total to 42 files.

---

## 12. Limitations and open risks

### 12.1 Scientific limitations

1. **Single dataset, single era.** The UCI data covers 130 US hospitals from 1999–2008. Practice patterns, coding, and readmission risk have changed.
2. **Random patient split, not temporal.** The split prevents patient leakage but does not simulate future deployment.
3. **No external validation.** Transportability to another health system or country is not established.
4. **No fairness audit.** Subgroup performance across race, sex, age, and payer is not reported.
5. **No decision-curve or prospective evaluation.** AUROC and AUPRC are discrimination metrics, not clinical utility.
6. **Modest performance.** AUROC 0.6627 and sensitivity 39.4% at the selected threshold; the model misses most readmissions.
7. **Proxy outcome.** 30-day readmission is influenced by documentation, coding, social factors, and post-discharge care that the dataset does not measure.
8. **No post-discharge variables.** Follow-up, social support, and medication adherence are absent, so the strongest drivers cannot be captured.

### 12.2 Product and security limitations

9. **No automated test suite.** Verification is build + lint + manual browser smoke.
10. **Client-side OMNI.** OMNI runs over `AppDataContext`; the FastAPI backend is preserved but not wired to OMNI. Multi-user server-side authorization is out of scope.
11. **No encryption at rest.** Local storage is not encrypted; the local audit log is not tamper-proof.
12. **No HIPAA/GDPR certification.** The product is research software, not a certified compliance platform.
13. **No hashed Python lockfile.** Direct versions are recorded in the artifact, but dependency resolution could drift at the margin.
14. **Prompt-injection testing is incomplete.** Static tool registry, no code execution, and confirmation gating reduce risk, but a formal adversarial suite against untrusted uploads has not been run.
15. **No multi-user RBAC.** OMNI uses the active profile and does not add or bypass authentication.
16. **Data import quality is the binding constraint.** FHIR/PDF import is future work; without clean import, first value is slow.
17. **Legacy encoding artifacts remain.** Existing mojibake in unrelated files was preserved rather than rewritten.

### 12.3 Commercial and research limitations

18. **Willingness to pay is unproven.** No market size, revenue projection, conversion rate, or margin is claimed.
19. **Competitor and market data are secondary.** Public vendor documentation was used; scale figures are vendor-reported and not independently verified.
20. **No regulatory clearance.** No FDA clearance, CE mark, or clinical validation exists, and the product does not claim one.
21. **No deployment.** No production environment, migration, or release has been touched.

### 12.4 Risk summary

| Risk | Impact | Mitigation / status |
|---|---|---|
| Clinical overclaim or regulatory action | High | Research-use labeling; no diagnostic claims; limitations in every result |
| Poor data import | High | FHIR/PDF import prioritized before broad sales |
| No willingness to pay | Fatal to the business hypothesis | 90-day validation gates; interviews and paid pilots before scaling |
| Model performance too weak for clinical use | High | Explicitly not a clinical tool; benchmark labeled as research |
| Prompt injection via untrusted documents | High | Static registry, no code execution, confirmation gate; adversarial testing still missing |
| Local storage/audit gaps | High for regulated use | Not positioned as compliant; encryption and tamper-resistant audit are roadmap items |
| Evidence source drift | Medium | Curation owner; review cadence; retrieval dates |
| Incumbent adds a local/evidence mode | Medium | Move on academic relationships and provenance depth |
| Services swamp product | Medium | Cap custom work; productize templates |

---

## 13. Deployment status and approval request

### 13.1 Current status

- **No production deployment has been performed.**
- No database migration, schema change, data deletion, or infrastructure change has been performed.
- No secrets, environment variables, or customer data were added to the repository.
- `dist/` contains a local build only; it has not been published.
- The work remains on `feat/additive-intelligence-omni`.
- The raw UCI CSV and fitted `.joblib` are gitignored; the reproducible metrics, model card, and provenance JSON are tracked.

### 13.2 What deployment would require

1. Explicit approval from the repository owner.
2. A named target environment and deployment method.
3. Confirmation of environment variables and any backend configuration.
4. A rollback plan and a post-deploy smoke test.
5. Review of the privacy/security limitations in Section 12 if the target is anything other than a local research environment.

### 13.3 Approval request

**I am not deploying anything.** To proceed, please reply with one of:

- **Approve merge to `main` only** — no deployment.
- **Approve staging deployment** — specify the target.
- **Approve production deployment** — specify the target and rollback owner.
- **Request changes** — specify the changes before any merge or deployment.

Until explicit approval is given, the branch is the deliverable and production remains untouched.

---

## Appendix A — Reproduction commands

```powershell
# from the repository root
git checkout feat/additive-intelligence-omni
npm install
npm run build
npm run lint

# real UCI evidence (Python 3.12 environment)
.\.venv\Scripts\python.exe research\uci_readmission\download_mirror.py
.\.venv\Scripts\python.exe research\uci_readmission\run_experiment.py
```

The second command regenerates:

- `research/uci_readmission/artifacts/uci_readmission_evidence.json`
- `research/uci_readmission/artifacts/model_card.json`
- `research/uci_readmission/artifacts/uci_readmission_report.md`
- `research/uci_readmission/artifacts/uci_readmission_model.joblib`
- `src/data/uciReadmissionEvidence.json`

The dataset hash must match `0689e7ec031237dc63031b938805c48377748761a3b26acab621567afa24df97`; the pipeline asserts schema and row counts.

---

## Appendix B — Artifact fields and provenance

The UI artifact contains:

- `status` — `complete` only after a successful run;
- `generatedAt` — ISO timestamp;
- `dataset` — name, source, DOI, licence, URL, citation, file, SHA-256, rows, columns, patients, positive rate, exclusions, cohort counts;
- `task` and `target` — explicit 30-day readmission definition;
- `split` — method, seed, grouping variable, disjointness check, partition counts;
- `preprocessing` — imputation, scaling, encoding, feature count, excluded columns;
- `models` — prevalence, clinical baseline, logistic L2, histogram gradient boosting, hyperparameters, test metrics, confidence intervals, threshold;
- `calibration` — method, raw/calibrated Brier and ECE, reliability bins;
- `feature_importance` — permutation importance with standard deviations and method note;
- `provenance` — script, dataset file, SHA-256, Python/scikit-learn/pandas/numpy versions, platform, git commit, seed, bootstrap count, model artifact path, retrieval note;
- `limitations` — explicit scientific and operational boundaries.

Key values:

- Dataset SHA-256: `0689e7ec031237dc63031b938805c48377748761a3b26acab621567afa24df97`
- DOI: `10.24432/C5230J`
- Licence: CC BY 4.0
- Artifact generated: `2026-11-19T04:40:56Z`
- Artifact git commit: `2bd1fa9931ef5ed1a9f351de63baee1cf2d8a1e9`
- Best model: histogram gradient boosting
- Test AUROC: `0.6626976323547501`
- Test AUPRC: `0.2249431576248521`
- Test encounters: `14,877`
- Test patients: `10,499`
- Test positives: `1,651`

---

## Appendix C — Complete change manifest (41 files before this report)

### Modified (4)

1. `.gitignore`
2. `src/App.jsx`
3. `src/data/navigation.js`
4. `vite.config.js`

### Added — application (7)

5. `src/data/uciReadmissionEvidence.json`
6. `src/lib/omni/omniEvidence.js`
7. `src/lib/omni/omniOrchestrator.js`
8. `src/lib/omni/omniPrivacy.js`
9. `src/lib/omni/omniTools.js`
10. `src/pages/OmniAI.jsx`
11. `src/pages/UciReadmissionEvidence.jsx`

### Added — research (7 tracked)

12. `research/uci_readmission/README.md`
13. `research/uci_readmission/requirements.txt`
14. `research/uci_readmission/download_mirror.py`
15. `research/uci_readmission/run_experiment.py`
16. `research/uci_readmission/artifacts/model_card.json`
17. `research/uci_readmission/artifacts/uci_readmission_evidence.json`
18. `research/uci_readmission/artifacts/uci_readmission_report.md`

> Local, gitignored output: `research/uci_readmission/artifacts/uci_readmission_model.joblib` (reproducible; not tracked).

### Added — competitive audit (4)

19. `reports/competitive_audit/top_30_platforms.md`
20. `reports/competitive_audit/top_30_feature_matrix.md`
21. `reports/competitive_audit/competitor_gap_analysis.md`
22. `reports/competitive_audit/competitive_positioning.md`

### Added — blue ocean (4)

23. `reports/blue_ocean/strategy_canvas.md`
24. `reports/blue_ocean/errc_grid.md`
25. `reports/blue_ocean/three_tiers_noncustomers.md`
26. `reports/blue_ocean/value_innovation.md`

### Added — business (5)

27. `reports/business/business_model.md`
28. `reports/business/customer_segments.md`
29. `reports/business/pricing_hypotheses.md`
30. `reports/business/go_to_market.md`
31. `reports/business/risk_register.md`

### Added — competition package (10)

32. `competition/one_page_project_summary.md`
33. `competition/problem_and_innovation.md`
34. `competition/top_30_competitor_comparison.md`
35. `competition/competitive_advantage.md`
36. `competition/blue_ocean_summary.md`
37. `competition/scientific_proof.md`
38. `competition/business_model.md`
39. `competition/five_minute_pitch.md`
40. `competition/five_minute_demo_script.md`
41. `competition/judges_faq.md`

**Tracked total:** 41 files, 8,867 insertions, 0 deletions. The final report is an additional file and is not included in that count.

---

## Closing statement

The upgrade is additive: the existing application remains the product, and OMNI is an evidence-first control surface over functions that were already there. The benchmark is deliberately modest and fully reproducible. The competitive audit refuses to pretend that CURA MIND competes with population networks, regulated imaging, EHR distribution, or scribe parity. The business documents label their assumptions as hypotheses. No deployment has occurred.

**Verification, not assertion, is the claim.**
