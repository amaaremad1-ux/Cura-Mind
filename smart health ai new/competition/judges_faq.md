# Judges FAQ

**Purpose:** direct answers to the questions a technical or business judge is most likely to ask. Every answer is grounded in the repository or the published audit. Where the honest answer is "we do not have that", it says so.

**Date:** 19 November 2026

---

## 1. What exactly did you build that did not exist before?

Two isolated additions:

1. **OMNI AI** (`/omni-ai`) — a deterministic orchestrator over 21 registered tools across 11 agent roles. Each tool is an adapter that calls an **existing** CURA MIND engine (liver fibrosis, readmission, multi-disease risk, exposure prophylaxis, benchmark, data selectors). It validates inputs, checks the authorization context, redacts identifiers, returns a structured evidence object, links to the owning module, and writes an audit event.
2. **The UCI readmission evidence pipeline and page** (`/uci-readmission-evidence`, `research/uci_readmission/`) — a reproducible 30-day readmission experiment on the public UCI dataset, with a patient-disjoint split, real held-out metrics, calibration, bootstrap confidence intervals, permutation importance, a model card, and a UI that refuses to display metrics unless the artifact says `complete`.

Everything else that already existed was preserved.

## 2. Is this a rebuild or a redesigned app?

No. The upgrade is strictly additive. Baseline commit `811e94d` was branched to `feat/additive-intelligence-omni`. The only tracked files modified are `.gitignore`, `src/App.jsx`, `src/data/navigation.js` and `vite.config.js` — 25 added lines, no removals. Two routes and two nav entries were added. No existing route, API, page, model, database schema, integration or workflow was renamed or deleted.

## 3. Is OMNI just ChatGPT with a new skin?

No, and the distinction is testable. OMNI does not generate clinical calculations as prose. It routes an intent to a static tool registry and executes a named function; the result is computed by that function. For example, "run liver assessment" calls the existing `assessLiverFibrosis`, which computes FIB-4, APRI and the NAFLD Fibrosis Score from recorded inputs. The returned object contains the facts, the inputs, the tool ID and timing, evidence, limitations and a module link. A language model is not in the calculation path. There is no SQL, shell or arbitrary code execution path, and the only write tool requires explicit confirmation.

## 4. Your AUROC is 0.663. Isn't that weak?

Yes, relative to headline claims — and that is the point. Thirty-day readmission is a rare, hard outcome (11.1% positive). We report the number with its 95% CI (0.6476–0.6767), the AUPRC (0.2249), the prevalence baseline (AUROC 0.500), a simple clinical baseline (0.6339) and two full models. At the selected threshold the sensitivity is 0.394: it misses most readmissions. We show that explicitly and state that it is not a deployable clinical rule. The contribution is the reproducible, leakage-controlled evidence chain — not state-of-the-art accuracy. Any team that claims a much higher number on this dataset should be asked for its split and preprocessing code.

## 5. Did you leak the test set?

No. The split is by `patient_nbr`: all encounters of a patient are in exactly one partition (70/15/15, seed 20261118), and patient-disjointness is asserted in code. Imputation, scaling and one-hot vocabulary are fitted on the training partition only. Threshold selection and Platt calibration use the validation partition only. The test partition is evaluated once. The test set has 14,877 encounters from 10,499 patients, with 1,651 positives.

## 6. Where did the dataset come from, and is it legitimate?

The dataset is **Diabetes 130-US Hospitals for Years 1999–2008** from the UCI Machine Learning Repository (DOI 10.24432/C5230J, CC BY 4.0). The official UCI ZIP could not be downloaded completely from this environment — the transfer stalled around 2 MB and the endpoint did not honour range requests. We fetched the CSV byte-for-byte from a public GitHub mirror using HTTP range requests and validated it: 19,159,383 bytes, 50 columns, 101,766 rows, no duplicate encounter IDs. The exact file's SHA-256 is `0689e7ec031237dc63031b938805c48377748761a3b26acab621567afa24df97`. The mirror URL and the retrieval method are disclosed in the artifact and on the page. We do not hide the substitution.

## 7. How do you protect patient privacy?

- The working application is local-first; there is no mandatory upload.
- OMNI redacts identifier-like values from tool output before rendering.
- External literature queries are screened for identifiers before leaving the device; only non-identifying medical topics are sent to Europe PMC.
- OMNI has no SQL, shell or arbitrary code execution path.
- Results reference counts and clinical values, not names or record identifiers.
- Audit events redact subject-like identifiers.

**Limitation we state openly:** local storage is not encrypted at rest, and the local audit log is not tamper-proof. We do not claim HIPAA/GDPR certification as a deployed product.

## 8. What happens if the AI hallucinates?

The clinical calculations are deterministic and are not produced by a model. Literature answers are citation-linked and carry retrieval dates; if the live source fails, OMNI fails visibly or falls back to curated sources — it does not invent a citation. Every result carries limitations. Where a tool lacks required inputs, it returns a structured "needs input" state rather than guessing. This does not make the system hallucination-proof for free-text summarisation, so the UI keeps the research-use notice visible.

## 9. What is the confirmation gate, and why does it matter?

Only one registered tool is consequential: `dataset.freeze`, which creates a versioned dataset manifest and writes to the application store. It cannot execute from a phrase alone. OMNI returns a confirmation card showing the action, dataset name, next version, scope and a preview of what will be written. The user must click **Confirm and run**; cancelling leaves the store unchanged. This is the design guarantee behind "read-only by default".

## 10. What stops prompt injection from imported records or papers?

Today: a static tool registry (no dynamic tool creation), no code/SQL/shell execution, confirmation gating for the only write, and external text treated as data rather than instructions. The orchestrator does not chain tools based on instructions found inside retrieved text. **Honest gap:** we have not yet run a formal adversarial prompt-injection test suite against untrusted documents at scale. It is listed in the risk register and the limitations. We would not deploy OMNI against arbitrary untrusted uploads without that testing.

## 11. Which of the 30 competitors do you actually compete with?

None head-on. Population data networks (Truveta 140M+, Epic Cosmos ~320M, TriNetX, Flatiron, Tempus, ConcertAI), ambient scribes (Abridge, Ambience, Nabla, Suki, Dragon, Oracle), regulated imaging/pathology (Aidoc, Viz, Qure, PathAI, Paige, Cleerly, Siemens, GE) and infrastructure (NVIDIA MONAI) serve different units, buyers and regulatory postures.

The nearest adjacencies are **OpenEvidence** (evidence-grounded knowledge, but no patient record and no execution), **Regard** (chart-wide insight, but diagnosis/coding-oriented and not local-first), **Epic AI** (patient + research data, but EHR-locked) and **Aetion** (regulatory-grade reproducibility, but population-scale and enterprise). CURA MIND is the individual-level evidence layer those products do not target.

## 12. What is your actual moat?

The combination of: (1) a patient-scoped multimodal data model, (2) a deterministic tool registry over existing clinical functions, (3) a uniform evidence envelope and (4) local-first execution. Each is copyable in isolation; the accumulated provenance and the breadth of the underlying app are not trivial to replicate. The model weights are not a moat, the UI is not a moat, and we say so.

## 13. Who pays, and have you proven willingness to pay?

The hypothesis is university research teams and small health-data labs, via annual institutional licences, a free local community tier and paid pilots; private deployment for privacy-restricted institutions. **We have not proven willingness to pay.** No projection, market size or conversion rate is claimed. The 90-day plan is explicit about the gates: 15 interviews, 10 discovery calls, 2 paid pilots, 1 completed real analysis, 1 paid expansion — and if those fail, the product changes, not the story.

## 14. Why not just use TriNetX, Truveta or Epic Cosmos?

Because they answer a different question. They are population-scale data networks: excellent for cohort discovery and regulatory evidence, priced and governed for institutions, cloud/data-network by construction. They are the wrong unit of analysis for one patient's fragmented record, they do not run this application's clinical functions, and they cannot run locally. We do not claim to match their scale.

## 15. Why not just use a general LLM chatbot?

A general chatbot can write a fluent paragraph, but it cannot (a) execute the app's validated calculators, (b) prove which dataset and model version produced a number, (c) link a conclusion to the source record and module, or (d) produce an auditable confirmation-gated action trail. Those are the product.

## 16. What is the regulatory status?

**Research and decision-support software, not a medical device.** There is no FDA clearance, CE mark or clinical validation, and the UI does not claim one. The UCI experiment is labelled a benchmark, not a device. We do not claim HIPAA or GDPR certification as a deployed product. Any diagnostic claim would be a material misrepresentation and is explicitly prohibited in the messaging guardrails.

## 17. What are the biggest limitations you have not solved?

1. **Data import quality** — the binding constraint on first value; FHIR/PDF import is future work.
2. **Single-dataset validation** — one US dataset from 1999–2008, random patient split, no temporal or external validation.
3. **No fairness audit** — subgroup performance across race, sex, age and payer is not reported.
4. **No prospective or outcome evidence** — no decision-curve analysis, no impact on readmissions.
5. **No automated test suite** — verification is build + artifact schema + manual smoke checks.
6. **Client-side execution** — OMNI runs over `AppDataContext`; the FastAPI backend is preserved but not yet wired to OMNI.
7. **Privacy gaps** — no encryption at rest; the local audit log is not tamper-proof.
8. **No Python lockfile with hashes** — versions are recorded in the artifact but dependency resolution could drift.

All eight are in the risk register with owners and triggers.

## 18. Can a third party reproduce your numbers?

Yes, with the same file. Run:

```powershell
.\.venv\Scripts\python.exe research\uci_readmission\download_mirror.py
.\.venv\Scripts\python.exe research\uci_readmission\run_experiment.py
```

The artifact records Python 3.12.10, scikit-learn 1.9.1, pandas 3.1.0, numpy 2.5.4, seed 20261118, 500 bootstrap resamples and 122 encoded features. The dataset SHA-256 must match `0689e7ec…df97`; the pipeline asserts schema and row counts. The model card and full JSON artifact are committed. Caveat: without a hashed lockfile, a different dependency resolution could change results at the margin.

## 19. What happens if the live demo fails?

We show the failure and the artifact. The UCI page is artifact-backed: if the JSON says `pending`, it renders no metrics. The artifact file, the model card and the audit documents are the fallback. We never improvise a number. The five-minute demo script includes an explicit failure playbook.

## 20. What is the roadmap, and what will you refuse to build?

**Next (0–3 months):** import quality (FHIR/PDF), exportable evidence bundles, 5–7 flagship workflows, 15 researcher interviews, packaged local install.
**Later (3–12 months):** optional encrypted collaboration, a unified dataset/model registry view, external validation on a second site, a fairness audit, a Python lockfile with hashes.
**Never:** imaging/pathology diagnosis, coding/CDI and revenue-cycle features, a population data network, diagnostic-device claims, per-patient pricing, data brokerage, or arbitrary code execution.

## 21. What was the single hardest correctness problem?

The UCI pipeline initially declared `max_glu_serum` and `A1Cresult` as categorical, but their missing values were encoded as floats, which crashed scikit-learn's encoder with a mixed str/float error. The fix was to treat them as numeric with explicit missing indicators and re-run. This is a good example of why the pipeline is code, not a notebook: the failure was visible and reproducible.

## 22. If you had to defend one sentence in front of a regulator, what would it be?

> "This is research software that executes published, inspectable calculations and displays a reproducible public-dataset benchmark with its limitations; it is not a diagnostic device and makes no clinical claims."

Everything in the product copy, the UCI page and this package is consistent with that sentence.

## 23. What would make you abandon this direction?

If research teams do not value provenance and reproducibility enough to pay for them, or if data import cannot reach first value quickly enough, the current wedge fails. The response would be to change the product — narrower workflow, different buyer — not to inflate claims. The strategy is only coherent if the evidence-first, local-first buyer exists.

## 24. What is the one thing judges should verify themselves?

Open `/omni-ai`, run the liver assessment, and check that the returned values come from the existing liver module rather than a generated paragraph. Then open `/uci-readmission-evidence`, verify the SHA-256 against the artifact on disk, and re-run the pipeline. Verification, not assertion, is the claim.
