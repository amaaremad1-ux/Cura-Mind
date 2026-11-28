# Blue Ocean — Strategy Canvas

**Status:** internal strategy hypothesis, grounded in the 30-platform audit. Scores are qualitative (0–5) and are not market research. They are intended to expose strategic choices, not to rank vendors.
**Date:** 19 November 2026

## 1. Why a blue-ocean frame is appropriate

Competing on population data scale, FDA-cleared imaging, EHR distribution or scribe accuracy would put CURA MIND on a red-ocean curve where every competitor has more capital, more data and more regulatory leverage. The audit shows a different demand pattern:

- Institutions buy **scale and workflow**.
- Individual researchers and engaged patients need **depth, provenance and ownership**.
- Existing tools force a trade-off between **trustworthy evidence** (OpenEvidence, UpToDate) and **the patient's own record** (EHR portals).
- Almost nothing offers **reproducible, patient-scoped reasoning with an auditable trail**.

The strategy is therefore not "better Epic". It is **a different value curve**: lower on population scale and automated documentation, dramatically higher on individual multimodal linkage, provenance, reproducibility and local ownership.

## 2. The canvas

Factors are the dimensions on which buyers compare offerings. Scores are 0 (absent) to 5 (category-leading, as publicly documented or as implemented in this repository).

| # | Competitive factor | CURA MIND | Epic AI | Tempus Lens | OpenEvidence | Abridge | Status quo (portal + PubMed + spreadsheet) |
|---|---|---|---|---|---|---|---|
| 1 | Population data scale | 1 | 5 | 5 | 1 | 1 | 1 |
| 2 | EHR integration depth | 2 | 5 | 3 | 0 | 4 | 1 |
| 3 | Regulated diagnostic status | 0 | 4 | 3 | 0 | 0 | 0 |
| 4 | Ambient documentation automation | 2 | 3 | 0 | 0 | 5 | 1 |
| 5 | Imaging / pathology AI | 0 | 1 | 3 | 0 | 0 | 0 |
| 6 | Individual multimodal linkage | 5 | 3 | 2 | 1 | 2 | 1 |
| 7 | Evidence provenance and citations | 5 | 2 | 3 | 5 | 3 | 2 |
| 8 | Explainability of patient-specific results | 4 | 2 | 2 | 3 | 2 | 1 |
| 9 | Reproducibility (hash, seed, model card) | 4 | 2 | 3 | 1 | 1 | 1 |
| 10 | Local / on-prem privacy | 5 | 1 | 0 | 0 | 0 | 3 |
| 11 | Breadth of clinical domains | 4 | 4 | 2 | 4 | 1 | 2 |
| 12 | Ease of setup | 4 | 2 | 1 | 5 | 3 | 2 |
| 13 | Price accessibility | 4 | 1 | 1 | 5 | 2 | 5 |
| 14 | Patient ownership and agency | 5 | 3 | 0 | 1 | 1 | 3 |
| 15 | Research workflow support | 4 | 3 | 5 | 3 | 0 | 1 |
| 16 | Auditability of AI actions | 4 | 2 | 2 | 1 | 1 | 1 |

### Reading the canvas

- CURA MIND's curve **diverges** from the enterprise platforms on factors 6–10, 14 and 16. It is deliberately **below** them on 1, 2, 3 and 5.
- Against OpenEvidence, CURA MIND is lower on simple knowledge lookup and price, but higher on patient-specific linkage and execution of clinical functions.
- Against Abridge, CURA MIND is far lower on documentation automation but far higher on reasoning and provenance.
- Against the status quo (portal + PubMed + spreadsheet), CURA MIND wins on linkage, provenance, explainability and reproducibility, at the cost of setup effort and trust-building.

## 3. Strategic profile (what the curve says)

The shape is **a deep spike, not a broad plateau**:

```
Individual multimodal linkage   █████
Evidence provenance             █████
Local privacy                   █████
Patient agency                  █████
Explainability                  ████
Reproducibility                 ████
Breadth of domains              ████
Research workflow               ████
EHR integration                 ██
Population scale                █
Regulated diagnostics           ▁
Imaging / pathology             ▁
```

A buyer who wants population cohorts or FDA-cleared imaging should not choose CURA MIND. A buyer who wants to understand one person's full record with an audit trail should not choose a population network. The strategy is only coherent if the second buyer exists in sufficient numbers.

## 4. Strategic hypotheses (to be tested)

| # | Hypothesis | Test | Disconfirming evidence |
|---|---|---|---|
| H1 | Research teams will pay for provenance and reproducibility even when the underlying model is modest. | Interviews with 15 labs; willingness-to-pay for a "model card + evidence export" tier. | Teams say the benchmark is irrelevant to their workflow. |
| H2 | Local-first deployment unlocks institutions that cannot use cloud RWD platforms. | 5 privacy-restricted research groups; security review. | All prospects already have a cloud path and do not care. |
| H3 | OMNI-style execution is more valuable than a better chat answer. | Task completion study: time to answer a multi-step question vs manual workflow. | Users prefer a single narrative answer and never click evidence. |
| H4 | Patient-owned record depth is a viable second segment. | 20 engaged patients with complex records; retention after 4 weeks. | Patients want simple summaries, not research-grade detail. |
| H5 | A published, honest benchmark increases trust more than a marketing claim. | Landing-page A/B: benchmark page vs outcome claims. | No measurable difference or lower conversion. |

These are **unvalidated commercial assumptions**, labelled as such, as required by the business-model directive.

## 5. What must be true for the curve to hold

1. **Data import must be good enough.** A beautiful provenance layer over incomplete records is not useful. FHIR/PDF import quality is the binding constraint.
2. **The evidence must be current and correct.** Curated sources need an owner and a review cadence; live literature retrieval must fail visibly, not silently.
3. **The app must never overclaim.** One "diagnosis" claim destroys the trust advantage. The UI must keep limitations and research-use notices visible.
4. **The local experience must be installable.** "Local-first" cannot mean "requires a data engineer". A packaged desktop or one-command deployment is part of the value curve.
5. **The benchmark must be reproducible by a third party.** Dataset hash, code, seed and environment must be published; otherwise provenance is theatre.

## 6. Strategic tensions to manage

| Tension | Risk if ignored | Mitigation |
|---|---|---|
| Depth vs usability | Product becomes a research IDE that only its authors can use. | OMNI natural-language entry point; progressive disclosure of evidence. |
| Local-first vs collaboration | Teams cannot share results. | Exportable evidence bundles; optional encrypted sync later, never mandatory. |
| Honesty vs marketing | Modest AUROC (0.663) is less exciting than a bold claim. | Sell trust and workflow, not accuracy. Publish limitations. |
| Breadth vs credibility | 40 pages can look like a demo, not a product. | Curate 5–7 flagship workflows with end-to-end evidence. |
| Openness vs safety | Tool execution can cause harm if extended carelessly. | Static registry, confirmation gate, no SQL/shell, no identifier exposure. |

## 7. Canvas conclusion

CURA MIND should **not** try to raise every line. It should raise the lines that matter to the evidence-first, local-first buyer, and **deliberately lower** the lines that define the enterprise red ocean. The strategy is credible only if the product is honest about what it does not do — which is why the audit, the limitations and the "not a device" notice are part of the strategy, not an afterthought.
