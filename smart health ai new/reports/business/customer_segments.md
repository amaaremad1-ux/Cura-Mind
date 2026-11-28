# Customer Segments

**Status:** exploratory segmentation. No segment is validated; sizes and budgets are deliberately not asserted.
**Date:** 19 November 2026

## 1. Segmentation logic

CURA MIND is sold to people who need **evidence-linked analysis of individual or small-cohort health data**. The segmentation below uses three criteria:

1. **Job to be done** — research, quality improvement, teaching, or personal health understanding.
2. **Data constraint** — can they legally or practically upload records to a cloud platform?
3. **Buying path** — who approves, who pays, and how long it takes.

The initial target is the intersection of **research job + data constraint + short buying path**: university research teams and labs.

## 2. Priority segments

### Segment 1 — University medical research teams (primary)

- **Who:** principal investigators, clinical fellows, research nurses, biostatisticians in medical schools and academic medical centres.
- **Job:** turn a research question into a reproducible analysis using records, labs, genetics and notes.
- **Current tools:** REDCap, Excel, R/Python, PubMed, institutional statistics support, sometimes TriNetX or Truveta for cohorts.
- **Pain:** data wrangling, manual evidence assembly, inability to reproduce a previous analysis, difficulty defending methods to a reviewer.
- **Trigger:** a new study, a grant application, a revision with a reviewer request, a trainee who needs a workflow.
- **Budget holder:** PI, department chair, research office, grant.
- **Buying cycle:** 3–9 months (hypothesis); grant cycles dominate.
- **Objections:** "Is this validated?", "Will it work with our data?", "Is it secure?", "Can my biostatistician audit it?"
- **Fit:** high. The product's provenance and reproducibility map directly to academic review.
- **What must be true:** import from common formats; export to R/Python; local deployment; clear citation of methods.

### Segment 2 — Health-data science groups and labs (primary)

- **Who:** 2–20 person groups in biomedical informatics, clinical epidemiology, bioinformatics, health AI.
- **Job:** prototype and compare analyses quickly, without rebuilding data plumbing.
- **Current tools:** Jupyter, R, cloud notebooks, ad-hoc pipelines, model registries (sometimes).
- **Pain:** fragmented tooling, no standard evidence output, repeated model documentation work.
- **Trigger:** a new dataset, a publication deadline, a reproducibility failure, a student onboarding.
- **Budget holder:** group lead, department, core facility.
- **Buying cycle:** 1–6 months.
- **Objections:** "Will it lock me in?", "Can I see the code?", "Does it support my data model?"
- **Fit:** high, if code/export and local execution are strong.
- **What must be true:** transparent pipelines; model cards; no GUI-only workflow.

### Segment 3 — Laboratories and research cores (secondary)

- **Who:** clinical labs, genomics cores, pathology-adjacent research labs, biomarker groups.
- **Job:** standardise interpretation and reporting across projects.
- **Current tools:** instrument software, Excel, LIMS, custom scripts.
- **Pain:** inconsistent reports, manual QC, difficulty linking lab results to clinical context.
- **Trigger:** accreditation, a new assay, a multi-site study.
- **Buying cycle:** 6–12 months.
- **Objections:** "Is this clinical-grade?", "Does it integrate with our LIMS?"
- **Fit:** medium. CURA MIND is not a LIMS or a clinical-grade interpreter; it can complement, not replace.
- **What must be true:** explicit non-clinical positioning; import/export; audit trail.

### Segment 4 — Privacy-restricted research institutions (secondary, high-value)

- **Who:** institutions with cloud restrictions, sensitive-data cooperatives, ethics-heavy research groups.
- **Job:** analyse data without it leaving the environment.
- **Current tools:** on-prem R/Python, air-gapped systems, manual processes.
- **Pain:** cloud vendors cannot be approved; internal tooling is expensive to maintain.
- **Trigger:** a project blocked by a cloud restriction; a data-governance review.
- **Buying cycle:** 6–18 months.
- **Objections:** "Prove it is local", "What are the dependencies?", "Who patches it?"
- **Fit:** high strategically, slow commercially.
- **What must be true:** no telemetry without consent; dependency review; reproducible offline install; security documentation.

### Segment 5 — Small clinical-informatics / quality teams (tertiary)

- **Who:** quality-improvement leads in small hospitals or specialty departments.
- **Job:** readmission, liver/metabolic risk, or chart-review quality projects.
- **Current tools:** chart review, spreadsheets, vendor reports.
- **Pain:** no analyst capacity; opaque vendor metrics.
- **Trigger:** a quality report, an accreditation, a budget cycle.
- **Buying cycle:** 3–12 months.
- **Objections:** "Is this a medical device?", "Will it integrate with our EHR?"
- **Fit:** medium-low until import and packaging mature.
- **What must be true:** research-use labelling; no diagnostic claim; local pilot.

### Segment 6 — Engaged patients / rare-disease communities (exploratory)

- **Who:** patients with complex records, caregivers, rare-disease advocates.
- **Job:** understand their own longitudinal data and prepare for specialist conversations.
- **Current tools:** portals, PDFs, spreadsheets, community forums.
- **Pain:** fragmented records; opaque lab results; distrust of chatbots.
- **Trigger:** a new diagnosis, a second opinion, a clinical trial search.
- **Buying cycle:** self-serve, low price, high churn risk.
- **Objections:** "Is this safe?", "Will it diagnose me?", "Can my doctor use it?"
- **Fit:** medium strategically, low near-term revenue.
- **What must be true:** plain language; strong privacy; no diagnosis claims; clinician-ready export.

## 3. Segment scorecard

| Segment | Pain | Willingness to pay (hypothesis) | Accessibility | Strategic fit | Priority |
|---|---|---|---|---|---|
| University research teams | High | Medium | Medium | High | **1** |
| Health-data science groups | High | Medium | High | High | **2** |
| Laboratories / cores | Medium | Medium | Low | Medium | 4 |
| Privacy-restricted institutions | High | High | Low | High | **3** |
| Small informatics teams | Medium | Low–medium | Medium | Medium | 5 |
| Engaged patients | High | Low | High | Medium | 6 (exploratory) |

## 4. Buyer personas

### "Dr. Reyes" — clinical researcher

- Associate professor, nephrology; 8 papers/year; uses Excel and R; has a biostatistician one day a week.
- Wants a defensible analysis for a revision; will not upload patient data to a startup.
- Decision: influenced by reproducibility and local deployment; blocked by import effort and institutional security review.
- Message: "Run the analysis locally, show your sources, export the methods."

### "Sam" — health-data scientist

- PhD in biomedical informatics; builds pipelines; sceptical of GUIs; evaluates tools in an afternoon.
- Wants an API/code path, versioning, and the ability to inspect every transform.
- Decision: adopts if the pipeline is transparent and exportable; rejects lock-in.
- Message: "A reproducible workspace, not a black box; take the code with you."

### "Dr. Okafor" — privacy officer / research IT

- Approves software for sensitive data; asks about data flows, dependencies, retention, subprocessors.
- Wants no mandatory cloud, no telemetry surprises, a clear data map, and a patch process.
- Decision: can block any purchase; needs documentation more than features.
- Message: "Local by architecture, auditable by design."

### "Maya" — patient / caregiver

- Manages records for a family member with a rare condition; has 200 PDFs and 6 portals.
- Wants a timeline, explained labs, and questions to ask a specialist.
- Decision: adopts if it is understandable and trustworthy; abandons if it feels like a research tool.
- Message: "Your records, linked and explained — with sources you can check."

## 5. Anti-segments (do not target now)

- **Large hospital EHR buyers** — procurement, certification and integration requirements are out of scope.
- **Health insurers / employers** — misaligned incentives and privacy risk; would undermine patient trust.
- **Pharma RWD buyers** — population-scale data and regulatory evidence are required; CURA MIND cannot supply them.
- **Radiology / pathology departments** — regulated imaging AI is out of scope.
- **Medical billing / coding teams** — different product and risk profile.
- **General consumers seeking diagnosis** — unsafe and outside the product's evidence posture.

## 6. Segment research plan

| Question | Method | Sample | Decision it informs |
|---|---|---|---|
| What does a real analysis cost in time? | Shadowing + time log | 8 researchers | Value proposition and pricing anchor |
| Will they pay, and from which budget? | Van Westendorp-style interviews + budget mapping | 15 PI/lab leads | Pricing and packaging |
| What blocks security approval? | Document review + interview | 5 privacy officers | Deployment and documentation |
| Can a new user complete a workflow unaided? | Usability test | 10 users | Onboarding and packaging |
| Does provenance change trust? | A/B task study | 20 users | Evidence UI investment |
| Do patients understand the output? | Comprehension test | 8 patients/caregivers | Consumer surface design |

Until these are complete, segment priority is a **working hypothesis**, not a validated plan.
