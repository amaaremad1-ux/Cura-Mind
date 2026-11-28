# Risk Register

**Status:** living document. Scores are qualitative judgements (likelihood × impact, 1–5 each), not actuarial estimates.
**Date:** 19 November 2026
**Owner column:** role, not a named individual.

## 1. Scoring

- **Likelihood:** 1 rare, 2 unlikely, 3 possible, 4 likely, 5 almost certain.
- **Impact:** 1 negligible, 2 minor, 3 moderate, 4 major, 5 severe (existential, legal, or patient-safety relevant).
- **Score:** likelihood × impact. 15–25 critical, 8–14 high, 4–7 medium, 1–3 low.

## 2. Register

| ID | Category | Risk | L | I | Score | Current control / mitigation | Owner | Early warning |
|---|---|---|---|---|---|---|---|---|
| R01 | Clinical / regulatory | Product copy or UI implies diagnosis or clinical validation, triggering regulatory action or patient harm. | 3 | 5 | **15** | Research-use notice; no diagnostic claims; limitations on every OMNI result; legal review before marketing. | Product + Legal | A user or regulator describes the app as a diagnostic tool; marketing copy drifts. |
| R02 | Privacy | Re-identification or accidental exposure of patient identifiers through OMNI output, logs or external retrieval. | 3 | 5 | **15** | Identifier redaction; external queries screened; no identifier fields in literature queries; local-first default. Needs a formal privacy test. | Security | An identifier appears in a demo, log or report; a query contains an ID. |
| R03 | Model | UCI model or risk models are used outside their validation population, producing misleading conclusions. | 4 | 4 | **16** | Model card, limitations, non-device label, external-validation gap stated. | Research | A user applies the score to a different country/era without caveat. |
| R04 | Data provenance | Mirror dataset is not byte-identical to the official release, or licence terms are misstated. | 2 | 5 | **10** | SHA-256 recorded; row/column validation; official DOI and CC BY 4.0 stated; retrieval method disclosed. | Research | Hash mismatch; UCI changes the file; licence review finds a restriction. |
| R05 | Third-party | Europe PMC or another external source is unavailable, rate-limits, or changes schema. | 4 | 3 | **12** | Graceful failure; curated sources fall back; retrieval timestamp; no silent fabrication. | Engineering | Empty/error results; latency spikes. |
| R06 | AI safety | Prompt injection via imported records, notes or literature causes OMNI to take an unintended action. | 3 | 4 | **12** | Static tool registry; no arbitrary code/SQL; confirmation gate for writes; external text treated as data; no tool chaining from untrusted text. Needs adversarial tests. | Security | Unexpected tool selection; instruction-like text in a source. |
| R07 | Execution safety | A future tool adds a write or destructive action without a confirmation gate. | 2 | 5 | **10** | `consequential` flag required; review checklist; only `dataset.freeze` is consequential today. | Engineering | New tool without risk metadata; bypass of confirmation. |
| R08 | Privacy | Local storage is lost, corrupted or accessed by another local user. | 3 | 4 | **12** | Local persistence; export/backup guidance; no server dependency. No encryption-at-rest guarantee yet. | Product | User reports lost data; shared-machine use. |
| R09 | Reproducibility | Dependency drift changes results; a third party cannot reproduce the benchmark. | 3 | 4 | **12** | Versions recorded in the artifact; seed and hash fixed; model card. No lockfile for Python yet. | Research | Re-run differs; pip resolution changes. |
| R10 | Legal / AI Act | EU AI Act or FDA framing classifies the product differently than assumed. | 3 | 4 | **12** | Research-use positioning; no clinical claims; legal review before EU sales. | Legal | Regulatory guidance changes; a customer asks for a conformity statement. |
| R11 | Commercial | Buyers will not pay for provenance/reproducibility; pilots stay free. | 4 | 4 | **16** | Paid pilot design; willingness-to-pay research; anchor on time saved. | Commercial | Pilots request free extensions; budget owner disengages. |
| R12 | Commercial | Academic sales cycles exceed runway. | 4 | 4 | **16** | Grant-funded pilots; free tier; small initial contracts; keep costs low. | Commercial | No signed pilot after 90 days. |
| R13 | Product | Data import is too hard; users abandon before first value. | 4 | 4 | **16** | Import roadmap (FHIR/PDF); onboarding; time-to-value metric. Current import is a known gap. | Product | Activation < 30%; support tickets about formats. |
| R14 | Product | Too many pages/features dilute credibility; app looks like a demo. | 4 | 3 | **12** | Curate 5–7 flagship workflows; evidence-first messaging; do not market every page. | Product | Buyers ask "what is the actual product?" |
| R15 | Competition | Epic, Oracle or OpenEvidence adds patient-scoped evidence and local deployment. | 3 | 4 | **12** | Move on academic relationships and provenance depth; stay EHR-agnostic. | Strategy | Competitor announcement; lost pilot. |
| R16 | Competition | Foundation-model vendors commoditise orchestration. | 4 | 3 | **12** | Moat is the tool registry, provenance and domain functions, not the model. | Strategy | Buyers say "we can build this with an LLM". |
| R17 | Operational | Key-person dependency; only one person understands the pipeline/OMNI. | 4 | 4 | **16** | Documentation; model card; code comments; cross-training. | Engineering | Bus factor = 1; onboarding takes weeks. |
| R18 | Support | Services/custom work swamps product development. | 3 | 3 | **9** | Scope caps; fixed-scope pilots; productise repeat requests. | Commercial | >40% of time on bespoke work. |
| R19 | Security | Dependency or npm supply-chain vulnerability. | 3 | 4 | **12** | Minimal dependencies; lockfile; audit before release; no auto-update of critical packages. | Engineering | Advisory; unexpected package change. |
| R20 | Audit | Audit events can be deleted or altered locally, weakening the evidence claim. | 3 | 3 | **9** | Append-only UI convention; export; no server guarantee. Must not claim tamper-proof. | Engineering | User edits localStorage; audit gap. |
| R21 | Fairness | Risk models underperform for protected groups; no fairness audit. | 3 | 4 | **12** | Fairness page exists; UCI limitations state no fairness audit; do not deploy for decisions. | Research | Subgroup analysis shows a gap; user asks for demographic performance. |
| R22 | Evidence | Curated source list is stale or wrong. | 3 | 3 | **9** | Review cadence; retrieval dates; source quality labels; user feedback. | Research | Broken links; outdated guidance. |
| R23 | Reputation | The 0.663 AUROC is misread as "the app is inaccurate" and undermines trust. | 3 | 3 | **9** | Frame as a benchmark of a hard task; report baselines and CIs; explain the value is provenance/workflow. | Marketing + Research | Press or buyer focuses only on the number. |
| R24 | Ethics | Patient data used in a demo without consent. | 2 | 5 | **10** | Synthetic or consented data only; demo checklist; no screen recordings with identifiers. | Product | A demo contains a real record. |
| R25 | Accessibility | UI excludes users with disabilities or low digital literacy. | 3 | 3 | **9** | Semantic HTML, keyboard paths, plain language; audit before public launch. | Design | Usability test failures. |
| R26 | Legal | Terms/privacy policy do not match local-first behaviour. | 3 | 4 | **12** | Legal review; document data flows; no hidden telemetry. | Legal | Policy/code mismatch. |
| R27 | Data rights | Using the UCI dataset beyond CC BY 4.0 terms or implying endorsement. | 2 | 4 | **8** | Attribution, DOI, no endorsement claim, licence stated. | Research | Publisher or UCI objection. |

## 3. Heat map

```
Impact
  5 │ R01 R02          R04 R07 R24
  4 │ R06 R08 R09 R10  R03 R11 R12 R13 R17
    │ R19 R21 R26
  3 │ R05 R14 R15 R16  R18 R20 R22 R23 R25
    │ R22
  2 │
  1 │
    └──────────────────────────────────────
       1    2    3    4    5   Likelihood
```

## 4. Top risks requiring action now

1. **R01 / R02 — clinical overclaim and identifier exposure.** These are existential. Every release must pass a copy review and a privacy redaction test. The OMNI `execute` sandbox has no SQL/shell path; this must remain true.
2. **R03 / R11 / R12 / R13 / R17 — the business is unproven and fragile.** The mitigation is evidence, not optimism: paid pilots, import quality, documentation and cross-training.
3. **R06 — prompt injection.** The current design is static, but imported text can contain instructions. Add adversarial tests before exposing OMNI to untrusted documents at scale.
4. **R09 — reproducibility.** Add a Python lockfile (requirements with hashes) and record the exact environment; otherwise the "reproducible" claim is weaker than stated.

## 5. Review cadence

- **Weekly:** R01, R02, R06, R13 (product/security stand-up).
- **Monthly:** full register review; update scores and controls.
- **Before any release:** R01, R02, R07, R19, R26.
- **Before any external demo:** R24 (consent), R01 (claims), R02 (identifiers).

## 6. Accepted risks (documented, not ignored)

| Risk | Why accepted | Revisit trigger |
|---|---|---|
| No diagnostic clearance | Out of scope; pursuing it would change the company | A regulated partner or clinical deployment requires it |
| No population data scale | Capital and partnerships unavailable | A data partner offers governed access |
| No external validation of the UCI model | Time and data access | A second site or temporal dataset is available |
| No automated test suite yet | Additive constraint; build checks only | Before the first paid institutional deployment |
| Local audit log is not tamper-proof | No backend in the current UI | Before a regulated or contractual audit requirement |
