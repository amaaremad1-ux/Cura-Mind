# Blue Ocean — Three Tiers of Noncustomers

**Date:** 19 November 2026
**Status:** segment hypotheses, not validated market sizing. No claim of market share or revenue potential is made.

Blue-ocean strategy starts with people who are **not** buying the category today. For CURA MIND, the relevant noncustomers are not hospitals that already bought Epic. They are the people who assemble evidence by hand, refuse cloud platforms, or do not yet know that a patient-scoped research workspace could exist.

## Tier 1 — Soon-to-be noncustomers (on the edge, will adopt if friction drops)

### 1.1 Research-minded clinicians

- **Who:** physician-researchers, clinical fellows, attendings with a research question, clinician-informaticists.
- **Current behaviour:** export data from the EHR, combine it with PubMed and Excel/R, ask a statistician for help, or abandon the question.
- **Why they are noncustomers:** no single tool links the patient record to evidence and a reproducible analysis. Enterprise RWD platforms are too expensive and the wrong unit of analysis. General chatbots are not trusted with patient data.
- **Unlock:** a local workspace that imports their records, runs a transparent analysis, and exports a citable evidence bundle. Time-to-answer under 15 minutes for a defined task.
- **Channel:** academic departments, research seminars, clinical informatics groups, professional societies.
- **What must not be assumed:** that they have clean, exportable data. Import quality is the gate.

### 1.2 Health-data science teams and small labs

- **Who:** 2–15 person labs, bioinformatics cores, health-data science groups, PhD students and postdocs.
- **Current behaviour:** Jupyter/R scripts, ad-hoc spreadsheets, shared drives, a statistical consultant, scattered PDFs.
- **Why they are noncustomers:** existing platforms are built for pharma or hospital IT; pricing and procurement exclude them. They may not need another database — they need a reproducible evidence workflow.
- **Unlock:** reproducible pipeline templates, model cards, dataset passports, exportable reports, and a local install that does not require a platform team.
- **Channel:** universities, methods communities, open-source research groups, thesis supervisors.
- **What must not be assumed:** that they want a GUI. Many will prefer code; the export must be script-friendly.

### 1.3 Clinical informatics teams without enterprise budget

- **Who:** small hospitals, specialty clinics, departments running quality/readmission projects.
- **Current behaviour:** manual chart review, spreadsheet registries, vendor reports they cannot audit.
- **Why they are noncustomers:** enterprise AI is priced and scoped for large systems; they cannot justify a six-figure platform for one quality question.
- **Unlock:** a narrow, local readmission/liver/risk workflow with transparent outputs and a report they can defend internally.
- **Channel:** quality-improvement networks, specialty societies, departmental pilots.
- **What must not be assumed:** that they can install software; a packaged deployment is required.

## Tier 2 — Refusing noncustomers (deliberately choose not to buy the category)

### 2.1 Privacy-restricted institutions

- **Who:** research groups handling sensitive data, institutions with cloud restrictions, ethics committees, patient-data cooperatives.
- **Current behaviour:** on-prem R/Python, air-gapped analysis, manual de-identification, refusing vendors that require upload.
- **Why they refuse:** data residency, re-identification risk, contractual complexity, and a belief that cloud AI cannot be governed.
- **Unlock:** a genuinely local application with no mandatory upload, visible identifier redaction, an offline research pipeline, and an audit trail they can inspect.
- **Channel:** privacy officers, research IT, data-governance conferences.
- **What must not be assumed:** that "local" alone is enough. They will ask for threat modelling, dependency review and reproducibility.

### 2.2 Engaged patients and rare-disease communities

- **Who:** patients with complex, multi-provider records; caregivers; rare-disease advocates.
- **Current behaviour:** PDF binders, patient portals, spreadsheets, Facebook/Reddit groups, second-opinion consultations.
- **Why they refuse:** consumer apps are shallow; chatbots hallucinate; portals are siloed; they do not trust black-box scores about their own body.
- **Unlock:** record import, a longitudinal timeline, transparent lab/genetic explanations, and the ability to export questions and evidence for a clinician.
- **Channel:** rare-disease foundations, patient communities, caregiver groups.
- **What must not be assumed:** that patients want a research tool. The interface must lead with plain-language answers and keep depth optional.

### 2.3 Low-resource and non-US research settings

- **Who:** researchers and clinicians in settings without Epic/Cerner, with limited cloud budgets and intermittent connectivity.
- **Current behaviour:** paper records, Excel, generic LLMs, intermittent internet.
- **Why they refuse:** enterprise platforms are unavailable, unaffordable or irrelevant to their data.
- **Unlock:** offline operation, low hardware requirements, import from common formats, and no per-seat cloud pricing.
- **Channel:** global-health networks, universities, NGO partnerships.
- **What must not be assumed:** that a US-centric dataset or UI generalises. Local validation is required.

## Tier 3 — Unexplored noncustomers (never considered the category)

### 3.1 Educators and students

- **Who:** medical/nursing/public-health educators, graduate students learning evidence appraisal and clinical reasoning.
- **Current behaviour:** textbooks, papers, spreadsheets, generic AI tools with no provenance.
- **Why they are overlooked:** they are not buyers of "healthcare AI"; budgets sit in education, not IT.
- **Unlock:** a teaching mode that shows the evidence chain, the model card, and the limitations — a way to teach critical appraisal, not just answers.
- **Channel:** curriculum committees, simulation centres, open educational resources.

### 3.2 Science communicators and health journalists

- **Who:** reporters, newsletter writers, medical reviewers who need to check claims.
- **Current behaviour:** PubMed searches, expert calls, press releases.
- **Why they are overlooked:** they do not buy clinical software.
- **Unlock:** fast literature retrieval with source quality, dates and limitations; exportable citation bundles.
- **Channel:** journalism networks, fact-checking organisations.
- **Risk:** misuse of patient-level features; keep them on the knowledge-only surface.

### 3.3 Trial-site coordinators and research nurses

- **Who:** site staff screening patients for eligibility, maintaining source documentation.
- **Current behaviour:** manual chart review, spreadsheets, sponsor portals.
- **Why they are overlooked:** trial software is bought by sponsors, not sites.
- **Unlock:** a local eligibility/evidence checklist that links criteria to source records, without claiming to enrol or randomise.
- **Channel:** research networks, site associations.

### 3.4 Physiology, nutrition and environmental-health researchers

- **Who:** researchers outside hospital medicine who study signals, environment, metabolism, sleep or activity.
- **Current behaviour:** device exports, custom scripts, separate datasets.
- **Why they are overlooked:** they do not identify as healthcare-AI buyers.
- **Unlock:** multimodal signal + lab + record linkage in one local workspace, with transparent processing.
- **Channel:** physiology and environmental-health conferences, device-research communities.

## 4. Tier prioritisation

| Tier | Segment | Pain intensity | Ability to adopt now | Strategic fit | Priority |
|---|---|---|---|---|---|
| 1 | Research-minded clinicians | High | Medium | High | **P0** |
| 1 | Small health-data labs | High | High | High | **P0** |
| 1 | Small informatics teams | Medium | Low | Medium | P1 |
| 2 | Privacy-restricted institutions | High | Medium | High | **P1** |
| 2 | Engaged patients / rare disease | High | High | Medium | P1 |
| 2 | Low-resource settings | High | Low | Medium | P2 |
| 3 | Educators / students | Medium | High | Medium | P2 |
| 3 | Science communicators | Medium | High | Low | P3 |
| 3 | Trial-site coordinators | Medium | Low | Low | P3 |
| 3 | Physiology / environment researchers | Medium | Medium | Medium | P2 |

## 5. What would move each tier

| Tier | Adoption trigger | Proof required | Failure mode |
|---|---|---|---|
| 1.1 Clinicians | One workflow that saves a real afternoon | A completed example on a real record + exportable report | Import takes longer than the manual task |
| 1.2 Labs | Reproducible template + code export | Dataset hash, seed, model card, script | GUI lock-in; no code path |
| 1.3 Informatics | A defensible quality report | Transparent method + limitations | Procurement/security review stalls |
| 2.1 Privacy | Local install + governance evidence | No-upload architecture, redaction, audit | "Local" still phones home |
| 2.2 Patients | Plain-language timeline + clinician-ready export | Clear sources, no diagnosis claims | Overwhelming research jargon |
| 2.3 Low-resource | Offline, low-spec, low-cost | Works without internet | US-only assumptions |
| 3.1 Educators | Teaching mode with provenance | Side-by-side "answer vs evidence" | Perceived as a cheat tool |
| 3.2 Journalists | Fast, cited literature checks | Source quality + dates | Misuse beyond knowledge surface |

## 6. Research plan (next 30 days)

1. **15 interviews** across Tier 1.1 and 1.2. Script: last real research question, tools used, time spent, what would have to be true to switch.
2. **5 privacy-review conversations** with Tier 2.1. Collect actual security requirements, not opinions.
3. **5 patient/caregiver sessions** with complex records. Observe import and comprehension; do not demo the model first.
4. **A landing-page test** with two messages: "reproducible evidence workspace" vs "understand your whole health record". Measure qualified sign-ups, not raw traffic.
5. **A time-to-answer benchmark**: manual workflow vs OMNI on the same three questions. Publish the method.

All results are to be recorded as evidence, including disconfirming results. No segment is declared validated before these tests.
