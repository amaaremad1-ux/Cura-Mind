# Pricing Hypotheses

**Status:** unvalidated. All figures are **illustrative hypotheses for interviews**, not published prices or financial projections.
**Date:** 19 November 2026

## 1. Pricing principles

1. **Charge for the workspace, not the patient.** Per-patient pricing is ethically and commercially wrong for a research tool and invites volume gaming.
2. **Keep a free local tier.** Adoption starts with a researcher trying the tool on their own data. A free tier is the top of the funnel and the proof of local-first credibility.
3. **Price the evidence, not the model.** The buyer pays for provenance, reproducibility, workflow and support — not for access to a commodity model.
4. **Make academic budgeting easy.** Annual licences, grant-friendly invoicing, department-level seats, no procurement-heavy minimums for small teams.
5. **Do not sell data.** Any data monetisation would destroy the patient-ownership position. This is a pricing non-negotiable.

## 2. Packaging hypotheses

| Tier | Who | What is included | Price hypothesis (illustrative) | Status |
|---|---|---|---|---|
| **Community** | Individual researcher, student, evaluator | Local app, core modules, OMNI read-only tools, UCI evidence page, export with provenance | **Free** | Recommended |
| **Researcher** | Individual PI or postdoc | Community + saved workspaces, report templates, priority evidence updates, email support | **$29–59 / month** or **$290–590 / year** | Test |
| **Lab** | 3–15 person research group | Researcher × seats, shared templates, audit export, onboarding session | **$4,000–12,000 / year** | Test |
| **Department / Institution** | University department or research institute | Lab + private deployment, SSO (if required), security documentation, named support, admin console | **$15,000–50,000 / year** | Test |
| **Private deployment** | Privacy-restricted institution | On-prem/air-gapped install, dependency review, upgrade service, training | **$20,000–60,000 one-time + annual support** | Test |
| **Services** | Any | Data import mapping, custom workflow, validation study support | **Day rate / fixed scope** | Opportunistic, capped |

Ranges are deliberately wide. The purpose is to elicit willingness to pay, not to anchor a final list.

## 3. Value metric options

| Metric | Pros | Cons | Verdict |
|---|---|---|---|
| **Seats** | Simple, predictable; aligns with academic licensing | Penalises collaboration; a lab may share one login | Primary for small tiers |
| **Projects / active workspaces** | Aligns with value; scalable | Hard to define and meter locally | Secondary add-on |
| **Deployment** | Captures institutional value | Coarse; may underprice large departments | Primary for institution |
| **Patients / records** | Intuitive to some buyers | Ethically fraught; incentivises volume; privacy concerns | **Reject** |
| **API calls / OMNI queries** | Usage-aligned | Unpredictable; penalises exploration; local metering is invasive | **Reject** for now |
| **Outcome / time saved** | Perfectly aligned in theory | Unmeasurable and gameable | **Reject** |

## 4. Willingness-to-pay research plan

### 4.1 Van Westendorp interviews (n ≈ 15)

Ask for the four price points: too cheap, bargain, expensive, too expensive. Segment by role (PI, lab lead, privacy officer). Do not pool segments blindly.

### 4.2 Gabor–Granger or choice-based test (n ≈ 60)

Present three packaged offers with different evidence/export/support levels. Estimate demand at each price. Include a "would recommend to a colleague" question.

### 4.3 Pilot-to-paid conversion

Offer 2–3 design partners a **paid** pilot at a discounted but non-zero price. Free pilots produce politeness, not willingness to pay. Record the budget line used.

### 4.4 Budget mapping

For each prospect, identify:
- the budget owner (PI, department, research office, grant);
- the budget cycle;
- whether software can be charged to a grant;
- the approval threshold that triggers procurement.

## 5. Competitive price anchors

| Alternative | Buyer cost | Implication |
|---|---|---|
| Enterprise RWD platform | High, contract-based | CURA MIND cannot compete on data; must be dramatically cheaper |
| Ambient scribe per clinician | Per-seat subscription | Not a direct substitute; do not price against it |
| OpenEvidence | Free to HCPs | Knowledge lookup alone cannot be monetised; the workspace must add record linkage/execution |
| Manual workflow (Excel + R + PubMed) | "Free" but costly in time | Anchor on time saved and grant deliverables, not licence comparison |
| Institutional BI/analytics team | Salaries + tools | Position as leverage for a small team, not a replacement |

No specific competitor price is asserted because list prices are often negotiated and not public.

## 6. Discounting and academic policy

- **Students/educators:** free Community tier; discounted Researcher tier.
- **Low-resource settings:** case-by-case free or cost-recovery deployment; do not use as a price anchor for high-income institutions.
- **Multi-year:** modest discount (hypothesis: 10–15%) for 2–3 year commitments; do not lock in unsustainably low prices.
- **Pilots:** charge a small fee, not zero; include a defined deliverable and success criteria.
- **Grants:** invoice milestones; provide letters of support; keep the licence separable from grant deliverables.

## 7. What not to do

1. **No per-patient pricing.** It conflicts with the privacy position and creates perverse incentives.
2. **No lifetime deals.** They starve the curation and support model.
3. **No outcome-based pricing.** The product cannot yet measure clinical or research outcomes reliably.
4. **No "AI accuracy" premium.** The UCI AUROC is 0.663; the value is provenance and workflow, not accuracy.
5. **No hidden telemetry.** Local-first must mean local; any usage data collection is opt-in and documented.
6. **No data sale or data brokerage.** Ever.

## 8. Pricing experiments and decision gates

| Experiment | Sample | Metric | Gate to proceed |
|---|---|---|---|
| E1: free vs paid pilot | 6 institutions | Pilot acceptance, completion | ≥50% accept a paid pilot |
| E2: seat vs department bundle | 12 buyers | Preferred package, price | Clear preference or viable split |
| E3: evidence export as premium | 20 users | Willingness to pay for export | ≥30% choose the higher tier |
| E4: support tier | 10 buyers | Renewal intent | Support is valued, not assumed |
| E5: price sensitivity | 60 respondents | Demand curve | A range with positive margin |

## 9. Financial model skeleton (to be filled with real data)

| Line | Definition | Status |
|---|---|---|
| New pilots / quarter | Paid or grant-funded | Unknown |
| Pilot → paid conversion | % within 6 months | Unknown |
| ACV (annual contract value) | Blended by tier | Unknown |
| Gross margin | Revenue − hosting/support/curation | Unknown |
| CAC | Sales + marketing / new customers | Unknown |
| Payback | CAC / monthly gross profit | Unknown |
| Churn | Annual logo/revenue churn | Unknown |
| Expansion | Seats or departments per account | Unknown |

No numeric projection is provided because the inputs do not exist. Any future projection must show these assumptions explicitly.

## 10. Pricing conclusion

The most defensible starting point is **free local Community + paid Lab/Institution licences + a paid pilot**, with prices tested rather than announced. The product should never price on patient volume and should never sell data. If buyers will not pay for provenance, reproducibility and local deployment, the business model — not the price — needs to change.
