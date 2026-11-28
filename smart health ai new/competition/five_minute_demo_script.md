# Five-Minute Demo Script

**Rule:** demo only what is verified working. Never type a number that is not computed. If a tool fails, show the failure and the validation behaviour — do not improvise.

**Pre-flight (5 minutes before):**
1. `npm run dev` from `E:\CURA MIND\smart health ai new`.
2. Open `/omni-ai`; confirm the status badge says **ready** and the panel shows **21 registered tools** across **11 agents**.
3. Open `/uci-readmission-evidence`; confirm the badge says **pipeline complete** (not pending).
4. Confirm the seeded demo data is present (medical records, labs, genetics, signals). Do not use a real patient record.
5. Disable notifications; close personal tabs.

---

## 0:00–0:20 — Frame

> "This is the existing CURA MIND application. Nothing has been redesigned or replaced. I am going to show two additive routes: OMNI AI, which executes the app's existing functions, and the UCI evidence page, which shows a real held-out benchmark."

Open the sidebar. Point to the preserved sections, then to **Analysis → OMNI AI Console**. Click it.

---

## 0:20–1:20 — Liver assessment and evidence

In the OMNI console, click the suggestion **"Run liver assessment"**.

**Say:** "OMNI maps this to the existing `assessLiverFibrosis` function. It is not writing a paragraph; it is calling the engine."

Point to:
- the agent badge and tool ID/timing line;
- the facts grid (score, inputs);
- the **Evidence** list;
- the limitations;
- the module link.

Then type or click **"Explain the evidence behind the liver result"**.

**Say:** "The explain tool re-reads the previous result and shows which inputs drove it. Every result is an evidence object: facts, sources, limitations, explanation."

Do **not** say "diagnosis". Say "assessment" or "research observation".

---

## 1:20–2:00 — Data quality and timeline

Click **"Check missing and conflicting data"**.

**Say:** "This runs the existing completeness and conflict selectors over the current workspace. It tells you what is missing before you trust a model."

Then click **"Show the patient's medical timeline"**.

**Say:** "The same data is linked longitudinally. Labs, records, genetics and signals are not separate silos."

If the timeline returns sparse data, acknowledge it: "The demo seed is intentionally small; the point is the linkage, not the volume."

---

## 2:00–2:40 — Readmission calculation

Click the suggestion:
**"30-day readmission risk for LOS 5 days, emergent admission, heart failure and diabetes, 2 ED visits"**.

**Say:** "This calls the existing readmission engine with explicit inputs. The result includes the contributing factors and the model's limitations."

Point to the inputs and the score. Then say:

> "This is a research score, not a clinical decision. The UCI benchmark later shows why: the best model's AUROC is 0.663 and its sensitivity at the chosen threshold is 0.394. It misses most readmissions. We show that."

---

## 2:40–3:10 — Literature with privacy screening

Click **"Find research about diabetes readmission"**.

**Say:** "OMNI screens the query for identifiers before it leaves the device, then queries Europe PMC. It returns citations with dates and source links."

If the network is unavailable: "The live source is down; OMNI fails visibly and falls back to curated sources. It does not invent a citation."

---

## 3:10–3:35 — Report generation

Click **"Generate a complete research report"**.

A JSON report downloads. Open it briefly.

**Say:** "The report contains the results and their evidence, not just prose. It is exportable because the user should be able to leave with their evidence."

---

## 3:35–4:05 — The confirmation gate

Type **"Freeze the current dataset as a new version"**.

A confirmation card appears with the action, dataset name, version, scope and preview.

**Say:** "This is the only consequential tool in the registry. It will not run until I confirm. There is no SQL, no shell, no arbitrary code path."

Click **Cancel**.

**Say:** "Read-only by default is not a policy statement; it is the design."

---

## 4:05–4:50 — The real benchmark

Navigate to **Real Research Cases → UCI Readmission Evidence**.

Point to:
- the **pipeline complete** badge;
- the held-out metrics table: HGB AUROC **0.663**, AUPRC **0.225**, balanced accuracy **0.608**;
- the prevalence baseline (0.500 / 0.111);
- the calibration table: logistic ECE **0.3529 → 0.0037** after Platt scaling; HGB slightly worse after calibration (**0.0054 → 0.0098**) — an honest negative result;
- the split table: 14,877 test encounters, 1,651 positives, patient-disjoint;
- provenance: SHA-256 `0689e7ec…df97`, seed 20261118, Python 3.12.10, scikit-learn 1.9.1.

**Say:** "This page refuses to render a number if the artifact is pending. The UI cannot invent a metric. The pipeline is one command and the hash is recorded."

---

## 4:50–5:00 — Close

> "The existing app is intact. OMNI executes 21 existing functions with evidence and an audit trail. The benchmark is real, modest and reproducible. No production deployment has been made — that requires approval."

Stop. Do not add a claim.

---

## Failure playbook

| Failure | What to do | What not to do |
|---|---|---|
| OMNI returns "needs input" | Show the validation card and fill the required field. | Do not invent a result. |
| Literature request fails | Show the error/fallback and explain privacy screening. | Do not read a fake citation. |
| UCI page says pending | Explain the artifact gate; show `research/uci_readmission/artifacts/`. | Do not quote metrics from memory. |
| Page does not load | Fall back to the audit documents and the artifact JSON. | Do not claim the demo worked. |
| A number looks wrong | Stop and inspect the artifact. | Do not explain it away. |

## Hard don'ts

- No real patient identifiers on screen.
- No "diagnosis", "clinically validated", "FDA-cleared", "state of the art".
- No comparison claim that CURA MIND is "better than Epic/Tempus/OpenEvidence".
- No confirmation of `dataset.freeze` during a demo unless it is a disposable environment and the action is intended.
