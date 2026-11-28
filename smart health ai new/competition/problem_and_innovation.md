# Problem and Innovation

## 1. The problem, stated precisely

A research-minded clinician, a small health-data lab or an engaged patient trying to answer a real question about one person's health faces four failures:

1. **Fragmentation.** Records are in one portal, labs in another, genetics in a PDF, device data in an app, notes in a document. Linking them is manual.
2. **Evidence assembly.** The calculation is the easy part; finding the guideline, checking the date, citing the source and explaining the uncertainty is the slow part.
3. **Reproducibility.** A result produced in a spreadsheet or notebook cannot be re-run or defended six months later. There is no dataset hash, seed or model card.
4. **Trust.** General chatbots produce fluent answers with no record access and no audit trail. Enterprise platforms produce governed answers, but at population scale, cloud-only, with enterprise pricing.

The market has solved pieces. It has not solved the **individual-level evidence chain**.

## 2. Why existing categories fail the target user

| Category | What it does well | Why it fails the target user |
|---|---|---|
| **Population RWD** (Truveta, TriNetX, Flatiron, Tempus, ConcertAI, Aetion) | Scale, cohort discovery, regulatory-grade evidence | Wrong unit of analysis; expensive; cloud/data-network model; not a local patient workspace. |
| **Ambient documentation** (Abridge, Ambience, Nabla, Suki, Dragon, Oracle, Epic) | Note capture, coding, workflow | Automates text, not cross-domain reasoning; no reproducible benchmark; EHR-bound. |
| **Imaging / pathology AI** (Aidoc, Viz, Qure, PathAI, Paige, Cleerly, Siemens, GE) | Regulated detection and triage | One modality; capital-intensive; irrelevant to a lab/record question. |
| **Knowledge tools** (OpenEvidence) | Fast, cited literature | No patient record; no execution of clinical functions; not a workspace. |
| **Consumer portals / chatbots** | Accessible | Shallow, siloed, uncited, unauditable; diagnosis-adjacent risk. |
| **DIY** (portal + PubMed + Excel/R) | Full control | Slow, error-prone, no linkage, no reusable evidence object. |

## 3. The innovation

### 3.1 A different unit of value

The product does not sell a prediction. It sells an **evidence object**:

> conclusion + inputs + function used + source + version + limitations + explanation + link to the owning module.

That object is produced by executing existing CURA MIND functions through a deterministic orchestrator. It is not generated as prose.

### 3.2 OMNI AI: execution, not conversation

- **Static tool registry:** 21 tools, 11 agent roles. Each tool is an adapter over an existing engine or selector.
- **Deterministic routing:** intent matching selects a tool; no free-form code generation.
- **Input validation:** missing fields produce a structured "needs input" state, not a guess.
- **Authorization context:** the existing app context is checked; identifiers are redacted.
- **Confirmation gate:** only `dataset.freeze` is consequential and requires explicit confirmation.
- **Audit:** every executed action is recorded in the existing audit trail.
- **No dangerous execution:** no SQL, no shell, no arbitrary code; external queries are screened for identifiers.

### 3.3 Evidence-linked intelligence

- Uniform evidence envelope across tools.
- Curated authoritative sources plus live Europe PMC retrieval with dates and source quality.
- Dataset and model passports for the research pipeline.
- A UI that refuses to render pending metrics.
- Longitudinal timeline and multimodal linking across labs, genetics, records and signals.

### 3.4 A real benchmark

The UCI 30-day readmission experiment is deliberately small, reproducible and honest:

- 101,766 encounters → 99,343 after death/hospice exclusion;
- patient-disjoint 70/15/15 split;
- training-only preprocessing;
- calibration fitted on validation;
- one held-out test evaluation;
- best AUROC 0.663, AUPRC 0.225 — modest, reported with CIs and limitations.

## 4. What is genuinely new

1. **A deterministic orchestrator over a broad existing clinical/research app.** The audit found no public equivalent with the same combination of static tool registry, evidence envelope and confirmation gating.
2. **Artifact-gated evidence display.** The UI cannot show a number the pipeline did not produce.
3. **Patient-scoped multimodal provenance.** Individual-level linkage with an auditable chain, not population-scale lineage.
4. **A "what this cannot tell you" output.** Limitations are part of the result, not fine print.

## 5. What is not new (and is not claimed)

- Risk scores, liver fibrosis formulas, readmission models and literature retrieval all exist elsewhere.
- The application's modules existed before this upgrade; OMNI connects them rather than replacing them.
- The UCI dataset is public and widely used; the contribution is the reproducible pipeline and the evidence presentation, not the dataset.
- The benchmark is not state of the art and is not presented as such.

## 6. Why now

- **Ambient AI has commoditised documentation.** The next differentiator is trust in the reasoning layer.
- **Evidence transparency is becoming a product feature** (OpenEvidence EvidenceGrade, Abridge linked evidence, Regard traceability).
- **Local-first is viable** on commodity hardware for tabular/clinical models, while cloud costs and data-governance friction rise.
- **Research teams are under pressure** to demonstrate reproducibility and data governance; a local evidence workspace fits that pressure.

## 7. The innovation test

A sceptical reviewer should ask: *"Is this just a wrapper around an LLM?"*

The answer is testable: open the OMNI console, run a liver assessment, inspect the returned facts, the tool ID, the evidence list, the limitations, the audit event and the module link. The result is computed by the existing `assessLiverFibrosis` function, not written by a model. Then open the UCI page and check the SHA-256 against the artifact. That is the difference between an innovation claim and a demo.
