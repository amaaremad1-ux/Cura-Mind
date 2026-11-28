# CURA MIND — Real-World Problem Study

**Prepared for:** CURA MIND additive intelligence programme  
**Research access date:** 2026-11-19  
**Repository baseline:** `feat/t0-foundation` (uncommitted T0 work on `cf80b40`), post-T0 review 2026-11-19  
**Phase:** T0 foundation implemented and verified locally. This document records the post-T0 review. No merge, push, migration, or deployment was performed.

**T0 update (2026-11-19):** F-01–F-04 are implemented and verified locally on `feat/t0-foundation` (uncommitted, on top of `cf80b40`). Verified: backend import succeeds and serves `/api/v1/health`; 16 pytest, 28 Vitest, and 3 Playwright smoke tests pass; lint exits 0; the production build passes; the configured provider key value is absent from the production bundle. `src/lib/dataStore.js` is the persistence seam (local default; server mode exposes health and patient profiles only); `src/lib/registry.js` registers the checksum-backed UCI benchmark and separates unregistered demo models; the unsupported `~25%` readmission claim is removed. No merge, push, database migration, or deployment was performed. T1 remains gated on explicit approval. Details: `CURA_MIND_POST_T0_30_PLATFORM_CHECKPOINT.md`.

**Rule applied.** The original brief and the expanded directive both state that the candidate problems are hypotheses, not predetermined conclusions. This study evaluates every candidate against evidence, alignment with the original brief, alignment with CURA MIND's verified assets, feasibility, measurable impact, differentiation, and risk. The selection is provisional until the capability is implemented and tested, and no claim of solution is made here.

---

## 1. Candidate reconciliation

The original brief lists ten candidates. The expanded directive lists nine. After merging duplicates, there are **ten unique candidates** plus **one delivery-level concern** (workflow inefficiency) that overlaps with research workflow inefficiency.

| # | Unique candidate | Original brief | Expanded directive |
|---|---|---|---|
| P1 | Fragmented medical data | ✓ | ✓ |
| P2 | Weak evidence traceability | ✓ | ✓ |
| P3 | Poor reproducibility | ✓ | ✓ |
| P4 | Inconsistent data quality and missingness | ✓ | ✓ |
| P5 | Model evaluation limitations | ✓ | ✓ |
| P6 | Dataset shift | ✓ | — |
| P7 | Conflicting scientific evidence | ✓ | ✓ |
| P8 | Lack of transparent AI outputs | ✓ | — |
| P9 | Difficulty comparing models fairly | ✓ | ✓ |
| P10 | Research workflow inefficiency | ✓ | ✓ |
| P11 | Unverifiable AI-generated medical conclusions | — | ✓ |
| P12 | Limited model reliability assessment | — | ✓ (overlaps P5) |

**Reconciliation note.** P2, P8, and P11 describe the same underlying failure from three angles: a conclusion that cannot be traced, explained, or verified. They are evaluated together as a cluster and, if selected, are phrased as one problem with three manifestations. P5 and P12 are likewise one problem. P4 and the expanded "medical data quality and missingness" are identical.

**Readmission and transition of care are not on either list.** The earlier working proposal selected transition-of-care fragmentation / readmission prediction. That selection is not supported by the primary specification as *the* problem. It is re-evaluated in section 7.

---

## 2. Evaluation criteria

| Criterion | Weight | What a high score requires |
|---|---|---|
| Evidence strength | 25% | Peer-reviewed literature and documented unmet need, not vendor marketing |
| Original-brief alignment | 20% | Named in the primary specification |
| CURA MIND asset fit | 20% | Existing modules can be extended rather than replaced |
| Additive feasibility | 15% | Can be built without rebuilding, with bounded dependencies |
| Measurable impact | 10% | A concrete before/after metric exists |
| Differentiation | 5% | Competitors do not already integrate the same capability across modules |
| Safety and risk | 5% | Low risk of unsupported clinical claims or privacy harm |

Scores are 1–5. The weighted total is indicative, not a substitute for judgement.

---

## 3. Candidate analyses

### P1 — Fragmented medical data

| Field | Assessment |
|---|---|
| Who experiences it | Patients moving between primary care, hospitals, laboratories, and specialists; clinicians reconstructing a history; researchers assembling cohorts |
| Why it matters | Missing or disconnected information causes duplicated tests, medication errors, and biased cohorts. Transition failures are a documented harm pathway (Jencks 2009; Kripalani 2007). |
| Supporting evidence | Kripalani 2007 (discharge communication deficits); Jencks 2009 (19.6% 30-day Medicare readmission, 34.0% at 90 days, $17.4B cost); Weiskopf & Weng 2013 (EHR data-quality dimensions); Truveta/TriNetX market evidence that normalization is a core product |
| Existing solutions | EHR vendors, health information exchanges, population data networks, normalization vendors |
| Remaining limitations | Enterprise access, cost, site participation, proprietary curation, and limited patient ownership |
| How CURA MIND could address it | Local multimodal record with provenance, normalization map for the vocabulary actually used, completeness scorecard, and honest parser boundaries |
| How it can be tested | Import fixtures with known missingness, duplicates, and unit conflicts; assert that the scorecard reports exact values |
| Measurable outcomes | Percentage of imported analytes mapped or flagged; completeness delta before/after a guided import; number of duplicate/conflicting records surfaced |
| Score | Evidence 4, alignment 5, asset fit 4, feasibility 3, measurability 4, differentiation 3, safety 3 → **3.7** |

### P2/P8/P11 — Weak evidence traceability, opaque AI, unverifiable conclusions

| Field | Assessment |
|---|---|
| Who experiences it | Clinicians acting on an AI summary; researchers citing a generated report; reviewers auditing a model; patients receiving an explanation |
| Why it matters | If a conclusion cannot be traced to its inputs, method, and sources, it cannot be safely acted on or scientifically defended. Fabricated citations and unsupported claims are a documented failure mode of language models (Ji 2023; Singhal 2023; Thirunavukarasu 2023). WHO guidance on large multimodal models explicitly calls for transparency, traceability, and human oversight. |
| Supporting evidence | Ji 2023 (hallucination taxonomy); Singhal 2023 (clinical knowledge but not verification); Thirunavukarasu 2023 (limitations in medicine); WHO 2024 LMM guidance; competitor evidence: Google cited timelines, Abridge confabulation work, OpenEvidence EvidenceGrade, Regard traceability |
| Existing solutions | Retrieval-augmented generation, citation UIs, evidence-grading products, audit logs |
| Remaining limitations | Citations are often document-level, not claim-level; retrieval does not prove support; grading is rarely transparent; cross-module binding is rare |
| How CURA MIND could address it | IS-1 Evidence Ledger: claim objects bound to source spans and grades; "no source" status; conflict flags; review queue; audit of every generated claim |
| How it can be tested | Fixtures with supported, unsupported, and conflicting claims; assert correct status; click-through from claim to source; tamper test on the audit chain |
| Measurable outcomes | Percentage of generated claims with a bound source; percentage marked "no source"; number of conflicts surfaced; time to trace a claim; reviewer acceptance rate |
| Score | Evidence 5, alignment 5, asset fit 5, feasibility 5, measurability 5, differentiation 5, safety 4 → **4.9** |

### P3 — Poor reproducibility

| Field | Assessment |
|---|---|
| Who experiences it | Researchers re-running an analysis; reviewers checking a report; teams onboarding to a project; anyone comparing a new result to an old one |
| Why it matters | Non-reproducible findings waste resources and undermine trust. Reproducibility failures are documented across fields (Ioannidis 2005; Begley & Ellis 2012; Open Science Collaboration 2015). Clinical prediction models add reporting and calibration failures (Collins 2024 TRIPOD+AI; Van Calster 2019). |
| Supporting evidence | The citations above; Aetion's market position around reproducible causal analysis; the UCI pipeline's own artifact discipline |
| Existing solutions | Notebooks, workflow managers, model cards, registered reports, analysis platforms |
| Remaining limitations | Tooling is fragmented; a report rarely binds data hash, code version, seed, method, and statistics in one object |
| How CURA MIND could address it | IS-7 Research Report Envelope with dataset hash, cohort definition, method, code commit, seed, statistics, limitations; registry-linked artifacts |
| How it can be tested | Re-run the same manifest twice and compare outputs; change the data hash and assert the report is invalidated |
| Measurable outcomes | Percentage of reports with a complete manifest; byte-identical re-run rate; number of invalidated stale reports |
| Score | Evidence 5, alignment 5, asset fit 5, feasibility 5, measurability 5, differentiation 4, safety 4 → **4.8** |

### P4 — Inconsistent data quality and missingness

| Field | Assessment |
|---|---|
| Who experiences it | Researchers building cohorts; clinicians interpreting a trend; model developers training on incomplete records |
| Why it matters | Missingness and measurement error bias models and conclusions (Sterne 2009; Weiskopf & Weng 2013). A model can appear accurate while relying on a field that is missing for half the cohort. |
| Supporting evidence | The citations above; Truveta's normalization and "verify" positioning; the UCI model's own missing-data handling |
| Existing solutions | Data-quality tools, EHR data warehouses, imputation libraries |
| Remaining limitations | Quality reports are often back-office; users of a model rarely see the missingness that shaped it |
| How CURA MIND could address it | IS-2 scorecard attached to every dataset and every report; unmapped-term flags; unit-conflict detection |
| How it can be tested | Fixtures with known missingness and unit conflicts; assert exact percentages and flags |
| Measurable outcomes | Fields with a completeness score; unmapped-term count; unit-conflict count; missingness disclosed in 100% of reports |
| Score | Evidence 4, alignment 5, asset fit 4, feasibility 4, measurability 5, differentiation 3, safety 4 → **4.2** |

### P5/P12 — Model evaluation limitations and limited reliability assessment

| Field | Assessment |
|---|---|
| Who experiences it | Model developers; clinicians considering a risk score; researchers comparing models; regulators |
| Why it matters | Discrimination alone is insufficient. Calibration, subgroup performance, and external validity determine whether a model is usable (Van Calster 2019; Kansagara 2011; Mahmoudi 2020; Collins 2024; Wolff 2019 PROBAST). |
| Supporting evidence | The citations above; the UCI model's modest AUROC (0.663) and the model card's explicit limitations |
| Existing solutions | Statistical packages, model-validation services, reporting guidelines |
| Remaining limitations | Tools are separate from the workflow; reports rarely enforce completeness; calibration and subgroups are omitted |
| How CURA MIND could address it | IS-4 Verification Workbench: calibration, Brier, subgroup metrics, temporal split, external validation slot, model comparison with identical-split enforcement |
| How it can be tested | Recompute the UCI calibration and subgroup metrics; assert refusal when labels or groups are absent |
| Measurable outcomes | Number of models with calibration and subgroup records; comparisons blocked on split mismatch; validation checklist completion rate |
| Score | Evidence 5, alignment 5, asset fit 4, feasibility 4, measurability 5, differentiation 4, safety 4 → **4.5** |

### P6 — Dataset shift

| Field | Assessment |
|---|---|
| Who experiences it | Deployed model owners; hospitals with different case mixes; researchers applying a model outside its derivation cohort |
| Why it matters | Performance degrades when the deployment population differs from training (Finlayson 2021). Silent degradation is a safety risk. |
| Supporting evidence | Finlayson 2021; TRIPOD+AI; the UCI model's random rather than temporal split |
| Existing solutions | Monitoring platforms, drift detectors, periodic revalidation |
| Remaining limitations | Requires production data and monitoring infrastructure that CURA MIND does not have |
| How CURA MIND could address it | Partially: a temporal-split option and a drift checklist in IS-4; not a production monitor |
| How it can be tested | Temporal split on the UCI data; synthetic drift fixture |
| Measurable outcomes | Temporal AUROC versus random-split AUROC; drift checklist completion |
| Score | Evidence 4, alignment 4, asset fit 2, feasibility 2, measurability 3, differentiation 3, safety 3 → **3.0** |

### P7 — Conflicting scientific evidence

| Field | Assessment |
|---|---|
| Who experiences it | Clinicians choosing between guidelines; researchers writing a review; anyone reading a confident AI answer |
| Why it matters | Evidence conflicts are common; presenting one answer as settled is misleading. Conflict detection is a safety feature, not a nice-to-have. |
| Supporting evidence | Ioannidis 2005; systematic-review heterogeneity literature; OpenEvidence's evidence grading as market evidence |
| Existing solutions | Systematic reviews, evidence-grading systems, guideline harmonization projects |
| Remaining limitations | Slow, manual, and rarely integrated into a point-of-work tool |
| How CURA MIND could address it | IS-1 conflict detector: group claims by topic, compare direction and grade, surface disagreement |
| How it can be tested | Fixtures with opposite conclusions; assert a conflict flag and both sources |
| Measurable outcomes | Conflicts surfaced per query; false-conflict rate on a labelled fixture; reviewer agreement |
| Score | Evidence 4, alignment 5, asset fit 4, feasibility 4, measurability 4, differentiation 5, safety 4 → **4.3** |

### P9 — Difficulty comparing models fairly

| Field | Assessment |
|---|---|
| Who experiences it | Researchers selecting a model; teams reviewing vendor claims; reviewers checking a benchmark |
| Why it matters | Comparisons across different splits, preprocessing, or metrics are misleading. Reporting standards exist precisely because this is common (Collins 2024; Liu 2020 CONSORT-AI; Wolff 2019). |
| Supporting evidence | The citations above; the audit finding that `Experiments.jsx` compares simulated metrics |
| Existing solutions | Benchmark suites, leaderboards, reporting checklists |
| Remaining limitations | Benchmarks rarely enforce identical splits and preprocessing; leaderboards reward selective reporting |
| How CURA MIND could address it | IS-4 comparison contract: same dataset hash, split manifest, preprocessing version, and metric definitions, or refusal |
| How it can be tested | Mismatched hashes are blocked; matched hashes produce a comparison table with uncertainty |
| Measurable outcomes | Percentage of comparisons with a complete manifest; blocked mismatches; reproducibility of the comparison |
| Score | Evidence 4, alignment 5, asset fit 5, feasibility 5, measurability 5, differentiation 4, safety 4 → **4.6** |

### P10 — Research workflow inefficiency

| Field | Assessment |
|---|---|
| Who experiences it | Researchers assembling data, computing statistics, formatting reports, and chasing sources |
| Why it matters | Time spent on repetitive work is time not spent on analysis. Documentation burden is well documented in clinical practice (Sinsky 2016); research workflow inefficiency is plausible but less precisely quantified in the literature reviewed. |
| Supporting evidence | Sinsky 2016 (adjacent documentation burden); competitor positioning around workflow automation; no strong direct quantification for research workflows in this pass |
| Existing solutions | Notebooks, automation scripts, research platforms |
| Remaining limitations | Automation can accelerate bad analysis; speed without verification is a risk |
| How CURA MIND could address it | IS-7 report builder and IS-5 OMNI workflows reduce manual assembly while preserving verification |
| How it can be tested | Time-on-task for a scripted report assembly before/after; error rate |
| Measurable outcomes | Minutes to assemble a report; manual steps; error rate |
| Score | Evidence 3, alignment 5, asset fit 4, feasibility 4, measurability 3, differentiation 3, safety 4 → **3.7** |

---

## 4. Scoring summary

| Rank | Candidate | Weighted score | Decision |
|---|---|---|---|
| 1 | P2/P8/P11 — Unverifiable medical AI conclusions (weak evidence traceability, opaque outputs) | **4.9** | **Primary problem** |
| 2 | P3 — Poor reproducibility | **4.8** | Secondary |
| 3 | P9 — Difficulty comparing models fairly | **4.6** | Secondary (within verification) |
| 4 | P5/P12 — Model evaluation limitations | **4.5** | Secondary (within verification) |
| 5 | P7 — Conflicting scientific evidence | **4.3** | Secondary (within evidence ledger) |
| 6 | P4 — Data quality and missingness | **4.2** | Supporting problem |
| 7 | P1 — Fragmented medical data | **3.7** | Supporting problem |
| 8 | P10 — Research workflow inefficiency | **3.7** | Outcome, not primary |
| 9 | P6 — Dataset shift | **3.0** | Future (P3) |

The top four candidates are tightly coupled: you cannot verify a conclusion without reproducibility, and you cannot compare models fairly without verification. They form one coherent programme rather than four separate projects.

---

## 5. Primary problem selection

> **Primary problem: medical and research conclusions produced or supported by the platform cannot be verified — users cannot determine which claims are supported by data, which are deterministic calculations, which are heuristic, and which are simulated, and there is no claim-level chain from a conclusion to its inputs, method, and sources.**

### Why this problem and not the others

1. **It is named, in substance, in both specifications.** The original brief names weak evidence traceability, lack of transparent AI outputs, and unverifiable conclusions; the expanded directive names unverifiable AI-generated medical conclusions explicitly.
2. **It matches CURA MIND's actual assets.** The platform already has a provenance object, a hallucination guard, an OMNI evidence layer, a guarded benchmark, deterministic calculators, and a reproducible UCI artifact. The problem can be addressed by extending what exists, not by importing a new infrastructure.
3. **It is feasible in additive scope.** Claim objects, source binding, grading, conflict flags, review queues, and report manifests are metadata and workflow work. They do not require imaging clearances, ASR, or population data.
4. **It produces measurable outcomes.** Percentage of claims with a bound source, percentage marked "no source," conflicts surfaced, time to trace, reproducibility rate, and reviewer decisions are all countable.
5. **It is a genuine differentiator in combination.** Individual features exist in the market (citations, evidence grading, audit logs). Binding them across clinical and research outputs, with refusal semantics and a registry, is not commonly integrated.
6. **It is ethically aligned.** It reduces the risk of acting on unsupported AI output. WHO guidance and the broader literature call for exactly this.

### What the selection does not claim

- It does not claim CURA MIND currently solves the problem.
- It does not claim competitors fail at it completely.
- It does not claim the evidence ledger is clinically validated.
- It does not claim that traceability guarantees correctness; a well-cited claim can still be wrong. Traceability makes the error auditable, not impossible.

---

## 6. Mission statement

> **CURA MIND's mission is to make every medical and research conclusion verifiable — bound to its data, method, and sources — so that researchers and clinicians can see what is known, what is uncertain, and what is missing.**

The mission is deliberately narrow. It does not promise diagnosis, treatment, or population-scale discovery. It promises evidence discipline.

---

## 7. Reconciliation: readmission, transition of care, and the primary problem

The earlier working proposal selected transition-of-care fragmentation / readmission prediction as the primary problem. The primary specification does not name either. This study resolves the conflict as follows.

| Question | Finding |
|---|---|
| Is readmission prediction a candidate problem in the brief? | No. It is not on either candidate list. |
| Is transition-of-care fragmentation a form of a named candidate? | Yes — it is a concrete instance of fragmented medical data (P1) and weak evidence traceability (P2) at a high-stakes moment. |
| Should readmission prediction be the primary problem? | No. The evidence shows readmission models are modestly discriminative (Kansagara 2011; Mahmoudi 2020; UCI AUROC 0.663), and the platform's heuristic is not validated. Making prediction the primary problem would overclaim. |
| What role should transition of care play? | A **demonstrator workflow** for the primary problem. The transition packet is where unverifiable conclusions cause immediate harm: a missing medication, an unsupported follow-up instruction, or an unexplained risk score. Building the packet forces the evidence ledger, data quality, and completeness audit to work together. |
| What happens to the readmission heuristic? | It remains a deterministic educational calculator, explicitly labelled as heuristic, and the trained UCI model remains a research benchmark. Neither is presented as a clinical predictor. |
| Does this change the product direction in the existing 30-platform report? | No. The report's conclusion — "an auditable transition-of-care packet and a reproducible research workspace" — is retained, but the **problem** is evidence verifiability and the packet is the **demonstration**, not the problem statement. |

This resolution preserves the earlier work without letting it override the brief.

---

## 8. Secondary problems

| Secondary problem | Why it is included | Where it is addressed |
|---|---|---|
| Poor reproducibility | Verification is meaningless if the analysis cannot be re-run | IS-7 Research Report Envelope; dataset hashes; seeds; code version |
| Model evaluation limitations | A verified claim about a model requires calibration and subgroup evidence, not only AUROC | IS-4 Verification Workbench |
| Difficulty comparing models fairly | Comparisons are a common source of misleading claims | IS-4 comparison contract with identical-split enforcement |
| Conflicting scientific evidence | A single confident answer can hide disagreement | IS-1 conflict detector |
| Data quality and missingness | Evidence is only as good as the data behind it | IS-2 quality scorecard |
| Fragmented medical data | The local record is the substrate for every claim | IS-2 import, normalization, provenance |

These are not separate products. They are components of one verification programme.

---

## 9. Evidence base

The following references support the problem selection. Bibliographic details should be re-verified against PubMed or the publisher before any external publication; they are cited here as established literature.

### Transition of care and readmission (used only for the demonstrator and the readmission benchmark)

1. Jencks SF, Williams MV, Coleman EA. Rehospitalizations among patients in the Medicare fee-for-service program. *N Engl J Med.* 2009;360(14):1418-1428. doi:10.1056/NEJMsa0803563.
2. Coleman EA, Parry C, Chalmers S, Min SJ. The care transitions intervention: results of a randomized controlled trial. *Arch Intern Med.* 2006;166(17):1822-1828. doi:10.1001/archinte.166.17.1822.
3. Kripalani S, LeFevre F, Phillips CO, Williams MV, Basaviah P, Baker DW. Deficits in communication and information transfer between hospital-based and primary care physicians. *JAMA.* 2007;297(8):831-841. doi:10.1001/jama.297.8.831.
4. Kansagara D, Englander H, Salanitro A, et al. Risk prediction models for hospital readmission: a systematic review. *JAMA.* 2011;306(15):1688-1698. doi:10.1001/jama.2011.1515.
5. van Walraven C, Dhalla IA, Bell C, et al. Derivation and validation of an index to predict early death or unplanned readmission after discharge from hospital to the community. *CMAJ.* 2010;182(6):551-557. doi:10.1503/cmaj.091117.
6. Donzé J, Aujesky D, Williams D, Schnipper JL. Potentially avoidable 30-day hospital readmissions in medical patients. *JAMA Intern Med.* 2013;173(8):632-638. doi:10.1001/jamainternmed.2013.3023.
7. Strack B, DeShazo JP, Gennings C, et al. Impact of HbA1c measurement on hospital readmission rates: analysis of 70,000 clinical database patient records. *Biomed Res Int.* 2014;2014:781670. doi:10.1155/2014/781670.
8. Mahmoudi E, Kamdar N, Kim N, Gonzales G, Singh K, Waljee AK. Use of electronic medical records in development and validation of risk prediction models of hospital readmission: systematic review. *BMJ.* 2020;369:m958. doi:10.1136/bmj.m958.

### Evidence traceability, transparency, and AI reliability

9. Ji Z, Lee N, Frieske R, et al. Survey of hallucination in natural language generation. *ACM Comput Surv.* 2023;55(12):248. doi:10.1145/3571730.
10. Singhal K, Azizi S, Tu T, et al. Large language models encode clinical knowledge. *Nature.* 2023;620(7972):172-180. doi:10.1038/s41586-023-06291-2.
11. Thirunavukarasu AJ, Ting DSJ, Elangovan K, et al. Large language models in medicine. *Nat Med.* 2023;29(8):1930-1940. doi:10.1038/s41591-023-02448-8.
12. World Health Organization. *Ethics and governance of artificial intelligence for health: guidance on large multi-modal models.* Geneva: WHO; 2024.

### Reproducibility, reporting, and model evaluation

13. Ioannidis JPA. Why most published research findings are false. *PLoS Med.* 2005;2(8):e124. doi:10.1371/journal.pmed.0020124.
14. Open Science Collaboration. Estimating the reproducibility of psychological science. *Science.* 2015;349(6251):aac4716. doi:10.1126/science.aac4716.
15. Begley CG, Ellis LM. Raise standards for preclinical cancer research. *Nature.* 2012;483(7391):531-533. doi:10.1038/483531a.
16. Collins GS, Moons KGM, Dhiman P, et al. TRIPOD+AI statement: updated guidance for reporting clinical prediction models that use regression or machine learning methods. *BMJ.* 2024;385:e078378. doi:10.1136/bmj-2023-078378.
17. Van Calster B, McLernon DJ, van Smeden M, Wynants L, Steyerberg EW. Calibration: the Achilles heel of predictive analytics. *BMC Med.* 2019;17(1):230. doi:10.1186/s12916-019-1466-7.
18. Wolff RF, Moons KGM, Riley RD, et al. PROBAST: a tool to assess the risk of bias and applicability of prediction model studies. *Ann Intern Med.* 2019;170(1):51-58. doi:10.7326/M18-1376.
19. Liu X, Cruz Rivera S, Moher D, et al. Reporting guidelines for clinical trial reports for interventions involving artificial intelligence: the CONSORT-AI extension. *Nat Med.* 2020;26(9):1364-1374. doi:10.1038/s41591-020-1034-x.

### Data quality, missingness, and dataset shift

20. Weiskopf NG, Weng C. Methods and dimensions of electronic health record data quality assessment: enabling reuse for clinical research. *J Am Med Inform Assoc.* 2013;20(1):144-151. doi:10.1136/amiajnl-2011-000681.
21. Sterne JAC, White IR, Carlin JB, et al. Multiple imputation for missing data in epidemiological and clinical research: potential and pitfalls. *BMJ.* 2009;338:b2393. doi:10.1136/bmj.b2393.
22. Finlayson SG, Subbaswamy A, Singh K, et al. The clinician and dataset shift in artificial intelligence. *N Engl J Med.* 2021;385(3):283-286. doi:10.1056/NEJMc2104626.

### Workflow burden (adjacent evidence)

23. Sinsky C, Colligan L, Li L, et al. Allocation of physician time in ambulatory practice: a time and motion study in 4 specialties. *Ann Intern Med.* 2016;165(11):753-760. doi:10.7326/M16-0961.

### Internal evidence

24. CURA MIND UCI model card: `research/uci_readmission/artifacts/model_card.json`.
25. CURA MIND UCI evidence artifact: `research/uci_readmission/artifacts/uci_readmission_evidence.json` (SHA-256 `4DA76E7C0289E725BC336CE513974934451E95680A410DC81A2CBD27FA507D11`).
26. CURA MIND repository audit: `CURA_MIND_EXISTING_CAPABILITIES_AUDIT.md`.

---

## 10. Test plan for the problem claim

The problem claim is not considered validated until the following are demonstrated:

| Test | Pass condition |
|---|---|
| Claim-source binding | A generated conclusion exposes at least one source with a locatable span, or an explicit "no source" status |
| Unsupported-claim handling | A deliberately unsupported claim is marked, not smoothed over |
| Conflict detection | Two contradictory sources produce a conflict flag with both sources |
| Reproducibility | The same manifest re-run produces identical statistics |
| Stale-report detection | Changing the dataset hash invalidates the report |
| Fair comparison | A model comparison with mismatched splits is blocked |
| Missingness disclosure | Every report states the completeness of every field used |
| Human oversight | Every consequential suggestion requires an explicit decision |
| Audit integrity | A modified audit event is detected by chain verification |
| Regression | The pre-change route smoke test still passes |

## 11. What remains uncertain

- Whether users will value click-through traceability enough to change behaviour.
- Whether the grading rubric can be made useful without becoming a pseudo-standard.
- Whether conflict detection can avoid excessive false positives.
- Whether the backend recovery can be completed without a schema migration. **T0 answer:** yes for SQLite; PostgreSQL/Alembic parity remains unresolved and is a P0 follow-on (N-01).
- Whether the first release's scope is small enough to finish before scope creep.
- Whether any external validation data can be obtained for the UCI model; without it, the benchmark remains internal.

These uncertainties are carried into the implementation plan as explicit risks, not hidden assumptions.
