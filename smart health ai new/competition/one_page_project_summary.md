# CURA MIND — One-Page Project Summary

## What it is

CURA MIND is a **local-first medical research intelligence workspace**. It links a patient's or cohort's fragmented health data — records, labs, biomarkers, genetics, device signals and longitudinal events — to transparent clinical and research models, then explains every result with its evidence, version and limitations.

It is an **additive upgrade** to an existing, working application. The original UI, routes, theme, data model, AI assistant, clinical modules and research pages are preserved. Two new isolated routes were added: `/omni-ai` and `/uci-readmission-evidence`.

## The problem

Research-minded clinicians and small health-data teams assemble evidence by hand across portals, PubMed, spreadsheets and scripts. Existing platforms force a choice:

- **population data networks** (Truveta, TriNetX, Flatiron, Tempus) — scale, but not one patient in depth;
- **ambient scribes** (Abridge, Ambience, Nabla, Suki, Dragon) — documentation, not reasoning;
- **regulated imaging/pathology AI** (Aidoc, Viz, Qure, PathAI, Paige, Cleerly) — one modality, high capital;
- **knowledge tools** (OpenEvidence) — literature, but no patient record and no execution;
- **general chatbots** — fluent, but uncited, non-deterministic and unauditable.

No audited platform combines **individual multimodal linkage + evidence provenance + reproducible models + local deployment**.

## The innovation

### 1. OMNI AI — a deterministic orchestrator, not another chatbot

OMNI maps a request to a **static registry of 21 tools across 11 agent roles**, executes the existing CURA MIND function, validates inputs, checks the authorization context, redacts identifiers, and returns a structured evidence object: facts, evidence, citations, limitations, explanation and a link to the owning module.

- Read-only by default.
- One consequential tool (`dataset.freeze`) requires explicit confirmation.
- No SQL, shell or arbitrary code execution path.
- No patient identifiers in external literature queries.
- Every action is written to the existing audit trail.

### 2. Evidence-linked intelligence

Every result carries provenance. The new UCI evidence page renders metrics only when the pipeline artifact says `complete`; a pending artifact shows no score. Dataset hash, split seed, environment versions, model card and limitations are recorded.

### 3. A real, reproducible benchmark

The UCI 30-day readmission experiment uses a patient-disjoint 70/15/15 split, training-only preprocessing, calibration fitted on validation, and a single held-out test evaluation.

**Actual held-out results (not invented):**

| Model | AUROC | AUPRC | Balanced accuracy |
|---|---|---|---|
| Prevalence baseline | 0.500 | 0.111 | 0.500 |
| Clinical baseline (6 features) | 0.634 | 0.196 | 0.589 |
| Logistic regression | 0.656 | 0.205 | 0.608 |
| Histogram gradient boosting | **0.663** | **0.225** | **0.608** |

Dataset: 101,766 encounters / 71,518 patients; after excluding 2,423 death/hospice discharges, 99,343 encounters / 69,990 patients; test 14,877 encounters, 1,651 positives. SHA-256 `0689e7ec…df97`. Calibration, bootstrap CIs and permutation importance are in the artifact.

The result is deliberately modest. The claim is **reproducibility and transparency**, not superior accuracy.

## Why it matters

- **For research teams:** time-to-evidence collapses; methods and sources are exportable.
- **For privacy-restricted institutions:** no mandatory upload.
- **For patients:** a longitudinal, explained record they can take to a clinician.
- **For the field:** an example of reporting a real benchmark, including its weaknesses, instead of an accuracy slogan.

## What it is not

Not an EHR, not a diagnostic device, not an FDA-cleared product, not a scribe, not a population data network, not a coding/revenue-cycle tool, not an imaging or pathology AI. These boundaries are stated in the product and the audit.

## Status

- Existing build preserved; production deployment untouched.
- New routes and navigation entries are additive.
- No production deployment without explicit owner approval.
- Full evidence: `CURAMIND_ADDITIVE_UPGRADE_REPORT.md`.

**One sentence:** CURA MIND turns one patient's fragmented data into reproducible, explainable research insight — the depth the data networks cannot see and the accountability the scribes do not provide.
