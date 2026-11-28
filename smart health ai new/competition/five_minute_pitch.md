# Five-Minute Pitch

**Speaker notes.** Target 5:00. `[pause]` marks a deliberate beat. Numbers are the real artifact values.

---

### 0:00–0:35 — The hook

Imagine you are a clinician-researcher. You have one patient in front of you, six portals, a folder of PDFs, a genetic report, and a lab trend that does not match the note. You have a question that matters. To answer it, you open a spreadsheet, then PubMed, then a calculator, then a chatbot that gives you a confident paragraph with no source.

`[pause]`

The problem is not that we lack AI. The problem is that we cannot **defend** what it says.

### 0:35–1:10 — The problem

The market has solved scale and it has solved scribing. Truveta, TriNetX, Flatiron and Tempus can see millions of patients. Abridge, Ambience, Nabla and Suki can write the note. Aidoc, Viz and PathAI can read the scan.

But when the unit is **one person** — one fragmented record, one research question, one team without a cloud licence — the evidence chain is still manual. And a conclusion you cannot trace is a conclusion you cannot use.

### 1:10–1:55 — The product

CURA MIND is a local-first medical research intelligence workspace. It links records, labs, biomarkers, genetics and device signals into one longitudinal view. Then it runs the clinical functions that already exist in the application — liver fibrosis, readmission risk, multi-disease risk, infection exposure, data quality, validation — and returns an **evidence object**:

`[count on fingers]`

conclusion, inputs, the function that computed it, the source, the version, the limitations, and a link to the module.

At the centre is **OMNI AI**. Not another chatbot. A deterministic orchestrator over 21 registered tools and 11 agent roles. It validates inputs, checks the authorization context, redacts identifiers, executes the existing function, and writes an audit event. Read-only by default. One consequential action — freezing a dataset — requires explicit confirmation. There is no SQL path, no shell path, no arbitrary code.

### 1:55–2:40 — The proof

We did not want to launch with a claim. So we ran a real experiment on the public UCI Diabetes 130-US Hospitals dataset. The task is 30-day readmission — not general diabetes diagnosis.

`[slow down]`

101,766 encounters. After excluding 2,423 death or hospice discharges, 99,343 encounters and 69,990 patients. A patient-disjoint 70/15/15 split. Preprocessing fitted on training only. Calibration fitted on validation. The test set touched once.

The best model, histogram gradient boosting, reached **AUROC 0.663** and **AUPRC 0.225**, against a prevalence baseline of 0.500 and 0.111. Calibration error after Platt scaling was 0.0037 for logistic regression. The full artifact, the SHA-256 and the model card are in the product.

`[pause]`

0.663 is not a headline. It is a benchmark. And we show it with its confidence interval, its operating point, and its limitations — because the point is not that we beat everyone. The point is that every number can be checked.

### 2:40–3:20 — Why this is different

OpenEvidence is excellent at literature, but it does not read the patient's record. Epic can see the record, but it cannot give a small research team a local, reproducible evidence chain. A general chatbot can write a paragraph, but it cannot execute `assessLiverFibrosis` or prove which dataset version produced a score.

Our defensible asset is not the model. It is the **provenance schema, the tool registry and the accumulated evidence**. Every project makes the workspace more valuable and harder to leave.

### 3:20–4:00 — The market and business

We are starting with a beachhead we can actually serve: university medical research teams and small health-data labs. They have the pain, the data and a budget line. They cannot use population platforms for one patient, and they will not upload sensitive records to a chatbot.

The model is an annual institutional licence, with a free local community tier and a paid pilot. Private deployment for privacy-restricted institutions. We do not sell data. We do not charge per patient. We do not claim to be a diagnostic device.

The first 90 days are simple: 15 interviews, 10 discovery calls, 2 paid pilots, 1 completed real analysis, 1 paid expansion. If those do not happen, we change the product — not the story.

### 4:00–4:35 — Traction and status

The application is built and working. The upgrade is additive: the original UI, routes, assistant, modules and research pages are preserved. Two new routes were added — the OMNI console and the UCI evidence page. The build passes. The experiment reproduces from a fixed dataset hash.

We have not deployed to production. We will not, without approval. That is deliberate: trust is the product.

### 4:35–5:00 — The close

Every healthcare AI company says it is trustworthy. Very few can show you the dataset hash, the split, the calibration, the source and the limitation behind a result — for one patient, on your machine.

`[pause]`

CURA MIND is the evidence layer for individual medicine. Not a bigger model. A defensible answer.

Thank you.

---

## Delivery notes

- Do not say "diagnoses", "clinically validated", "FDA-cleared" or "better than Epic".
- If asked about 0.663, say: "It is a hard, rare-outcome task. We report it honestly; the value is the evidence chain and workflow."
- If the demo fails, use the UCI page and the audit documents. Never improvise a metric.
- Keep the five-minute version to five minutes. The Q&A is where the depth belongs.

## One-line close (if time is short)

> "The big platforms see millions of patients. The scribes write the note. We make one patient's evidence defensible — locally."
