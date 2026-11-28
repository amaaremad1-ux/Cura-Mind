# Go-to-Market Plan

**Status:** 90-day hypothesis-led plan. No channel performance is validated.
**Date:** 19 November 2026

## 1. Beachhead

**Primary beachhead:** one research-intensive university or academic medical centre with:
- an existing relationship or warm introduction;
- a concrete, bounded use case (30-day readmission, liver/metabolic risk, or multimodal record review);
- a PI who owns the problem and a research office that can sign a small agreement;
- a privacy posture that makes local-first an advantage, not a nice-to-have.

**Secondary beachhead:** a health-data science group that can evaluate the reproducibility and export path in days.

Do not start with a hospital IT department, a pharma RWD buyer, or a consumer app store. Those channels require capabilities CURA MIND does not have.

## 2. Positioning and message hierarchy

### Primary message

> **Evidence-first, local-first medical research intelligence.** Import a patient or cohort record, run transparent analyses, and export conclusions with their sources, model version and limitations.

### Supporting messages (in order)

1. **Provenance** — every result shows where it came from and what it cannot prove.
2. **Reproducibility** — dataset hash, seed, model card, version.
3. **Local-first** — no mandatory upload; designed for sensitive data.
4. **Depth** — labs, genetics, records and signals linked in one timeline.
5. **OMNI** — one console that executes existing functions, not a generic chatbot.

### Proof assets

- The public UCI benchmark page with real metrics and limitations.
- A 5-minute demo on a synthetic or consented record.
- A one-page methods/export sample.
- The competitor audit and gap analysis (for credibility with sophisticated buyers).

## 3. Sales motion

### Stage 0 — Warm intro / inbound

- Source: academic network, conference, LinkedIn, referral, open benchmark page.
- Goal: a 30-minute discovery call.

### Stage 1 — Discovery (30 min)

Qualify with five questions:
1. What research question are you trying to answer?
2. Where does the data live, and can it leave the environment?
3. How do you currently assemble evidence and methods?
4. Who reviews the output, and what would they challenge?
5. What budget and timeline exist?

Disqualify if: no data access, no research use case, or a requirement for diagnostic clearance.

### Stage 2 — Paid pilot (4–8 weeks)

- Scope: one question, one dataset, one evidence report.
- Deliverable: a completed analysis + export + walkthrough.
- Price: discounted but non-zero; grant invoicing if needed.
- Success criteria agreed in writing (time saved, reproducibility, reviewer acceptance).

### Stage 3 — Department licence

- Expand from one project to a lab/department.
- Include onboarding, templates and support.
- Land-and-expand: seats, projects, private deployment.

### Stage 4 — Institutional / private deployment

- Security review, dependency documentation, offline install.
- Annual licence + support.

## 4. Channels

| Channel | Why | Effort | Measure |
|---|---|---|---|
| **Academic referrals** | Trust travels through departments | Low cost, high effort | Intro → discovery rate |
| **Conferences / methods meetings** | Buyers learn methods here | Medium | Qualified conversations |
| **Open benchmark + model card** | Credibility and inbound | Medium | Page → demo requests |
| **LinkedIn / research communities** | Targeted reach | Low | Reply rate, not impressions |
| **University research offices** | Budget path | Medium | Approved-vendor status |
| **Grant partnerships** | Non-dilutive validation | High | Funded pilots |
| **Open-source / code export** | Credibility with data scientists | Medium | Forks, issues, citations |

Avoid paid consumer advertising until the product is packaged and the segment is validated.

## 5. 90-day plan

### Days 1–30 — Evidence and conversations

- Finalise the benchmark page and one-page methods summary.
- Recruit 15 interviews (8 clinicians/researchers, 3 lab leads, 2 privacy officers, 2 patients).
- Build a list of 30 warm prospects across 5 universities.
- Run 10 discovery calls.
- Publish one technical note: "What a reproducible readmission benchmark actually shows" (using the real UCI metrics and limitations).
- **Gate:** at least 3 credible pilot candidates.

### Days 31–60 — Design partners

- Select 2 design partners; sign paid or grant-funded pilots.
- Run a time-to-answer study on their real workflow vs the workspace.
- Instrument the evidence panel and export usage.
- Fix the top 3 import/workflow blockers.
- **Gate:** at least 1 pilot completes a real analysis and asks for a second.

### Days 61–90 — Repeatability

- Convert one pilot to a department licence or a funded extension.
- Produce a case study with the partner's approval (methods, time saved, limitations).
- Package the local install and onboarding checklist.
- Start a second wave of 10 discovery calls using the case study.
- **Gate:** a repeatable pilot offer and a signed or verbally committed paid expansion.

## 6. Pilot design

| Element | Requirement |
|---|---|
| Question | One bounded research/quality question |
| Data | Partner-provided, consent/ethics approved, local |
| Scope | 4–8 weeks, one analyst + one PI |
| Deliverable | Evidence report + exported methods + walkthrough |
| Success metric | Time saved, reviewer acceptance, reproducibility check |
| Commercial | Paid pilot (discount acceptable); grant invoicing allowed |
| Exit | Licence proposal or a documented no-go |

Do not run free, open-ended pilots. They consume support and produce no pricing signal.

## 7. Objection handling

| Objection | Response |
|---|---|
| "Is this clinically validated?" | "No. It is research decision-support, not a diagnostic device. Here is the real held-out benchmark, including its limits." |
| "Will it work with our EHR?" | "We import records; we do not require EHR certification. We will scope the import with you in the pilot." |
| "Is our data safe?" | "The core application runs locally; no upload is required. Here is the data-flow document and dependency list." |
| "Why not just use ChatGPT?" | "A general model does not execute your clinical functions or produce a reproducible evidence object. We do, and we show the source." |
| "Why not TriNetX/Truveta?" | "They are population networks. We are the depth layer for one patient or a small cohort, with local ownership." |
| "Can I see the code?" | "Yes — the pipeline and model card are inspectable; export is part of the product." |
| "Your AUROC is only 0.663." | "Correct. We report it honestly. The value is the evidence chain and workflow, not a claim of superior accuracy." |

## 8. Content plan (90 days)

1. **Technical note:** reproducible UCI readmission benchmark — method, metrics, calibration, limitations.
2. **Methods brief:** what an evidence object contains and why it matters.
3. **Case study (after pilot):** a real question, the workflow, the time saved, what failed.
4. **Short demo video:** 5 minutes, one record, one question, evidence panel, export.
5. **Privacy note:** local-first architecture and data flows.

All content must be reviewed for clinical overclaim before publication.

## 9. Funnel metrics

| Stage | Metric | Target (hypothesis) |
|---|---|---|
| Awareness | Qualified visits to benchmark page | 200/month by day 90 |
| Interest | Demo requests | 10/month |
| Discovery | Calls completed | 10 in 90 days |
| Pilot | Paid/grant pilots started | 2 |
| Completion | Pilots completed | 1–2 |
| Conversion | Paid expansion | 1 |
| Advocacy | Referrals / case study | 1 |

These are planning hypotheses, not forecasts.

## 10. Partnerships

- **University research offices:** approved-vendor path, privacy documentation.
- **Biostatistics / informatics cores:** referral and co-delivery.
- **Open-source communities:** code credibility, contributions, benchmarks.
- **Patient organisations:** later, only with a plain-language surface and clear safeguards.

Avoid partnerships that require diagnostic claims, data resale, or EHR certification before the product is ready.

## 11. GTM risks

| Risk | Mitigation |
|---|---|
| Long academic sales cycles | Start with grant-funded pilots; keep a free tier for bottom-up adoption |
| Pilot scope creep | Written scope and success criteria; cap custom work |
| Security review blocks local install | Prepare data-flow, dependency and patch documentation |
| Founder-led sales does not scale | Document the playbook after the first two pilots; hire slowly |
| Overclaim in marketing | Legal/clinical review; use the limitations page in every deck |
| Benchmark seen as weak | Reframe around trust and workflow; publish the limitations openly |

## 12. GTM conclusion

The first 90 days are not about revenue scale. They are about proving three things: a real research team will use the workspace on a real question, a budget holder will pay for it, and the evidence output survives review. If those are true, the channel can be expanded. If they are false, no amount of marketing will fix the product.
