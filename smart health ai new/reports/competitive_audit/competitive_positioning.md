# Competitive Positioning

**Date:** 19 November 2026
**Companion documents:** `top_30_platforms.md`, `top_30_feature_matrix.md`, `competitor_gap_analysis.md`

## 1. The category mistake to avoid

The 30 audited platforms are mostly **infrastructure for institutions**: population data networks, EHR-embedded scribes, regulated imaging devices, pathology diagnostics, and ML toolkits. CURA MIND is a **workspace for an individual patient or a small research team**. Positioning it as "an Epic competitor" or "a Tempus competitor" would be neither credible nor useful.

The correct competitive frame is:

> **When a researcher, clinician-researcher or highly engaged patient needs to turn one person's fragmented health data into an evidence-linked, reproducible assessment — without uploading it to a black box — there is no single product that does the whole job.**

That is the gap CURA MIND occupies.

## 2. Market map

Two axes explain most of the market:

- **Horizontal axis — data scope:** single patient/workspace ↔ population/health-system network.
- **Vertical axis — output:** workflow automation (documentation, coding, triage) ↔ evidence and reasoning (citations, provenance, explainability).

```
                    Evidence / reasoning
                            ▲
                            │
             OpenEvidence   │        CURA MIND
             (knowledge)    │        (patient-scoped,
                            │         multimodal, local)
                            │
   Single patient ◄─────────┼─────────► Population / network
                            │
             Regard         │        Tempus Lens
             (chart insight)│        Flatiron / Truveta
                            │        TriNetX / Aetion
                            │
             Abridge        │        Aidoc / Viz / PathAI
             Ambience       │        (regulated imaging)
             Suki / Nabla   │
                            ▼
                    Workflow automation
```

The upper-right is not empty — Epic Cosmos, Tempus and Truveta combine scale with evidence — but they do so for institutions, at population scale, with enterprise contracts. The upper-left (individual, evidence-first, local) is thin. That is the wedge.

## 3. Positioning statement

**For** research-minded clinicians, health-data scientists and highly engaged patients
**who** need to make sense of fragmented records, labs, genetics and longitudinal signals,
**CURA MIND** is a local-first medical research intelligence workspace
**that** links multimodal evidence, runs transparent clinical and research models, and explains every result with its source and limitations,
**unlike** population data platforms that cannot see one patient in depth, or ambient scribes that automate notes but do not reason across the record,
**because** every conclusion is assembled from existing, inspectable functions through an auditable orchestrator — not generated as an unverified paragraph.

## 4. Differentiation pillars (each tied to a working asset)

| Pillar | What it means | Proof in the repository | Competitor contrast |
|---|---|---|---|
| **Provenance-first** | Every OMNI answer carries facts, evidence, citations, limitations and an explanation trail. | `omniEvidence.js`, OMNI evidence panel, `provenance.js`, UCI artifact SHA-256 | OpenEvidence cites literature but not the patient's own record; Epic shows data but not a reproducible reasoning chain. |
| **Patient-scoped multimodal fusion** | Labs, records, genetics, biomarkers, device signals and timeline events are linked to one person. | `AppDataContext`, `grounding.js`, `crossDomain.js`, Patient Timeline | Truveta/Tempus fuse at population scale; consumer apps rarely connect genetics + labs + signals + notes. |
| **Deterministic tool execution** | The orchestrator calls registered functions; it does not free-form generate clinical calculations. | `omniTools.js` (21 tools), `omniOrchestrator.js` | Vendor "agents" are usually bounded to one workflow; generic chatbots cannot execute the app's functions. |
| **Local-first privacy** | The working application and research pipeline run locally; identifier redaction is built into OMNI. | Local data context, `omniPrivacy.js`, research pipeline | Enterprise platforms are cloud/data-network products; privacy depends on contracts. |
| **Reproducible research** | Fixed seed, dataset hash, patient-disjoint split, calibration, model card, artifact-backed UI. | `research/uci_readmission/*`, `/uci-readmission-evidence` | Aetion is the gold standard here, but at enterprise scale and cost; consumer apps rarely publish held-out metrics at all. |
| **Cross-domain clinical depth** | Liver, metabolic, infection, readmission and multi-disease risk in one place. | `liverFibrosis.js`, `readmissionRisk.js`, `unifiedRiskEngine.js`, `exposureProphylaxis.js` | Point solutions cover one organ or one task; general assistants lack validated calculators. |

## 5. What CURA MIND is not

Stating these boundaries is part of the positioning, not a weakness:

- **Not a diagnostic device.** No FDA clearance, CE mark or clinical validation. The UCI model predicts 30-day readmission on a historical research dataset; it is not a clinical tool.
- **Not an EHR.** It does not replace Epic, Oracle Health or athenahealth, and does not attempt EHR certification.
- **Not a scribe.** Ambient Voice SOAP is a workflow prototype, not Abridge/Nabla/Dragon parity.
- **Not a population data network.** It cannot match Truveta, TriNetX, Flatiron, Tempus or ConcertAI on cohort scale.
- **Not an imaging or pathology AI.** Aidoc, Viz, Qure, PathAI, Paige, Cleerly and Siemens are years ahead and regulated.
- **Not a coding/revenue-cycle product.** That is a different buyer, risk profile and regulatory posture.

## 6. Competitive alternatives (what the user does today)

| Alternative | Why it is chosen | Where it fails the target user |
|---|---|---|
| **Epic/MyChart + spreadsheet** | Already installed; authoritative data. | Data is siloed; no cross-domain reasoning; no reproducible models; export is painful. |
| **OpenEvidence / UpToDate** | Trusted, fast literature answers. | Knowledge-only; does not read the patient's record or run the app's risk functions. |
| **A general LLM chatbot** | Cheap, flexible. | No grounded record access, no deterministic calculators, hallucination risk, no audit trail. |
| **A research data platform (TriNetX/Truveta)** | Population-scale cohorts. | Wrong unit of analysis for one patient; expensive; not a local workspace. |
| **Manual research (PubMed + Excel + R)** | Maximum control. | Slow, error-prone, no linkage, no reusable evidence objects. |

## 7. Defensibility

A small team cannot defend model weights or data scale. It can defend:

1. **The data model and provenance schema.** Once a research team's records, analyses and evidence are structured in CURA MIND, switching means losing lineage.
2. **Trust and auditability.** A reproducible, inspectable result is harder to copy than a feature list.
3. **Workflow depth in a narrow domain.** Liver + metabolic + infection + readmission reasoning, linked to a timeline, is specific enough to be useful and broad enough to be sticky.
4. **Local deployment.** Institutions that cannot upload data have few good options.
5. **The evidence corpus and curation.** Curated authoritative sources plus live literature retrieval compound over time.

**What is not defensible:** the chat UI, the LLM provider, the risk-score formulas (published), or the list of pages. Competitors can copy those. The moat is the combination and the accumulated provenance.

## 8. Messaging guardrails

**Do say:**
- "Evidence-linked", "reproducible", "local-first", "research workspace", "shows its sources and limitations".
- "Runs deterministic functions from the existing modules."
- "A real held-out benchmark on a public dataset — including where it fails."

**Do not say:**
- "Diagnoses disease", "clinically validated", "FDA-cleared", "better than Epic/Tempus".
- "State-of-the-art accuracy" (the UCI AUROC is 0.663 — modest and reported honestly).
- "Replaces your doctor / your EHR / your research platform".
- "Zero hallucination". The correct claim is "grounded, cited, and limited".

## 9. Competitive risks and responses

| Risk | Likelihood | Response |
|---|---|---|
| Epic/Oracle add a patient-facing evidence workspace | Medium | Stay EHR-agnostic and local-first; integrate rather than replace. |
| OpenEvidence adds patient-record context | Medium | Differentiate on executing the app's clinical functions and on local data ownership, not on literature Q&A alone. |
| Foundation-model vendors commoditise orchestration | High | The moat is the tool registry, provenance and domain functions, not the model. |
| Regulatory scope creep | Medium | Keep research/decision-support labelling explicit; no diagnostic claims; audit outputs. |
| Data acquisition is harder than expected | High | Start with user-imported records and public datasets; do not promise population scale. |
| Trust damaged by one bad claim | High | Publish limitations, refuse to render pending metrics, and keep the "not a device" notice visible. |

## 10. Positioning summary (one sentence)

> CURA MIND is the evidence-first, local-first workspace that turns one patient's fragmented health data into reproducible, explainable research insight — the depth the data networks cannot see and the accountability the scribes do not provide.
