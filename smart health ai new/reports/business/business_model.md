# Business Model — Medical Research Intelligence Workspace

**Status:** pre-revenue hypothesis. Every commercial assumption is labelled. No market size, revenue or conversion figure in this document is validated.
**Date:** 19 November 2026

## 1. Positioning

CURA MIND is positioned initially as a **Medical Research Intelligence Workspace** for universities, medical research teams, laboratories and health-data science groups. It is not positioned as a hospital EHR add-on, a consumer diagnosis app, or a population data marketplace.

**One-line business definition:**

> A local-first software workspace that turns a patient or cohort's fragmented health data into evidence-linked, reproducible research assessments, sold to research teams that cannot or will not use population-scale cloud platforms.

## 2. The problem the business solves

Research teams spend disproportionate time on work that is not analysis:

- finding and reconciling records, labs, genetics and notes;
- re-implementing the same calculations;
- manually assembling citations and methods;
- producing outputs that a reviewer, ethics board or collaborator can trust;
- doing all of this without uploading sensitive data to a vendor cloud.

The product's job is to compress that work into a repeatable, inspectable workflow. The value is **time saved plus defensibility**, not a new diagnostic claim.

## 3. Value proposition by buyer

| Buyer | Job to be done | Value | Proof required |
|---|---|---|---|
| Principal investigator | Turn a research question into a defensible analysis | Faster iteration; reproducible outputs | A completed study on their data; exportable methods |
| Lab / core facility | Standardise analysis across projects | Consistency; audit trail; less rework | Templates; model cards; versioning |
| Health-data science group | Link multimodal data without a platform team | Local deployment; no data licence | Install in a day; no upload |
| University / department | Support research without enterprise cost | Low cost; teaching/research dual use | Procurement-friendly licence; privacy review |
| Clinical informatics team | Answer a quality question | Transparent readmission/risk analysis | Local pilot; report export |

## 4. Revenue model options

### Option A — Institutional licence (primary hypothesis)

- Annual licence per department or research group, deployed locally or in the institution's environment.
- Includes updates, evidence-source curation and support.
- **Why it fits:** universities prefer annual licences and local deployment; avoids per-patient pricing.
- **Assumption:** institutions will pay for provenance and local deployment even if the underlying models are modest. **Unvalidated.**

### Option B — Per-seat subscription (secondary)

- Monthly/annual seat for individual researchers, with a free local tier.
- **Why it fits:** low-friction adoption; aligns with individual workflows.
- **Risk:** research budgets are often institutional, not individual; seat churn can be high.

### Option C — Private deployment / support contract

- One-time deployment fee plus annual support for privacy-restricted institutions.
- **Why it fits:** high-trust segment; services fund early revenue.
- **Risk:** services-heavy, less scalable; must not become a consulting business by accident.

### Option D — Sponsored research / grants

- Grant-funded pilots with universities and public-health partners.
- **Why it fits:** aligns with the research mission; non-dilutive.
- **Risk:** slow; grant cycles; scope creep.

### Option E — Data/evidence partnership (later, carefully)

- Curated evidence packs or benchmark collaborations.
- **Why it fits:** leverages the provenance layer.
- **Risk:** any data monetisation can undermine the patient-ownership positioning. Treat as a last resort and never sell patient data.

**Recommended sequence:** A + C for the first 12 months, with a free local tier to seed adoption; B as an expansion motion; D for non-dilutive validation; E only if governance is unambiguous.

## 5. Cost structure

| Cost | Driver | Notes |
|---|---|---|
| Engineering | Product, data import, evidence curation, security | Largest cost; small team |
| Evidence curation | Source review, guideline updates, citation quality | Must be owned, not crowdsourced blindly |
| Cloud/infrastructure | Optional hosted deployments | Local-first reduces COGS |
| Support | Institutional deployments | Services-heavy early |
| Compliance/legal | Privacy review, terms, DPIA support | Local-first reduces but does not eliminate |
| Sales/marketing | Academic partnerships, conferences | Low-cost, relationship-led |
| Research | Validation, external benchmark, fairness | Necessary for credibility |

**Gross margin hypothesis:** high for local licences (software), lower for private deployments (services). No numeric margin is claimed without cost data.

## 6. Unit economics questions to resolve

1. What is the fully loaded cost of supporting one institutional deployment in year one?
2. How many seats does a typical department activate, and what is the retention after 6 months?
3. What is the sales cycle length for a university licence (hypothesis: 3–9 months)?
4. What fraction of pilots convert to paid (hypothesis: 25–40%, unvalidated)?
5. What is the cost of evidence curation per active customer?
6. Does a free local tier cannibalise paid seats or seed expansion?

These are **research questions**, not projections.

## 7. Go-to-market summary

- **Beachhead:** one or two research-intensive universities with an existing relationship and a concrete use case (readmission, liver/metabolic, multimodal record review).
- **Entry offer:** a paid or grant-funded pilot with a defined deliverable (e.g., a reproducible analysis and an evidence report).
- **Expansion:** department → lab → institution; add seats and private deployment.
- **Credibility engine:** the open benchmark, model cards, limitations and publications.
- **Avoid:** broad consumer marketing, hospital IT sales, and claims of diagnostic accuracy.

See `go_to_market.md` for the 90-day plan.

## 8. Moats and defensibility

| Moat | Strength | Why |
|---|---|---|
| Provenance schema and accumulated evidence | Medium–high | Switching cost grows with every project |
| Local-first deployment | Medium | Hard for cloud incumbents to match without cannibalising |
| Domain workflows (liver, metabolic, infection, readmission) | Medium | Specific, validated calculations; not generic chat |
| Reproducible benchmark and model cards | Medium | Trust asset; hard to fake |
| Academic relationships | Medium | Slow to build, slow to lose |
| Model weights | Low | Commodity; not a moat |
| UI | Low | Copyable |

## 9. Key metrics (define before selling)

- **Activation:** a user imports a record and completes one evidence-linked assessment.
- **Time-to-first-value:** median minutes from install to first completed assessment.
- **Evidence engagement:** % of sessions where the evidence panel is opened.
- **Repeat use:** weekly active researchers per licensed department.
- **Defensibility:** % of outputs exported with provenance.
- **Trust:** support tickets about "where did this number come from" (should fall).
- **Revenue:** pilot conversion, annual contract value, renewal.

## 10. 12-month hypothesis roadmap

| Quarter | Focus | Milestone (hypothesis) |
|---|---|---|
| Q1 | Validation and packaging | 2 design-partner universities; packaged local install; 15 interviews |
| Q2 | Pilot delivery | 2 paid/grant pilots; time-to-value < 30 min; evidence export |
| Q3 | Repeatability | 3 case studies; template library; first institutional licence |
| Q4 | Expansion | 5 paying institutions or equivalent; renewal evidence; external validation started |

No milestone is a promise. Each is contingent on pilot evidence.

## 11. Business risks (summary)

| Risk | Impact | Mitigation |
|---|---|---|
| No willingness to pay for provenance | Fatal | Test pricing early; anchor on time saved and grant deliverables |
| Data import too hard | High | Invest in FHIR/PDF import before scaling sales |
| Clinical overclaim / regulatory action | High | Research-use labelling; no diagnostic claims; legal review |
| Incumbent adds a local/evidence mode | Medium | Move fast on academic relationships and provenance depth |
| Services swamp product | Medium | Cap custom work; productise templates |
| Key-person dependency | Medium | Document architecture; cross-train; open artefacts |
| Evidence source drift | Medium | Curation owner; review cadence; visible retrieval dates |

See `risk_register.md` for the full register.

## 12. What must be proven before this is a business

1. A research team will complete a real project in the workspace and say it saved meaningful time.
2. A budget holder will pay for a local/evidence-first deployment.
3. The evidence output survives internal review (methods, citations, limitations).
4. The product can be installed and supported without the founder in the room.
5. The benchmark and provenance claims remain true after external scrutiny.

Until these are demonstrated, this document is a **structured set of hypotheses**, not a validated business model.
