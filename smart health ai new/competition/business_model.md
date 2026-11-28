# Business Model (Competition Summary)

**Full documents:** `reports/business/business_model.md`, `customer_segments.md`, `pricing_hypotheses.md`, `go_to_market.md`, `risk_register.md`.
**Status:** pre-revenue hypotheses. No projection or market size is validated.

## 1. What the business is

CURA MIND is sold as a **Medical Research Intelligence Workspace** to universities, medical research teams, laboratories and health-data science groups. It is local-first and evidence-first, not an EHR add-on or a consumer diagnosis app.

**Value sold:** time saved plus defensibility. The buyer gets a reproducible, evidence-linked analysis they can present to a reviewer, ethics board or collaborator without uploading sensitive data to a cloud vendor.

## 2. Who pays

| Segment | Job | Buyer | Priority |
|---|---|---|---|
| University research teams | Turn a question into a defensible analysis | PI / department / research office | 1 |
| Health-data science labs | Standardise and reproduce analyses | Group lead / core facility | 2 |
| Privacy-restricted institutions | Analyse without cloud upload | Research IT / privacy office | 3 |
| Laboratories / cores | Standardise interpretation and reporting | Lab director | 4 |
| Small informatics teams | Quality/readmission analysis | Quality lead | 5 |
| Engaged patients / rare disease | Understand and prepare | Individual | Exploratory |

**Anti-segments:** large hospital EHR buyers, insurers/employers, pharma RWD buyers, radiology/pathology departments, billing/coding teams, consumers seeking diagnosis.

## 3. Revenue model

| Stream | Description | Status |
|---|---|---|
| **Institutional licence** (primary) | Annual department/institute licence, local deployment, updates, support | Hypothesis |
| **Per-seat subscription** | Individual researcher tier; free local community tier | Hypothesis |
| **Private deployment** | On-prem/air-gapped install + annual support | Hypothesis |
| **Sponsored research / grants** | Non-dilutive pilots with universities/public health | Hypothesis |
| **Services** | Import mapping, custom workflows, validation support | Opportunistic, capped |

**Sequence:** institutional licence + private deployment first; free local tier for adoption; grants for validation; no data sale, ever.

## 4. Packaging and price hypotheses (illustrative, not published)

| Tier | Price hypothesis | Notes |
|---|---|---|
| Community | Free | Local app, core tools, evidence export |
| Researcher | $29–59/month or $290–590/year | Individual PI/postdoc |
| Lab | $4,000–12,000/year | 3–15 seats, templates, onboarding |
| Department / Institution | $15,000–50,000/year | Private deployment, admin, support |
| Private deployment | $20,000–60,000 one-time + support | Security review, offline install |
| Services | Day rate / fixed scope | Capped to protect product focus |

**No per-patient pricing. No outcome-based pricing. No lifetime deals. No hidden telemetry. No data brokerage.**

## 5. Cost structure and margin logic

- **Largest cost:** engineering (product, import, evidence curation, security).
- **Evidence curation:** must be owned and reviewed; not crowd-sourced blindly.
- **Support:** services-heavy early; productise templates to reduce it.
- **Infrastructure:** local-first keeps COGS low; optional hosted deployments add cost.
- **Sales:** academic relationship-led, low cash but slow.

No numeric margin is claimed without cost data. The structural hypothesis is high gross margin on local licences, lower on private deployments.

## 6. Go-to-market

**Beachhead:** one or two research-intensive universities with a concrete use case (readmission, liver/metabolic, multimodal record review) and a privacy posture that favours local-first.

**Motion:**
1. Warm intro → 30-minute discovery (5 qualification questions).
2. Paid or grant-funded pilot (4–8 weeks, one question, one dataset, one evidence report).
3. Department licence.
4. Institutional/private deployment.

**Channels:** academic referrals, methods conferences, open benchmark/model card, research offices, grant partnerships, targeted LinkedIn. No consumer advertising until packaged.

**90-day gates:**
- 15 interviews and 10 discovery calls;
- 2 paid/grant pilots;
- 1 completed real analysis;
- 1 paid expansion or documented no-go.

## 7. Unit economics to resolve

1. Cost to support one institutional deployment in year one.
2. Activated seats and 6-month retention per department.
3. Academic sales-cycle length (hypothesis 3–9 months).
4. Pilot → paid conversion (hypothesis 25–40%, unvalidated).
5. Evidence-curation cost per active customer.
6. Whether a free tier cannibalises or seeds paid seats.

These are research questions, not projections.

## 8. Defensibility

- **Medium–high:** provenance schema, accumulated evidence, local deployment, academic relationships.
- **Medium:** domain workflows (liver, metabolic, infection, readmission), honest benchmark.
- **Low:** model weights, UI, "AI-powered" messaging.

The moat is the combination and the trust, not the model.

## 9. Risks that could kill the business

| Risk | Mitigation |
|---|---|
| No willingness to pay for provenance | Paid pilots early; anchor on time saved/grant deliverables |
| Data import too hard | Invest before scaling sales; measure activation |
| Clinical overclaim / regulatory action | Research-use labelling; legal review; no diagnostic claims |
| Academic cycles exceed runway | Grants; free tier; low burn |
| Services swamp product | Scope caps; productise repeat work |
| Incumbent ships local evidence mode | Move on relationships and depth; stay EHR-agnostic |
| Key-person dependency | Document, cross-train, open artifacts |

## 10. What must be proven

1. A real research team completes a real project and reports meaningful time saved.
2. A budget holder pays for a local, evidence-first deployment.
3. The evidence output survives internal review.
4. The product installs and supports itself without the founder present.
5. The benchmark and provenance claims survive external scrutiny.

Until then, this is a structured hypothesis — not a validated business.
