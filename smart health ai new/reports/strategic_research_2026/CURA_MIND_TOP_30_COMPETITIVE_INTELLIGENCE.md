# CURA MIND — Top 30 Healthcare AI Platforms: Competitive Intelligence

**Prepared for:** CURA MIND additive intelligence programme  
**Research access date:** 2026-11-19  
**Repository baseline:** `feat/t0-foundation` (uncommitted T0 work on `cf80b40`), post-T0 review 2026-11-19  
**Phase:** T0 foundation implemented and verified locally. This document records the post-T0 review. No merge, push, migration, or deployment was performed.  

**T0 update (2026-11-19):** F-01–F-04 are implemented and verified locally on `feat/t0-foundation` (uncommitted, on top of `cf80b40`). Verified: backend import succeeds and serves `/api/v1/health`; 16 pytest, 28 Vitest, and 3 Playwright smoke tests pass; lint exits 0; the production build passes; the configured provider key value is absent from the production bundle. `src/lib/dataStore.js` is the persistence seam (local default; server mode exposes health and patient profiles only); `src/lib/registry.js` registers the checksum-backed UCI benchmark and separates unregistered demo models; the unsupported `~25%` readmission claim is removed. No merge, push, database migration, or deployment was performed. T1 remains gated on explicit approval. Details: `CURA_MIND_POST_T0_30_PLATFORM_CHECKPOINT.md`.

**Evidence rule:** a capability is recorded only when a public vendor page, official documentation, regulatory notice, or peer-reviewed publication supports it. Vendor-reported figures are labelled. Missing independent validation is stated rather than assumed.  
**Brief provenance:** the original brief was recovered from the conversation record in two parts (first message 10,377 characters, truncated mid-URL at platform 28; continuation 7,304 characters, resuming at platform 28 with sections 2–9). The expanded directive adds audit, architecture, and governance requirements without replacing the original. See `CURA_MIND_REQUIREMENT_TRACEABILITY.md`.
**Companion documents:** `CURA_MIND_EXISTING_CAPABILITIES_AUDIT.md`, `CURA_MIND_COMPETITIVE_GAP_MATRIX.md`, `CURA_MIND_BLUE_OCEAN_STRATEGY.md`, `CURA_MIND_REAL_PROBLEM_STUDY.md`, `CURA_MIND_FEATURE_PRIORITIZATION.md`, `CURA_MIND_PROPOSED_IMPLEMENTATION_PLAN.md`, `CURA_MIND_FINAL_COMPETITIVE_REPORT.md`, `CURA_MIND_FEATURE_ADOPTION_MATRIX.md`, `CURA_MIND_CROSS_PLATFORM_INNOVATION_PLAN.md`, `CURA_MIND_DIFFERENTIATORS.md`, `CURA_MIND_PRIORITIZED_ROADMAP.md`, `CURA_MIND_REQUIREMENT_TRACEABILITY.md`.

---

## 1. Executive summary

1. **The 30 platforms are not one market.** They occupy six distinct layers: real-world data and evidence, genomics and federated discovery, clinical documentation and EHR agents, point-of-care knowledge, imaging and pathology diagnostics, and AI infrastructure. CURA MIND should not attempt to replicate the whole market.
2. **The strongest recurring product pattern is not the model; it is the workflow around the model.** The valuable capabilities are cohort assembly, chart synthesis, note drafting with review, coding support, order staging, care coordination, evidence retrieval, and model governance. Each solves a specific operational problem.
3. **Evidence transparency has become a competitive feature.** Google publishes cited timelines; Abridge publishes work on confabulation elimination and note review; Regard advertises traceability; OpenEvidence grades evidence. CURA MIND's provenance-first architecture is aligned with this trend but is not yet applied consistently across AI outputs.
4. **Regulatory clearance is concentrated in imaging and pathology.** Aidoc, Viz.ai, Qure.ai, PathAI, Paige, Cleerly, Siemens, and Philips hold clearances or marks for specified indications. CURA MIND has no imaging or pathology diagnostic engine and must not imply one.
5. **Population scale is a data-network advantage, not a model advantage.** Truveta, TriNetX, Flatiron, ConcertAI, Tempus, and nference own longitudinal data relationships. CURA MIND cannot match that scale; it can compete on depth, patient ownership, local processing, and reproducibility for an individual or a small research team.
6. **Most "agentic" claims are workflow-specific.** Vendors describe agents that assemble cohorts, draft notes, or recommend codes. None of the public materials reviewed demonstrates a general agent that executes a broad set of clinical functions with deterministic authorization, evidence objects, and an audit trail. That is the specific gap OMNI AI targets.
7. **The largest unmet workflow opportunity is the transition of care, but it is not the primary problem.** Readmission risk models are modestly discriminative, discharge communication is frequently incomplete, and medication/follow-up information is often missing. A prediction score alone is not a product; an evidence-linked transition packet is. The primary problem selected in `CURA_MIND_REAL_PROBLEM_STUDY.md` is **unverifiable medical AI conclusions / weak claim-level evidence traceability**; the transition packet is the demonstrator workflow, and readmission prediction remains a labelled research benchmark rather than a clinical claim.
8. **CURA MIND already has real assets:** deterministic clinical calculators, a guarded benchmark engine, provenance metadata, a 21-tool OMNI registry, a confirmation-gated write action, and a reproducible UCI readmission benchmark. These are more credible than several demo screens and should be the foundation of the next phase.
9. **CURA MIND also has real gaps:** no deployed backend or default frontend–backend integration, no server-side app-state contract, no PostgreSQL/Alembic parity verification, no terminology normalization, no claim-level evidence ledger, no note provenance, no medication reconciliation workflow, no backend-enforced model/dataset registry, and no patient-facing transition packet. T0 (2026-11-19) closed the backend-import, test/CI, secret-handling, and static-registry foundations; those are no longer accurate as "missing."
10. **The recommended strategy is additive and narrow:** build an evidence ledger, a transition-of-care packet, a model/data registry, and a medication-safety review loop on top of existing modules. Do not build imaging AI, an ambient scribe, a population data network, or a general diagnostic chatbot.

---

## 2. Method, evidence standard, and limitations

### 2.1 Sources

Priority order:

1. Vendor product, platform, documentation, regulatory, or investor pages.
2. Regulator or government notices (FDA, EMA, NHS, WHO) where available.
3. Peer-reviewed publications and systematic reviews.
4. Reputable independent evaluations, only where explicitly identified.

### 2.2 Confidence levels

| Level | Meaning |
|---|---|
| **High** | Directly verified on a current official page or official document during this research pass. |
| **Medium-high** | Verified on an official page, but the page is a summary, the product changes frequently, or an important detail comes from a prior official page that could not be re-fetched. |
| **Medium** | Supported by prior official documentation or a credible secondary source, but not independently re-verified in this pass. |
| **Low** | Only marketing collateral or an inaccessible page supports the claim; not used as a basis for a build decision. |

### 2.3 Explicit limitations of this pass

**Post-T0 access result (2026-11-19):** 28 of 30 official URLs returned HTTP 200. PathAI returned HTTP 403 (Cloudflare challenge); GE HealthCare Edison returned HTTP 404. OpenEvidence returned HTTP 200 but served an "Unavailable" page; Aetion redirected to Datavant. These are access limitations, not evidence that the capabilities are absent.

- **Tempus:** the investor relations page returned HTTP 200 and is used for company-scale positioning. Tempus Lens and Tempus One product-detail pages were not re-fetched; product-specific claims remain medium confidence.
- **Oracle Health:** the product URL redirected to the Oracle Health AI Agents page and returned HTTP 200. Detailed Clinical AI Agent feature claims remain medium confidence.
- **GE HealthCare Edison:** the product page returned HTTP 404 in this environment. Edison is retained at medium confidence and is not the basis for a critical build decision.
- **OpenEvidence:** the page returned HTTP 200 but its title was "Unavailable." Its profile is retained at medium confidence; current feature details and quantitative claims are not treated as verified.
- **PathAI:** the page returned HTTP 403 (Cloudflare challenge). The pathology profile relies on prior official material and is labelled medium confidence.
- **SOPHiA GENETICS:** the page returned HTTP 200; some content is obscured by navigation, so the profile is labelled medium-high confidence.
- **NVIDIA MONAI:** the documentation page returned HTTP 200 in this pass (a prior pass had a connection reset). The profile remains high-level and is not the basis for an imaging build decision.
- **Aetion:** the platform URL redirected to Datavant and returned HTTP 200. The causal-analysis profile is labelled medium-high confidence.
- **Web search** was not used for independent corroboration in this pass. Some claims therefore rest on a single official page.
- **Vendor performance figures are not clinical evidence.** They are labelled "vendor-reported" and are not used to claim superiority or clinical benefit.

### 2.4 What this report does not do

It does not claim that an undocumented feature is absent. It does not copy proprietary workflows, code, designs, or protected content. It extracts publicly documented functional patterns and proposes independent implementations.

---

## 3. Market map

| Group | Platforms | Core value | CURA MIND relationship |
|---|---|---|---|
| **A. Real-world data and evidence** | Tempus, Flatiron, Truveta, TriNetX, ConcertAI, Aetion | Longitudinal data, cohort discovery, regulatory-grade evidence | Partial overlap in longitudinal records and cohort exploration; no population data network |
| **B. Genomics and federated discovery** | SOPHiA GENETICS, Owkin, Unlearn, nference | Genomic interpretation, federated learning, digital twins, multimodal RWD | Partial overlap in genetics, PGx, research pages; no clinical-grade genomics or federated training |
| **C. Documentation and EHR agents** | Google Gemini for Healthcare, Microsoft Dragon Copilot, Oracle Health, Epic AI, Abridge, Ambience, Nabla, Suki | Ambient documentation, chart synthesis, coding, orders, patient engagement | Partial overlap in SOAP notes, AI assistant, PDF export; no ASR, EHR integration, or coding engine |
| **D. Point-of-care knowledge and diagnosis** | OpenEvidence, Regard | Evidence retrieval, diagnosis prompts, documentation | Partial overlap in OMNI evidence and risk engines; no evidence grading or diagnosis recommendation |
| **E. Imaging, pathology, cardiology, enterprise** | Aidoc, Viz.ai, Qure.ai, PathAI, Paige, Cleerly, GE HealthCare, Siemens, Philips | Regulated detection, quantification, triage, device integration | Little or no overlap; should be explicitly declined |
| **F. AI infrastructure** | NVIDIA MONAI | Medical imaging model development and deployment | No overlap; only relevant if imaging is added later |

---

## 4. Platform profiles

Each profile records the strongest documented capabilities, the problem solved, the documented boundary, and CURA MIND's actual relationship to the capability. The operational adoption decision is in `CURA_MIND_FEATURE_ADOPTION_MATRIX.md`.

---

### Group A — Medical data, real-world evidence, and research intelligence

#### 1. Tempus Lens / Tempus One

- **Category and users:** Oncology and precision-medicine data platform for researchers, pharma, and providers.
- **Strongest documented capabilities:** Tempus describes Lens as an analytical platform that lets researchers find, access, and analyse multimodal data to accelerate innovation. Tempus Hub streamlines provider workflows; Tempus Next supports care pathways. The official investor page reports 45M+ research records, ~65% of US academic medical centres connected, ~55% of US oncologists connected, 500+ petabytes of cloud data, and 45K+ patients identified for potential clinical trial matching. Paige is now described by its own site as "a Tempus company," extending the pathology footprint.
- **Problem solved:** Accessing and analysing multimodal oncology data; cohort discovery; trial matching; turning testing data into research and care workflows.
- **Documented boundary:** Population-scale data licensing and oncology-specific curation. The product pages were not re-fetched in this pass; Tempus One's current conversational feature set is not re-verified. Observational data carries confounding and selection bias.
- **CURA MIND relevance:** Partial. CURA MIND has a local longitudinal record, a cohort explorer, a trial-matcher page, and a UCI readmission artifact, but no population data, no oncology curation, and no multimodal imaging/pathology pipeline.
- **Sources:** `https://investors.tempus.com/` (accessed 2026-11-19, high confidence for company-scale and Lens positioning); `https://www.tempus.com/lens/` (not re-fetched this pass); `https://paige.ai/` (Paige/Tempus relationship, high confidence).
- **Confidence:** High for Lens positioning and company-scale figures; medium for Tempus One details.

#### 2. Flatiron Health / Flatiron Telescope

- **Category and users:** Oncology real-world evidence for life sciences, regulators, and providers.
- **Strongest documented capabilities:** Curated, longitudinal oncology EHR-derived data across four major cancer geographies; AI-assisted evidence generation; real-world endpoint development. The current page reports 6M+ patient records, 2,000+ peer-reviewed publications using Flatiron data, 45+ global regulatory decisions informed, and 20+ publications validating real-world endpoints. Telescope is the AI insight layer described in prior official materials.
- **Problem solved:** Generating regulatory-grade oncology evidence from routine care rather than costly registries and trials.
- **Documented boundary:** Oncology-specific; observational; curation is proprietary; EHR documentation bias; data access is contracted.
- **CURA MIND relevance:** Partial. Provenance and longitudinal evidence assembly exist locally. CURA MIND does not curate oncology records, validate endpoints, or licence multi-site data.
- **Sources:** `https://flatiron.com/real-world-evidence` (accessed 2026-11-19, high confidence); prior Telescope material (medium).
- **Confidence:** High for current scale and publication figures; medium for Telescope feature detail.

#### 3. Truveta

- **Category and users:** US EHR data network and research platform for life sciences, public health, and providers.
- **Strongest documented capabilities:** Daily-updated EHR data for 140M+ patients; linked closed claims (200M+ patients), mortality, and social determinants; 8B+ clinical notes, 190M+ imaging studies, 155M+ device uses, and 1M+ mother-child pairs. The Truveta Language Model normalizes data to SNOMED CT, RxNorm, and LOINC with full traceability. Truveta Intelligence provides "Ask" and "Verify" workflows; the data is marketed as regulatory-grade and audit-ready.
- **Problem solved:** Turning fragmented, multi-system EHR data into normalized, longitudinal, research-ready data with provenance.
- **Documented boundary:** US health-system membership; observational; de-identification risk management; enterprise access; no point-of-care decision support.
- **CURA MIND relevance:** Partial. CURA MIND has local records and provenance objects, but no terminology normalization, no data-quality scorecard, no claims linkage, and no population scale.
- **Sources:** `https://www.truveta.com/data/` (accessed 2026-11-19, high confidence).
- **Confidence:** High.

#### 4. TriNetX

- **Category and users:** Federated global health research network for life sciences, academic institutions, and health systems.
- **Strongest documented capabilities:** TriNetX LIVE provides no-code query and analytics over a federated network that harmonizes EHR, laboratory, and tumour-registry data. Queries are distributed to data holders rather than pooling records. The network supports feasibility analysis, cohort discovery, and trial design.
- **Problem solved:** Multi-site cohort research without moving patient-level data into a central repository.
- **Documented boundary:** Federated schemas limit variable depth; results depend on source coding; observational; no direct patient care.
- **CURA MIND relevance:** Partial. Local cohort exploration exists; federated querying and multi-site governance do not.
- **Sources:** `https://trinetx.com/solutions/trinetx-live/` (prior official page; current redirects verified), `https://trinetx.com/` (accessed 2026-11-19).
- **Confidence:** Medium-high.

#### 5. ConcertAI

- **Category and users:** Oncology real-world data, clinical trial optimization, and decision support.
- **Strongest documented capabilities:** Oncology RWD and the CancerLinQ Suite; a reported 13M-patient oncology database drawn from close to 1,000 US cancer centres; more than 200 data variables aligned with NCCN guidelines; real-time treatment comparisons; trial matching; and an agentic curation/insight layer (Cara) described in prior official materials.
- **Problem solved:** Oncology evidence generation, guideline-concordant decision support, and trial matching.
- **Documented boundary:** Oncology and US-centric; guideline alignment is not a substitute for individual judgement; vendor-reported scale.
- **CURA MIND relevance:** Partial. CURA MIND has a Clinical Trial Matcher page and local guideline content, but no oncology curation, no NCCN-licensed variable set, and no validated treatment comparison.
- **Sources:** `https://concertai.com/cancerlinq-suite` (accessed 2026-11-19; navigation content verified, detailed figures from prior official material), `https://concertai.com/real-world-evidence`.
- **Confidence:** Medium for scale and Cara detail; high that the product family exists.

#### 6. Aetion Evidence Platform (Datavant)

- **Category and users:** Regulatory-grade real-world evidence analytics for life sciences, payers, and regulators.
- **Strongest documented capabilities:** A modular, data-agnostic platform for transparent, reproducible causal analyses across the drug lifecycle; alignment with HIPAA, GDPR, and 21 CFR Part 11; FDA collaboration including replication of published randomised trials; AWS-hosted deployment. Aetion's former platform URL now resolves to Datavant's real-world evidence page, consistent with the announced acquisition.
- **Problem solved:** Producing defensible causal evidence from observational data with an auditable analysis specification.
- **Documented boundary:** Evidence quality is bounded by source data and study design; requires epidemiologic expertise; not a clinical UI.
- **CURA MIND relevance:** Partial/weak. CURA MIND's causal and counterfactual pages are exploratory demonstrations; there is no pre-specified analysis protocol, negative-control panel, or regulatory-grade audit.
- **Sources:** `https://aetion.com/technology/platform/` (redirects to Datavant), `https://www.datavant.com/` (accessed 2026-11-19).
- **Confidence:** Medium-high for the acquisition and platform positioning; medium for specific validation claims.

---

### Group B — Genomics, federated learning, and computational discovery

#### 7. SOPHiA GENETICS

- **Category and users:** Genomic analysis and interpretation for oncology, rare disease, liquid biopsy, and pharmacogenomics.
- **Strongest documented capabilities:** SOPHiA DDM analyses raw sequencing data for SNVs, indels, CNVs, HRD, MSI, rare disease, liquid biopsy, and pharmacogenomics; it is vendor- and sequencer-agnostic, provides quality warnings, and produces structured reports. The company has advertised 98–99% analytical accuracy (vendor claim).
- **Problem solved:** Turning raw sequencing data into interpretable, reportable genomic findings at laboratory scale.
- **Documented boundary:** Genomics-only; interpretation depends on assay and knowledge base; regulatory status varies by assay and jurisdiction; not a whole-person record.
- **CURA MIND relevance:** Partial. CURA MIND has a VCF parser, variant model, family genome view, and a PGx engine in the Céline suite. It is not a clinical-grade variant caller or interpreter.
- **Sources:** `https://www.sophiagenetics.com/sophia-ddm/` (accessed 2026-11-19; navigation-heavy page), prior official documentation.
- **Confidence:** Medium-high for platform scope; medium for the accuracy claim.

#### 8. Owkin

- **Category and users:** Federated learning and AI for biomedical discovery; hospitals, pharma, and research consortia.
- **Strongest documented capabilities:** Federated learning where data remains on local servers and only models travel; multimodal patient data; foundation models; biomarker discovery; trial enrichment; an "AI scientist" (K Pro) described in prior official materials. The company cites peer-reviewed federated-learning work.
- **Problem solved:** Training models across institutions without pooling sensitive data.
- **Documented boundary:** Research use; requires site participation and infrastructure; model portability across scanners and populations is not guaranteed; clinical deployment is narrower than the platform narrative.
- **CURA MIND relevance:** Partial/interface only. CURA MIND has a Federated Research page and local-first processing, but no federated training, secure aggregation, or site orchestration.
- **Sources:** `https://owkin.com/federated-learning/` (accessed 2026-11-19, high confidence for FL), prior official material for K Pro.
- **Confidence:** High for federated learning; medium for K Pro and foundation-model details.

#### 9. Unlearn

- **Category and users:** Digital twins for clinical trial design; trial sponsors and regulators.
- **Strongest documented capabilities:** Disease-specific Digital Twin Generators forecast individual disease progression from baseline data; trial simulation and digital-twin design are positioned to reduce control-arm sample size and increase trial power. The company states that its digital-twin method received a qualification opinion from the European Medicines Agency for Phase 2/3 use (prior official material).
- **Problem solved:** Expensive, slow, underpowered clinical trials.
- **Documented boundary:** Requires historical patient-level data; disease-specific; regulatory acceptance varies; not a bedside tool.
- **CURA MIND relevance:** Partial/demo. The Patient Digital Twin page is an interactive simulation, not a validated trial surrogate. The audit must not conflate the two.
- **Sources:** `https://unlearn.ai/clinical-trial-solutions/` (accessed 2026-11-19, high confidence for trial design/simulation), prior official material for EMA qualification.
- **Confidence:** High for product scope; medium for the EMA claim.

#### 10. nference

- **Category and users:** Federated clinical AI and real-world evidence; academic medical centres and life sciences.
- **Strongest documented capabilities:** nSights ingests structured EHR, clinical notes, imaging, pathology, and genomics from partner institutions into a federated analytics platform. Capabilities include cohort design, patient-journey exploration, and predictive models. The platform emphasizes privacy-by-design and multimodal longitudinal data.
- **Problem solved:** Deep multimodal research on data that cannot leave the institution.
- **Documented boundary:** Partner-network access; unstructured-data extraction error; observational; enterprise contracting.
- **CURA MIND relevance:** Partial. CURA MIND has a local multimodal record and cohort explorer, but no federated ingestion, no imaging/pathology pipeline, and no multi-site governance.
- **Sources:** `https://nference.com/nsights/` (accessed 2026-11-19, high confidence).
- **Confidence:** High.

---

### Group C — General healthcare AI, assistants, and agents

#### 11. Google Gemini for Healthcare

- **Category and users:** Enterprise healthcare AI platform for providers and payers.
- **Strongest documented capabilities:** Synthesizes EHR and outside records into a cited timeline before a visit; flags documentation gaps against payer policy and drafts cited appeals; read-only to the EHR with existing access controls; payer coverage review with citations; benefit and cost clarification. The product is in preview and built on Gemini Enterprise.
- **Problem solved:** Chart synthesis, administrative denial management, and coverage review.
- **Documented boundary:** Preview status; cloud dependency; configuration and governance are customer responsibilities; read-only, not a patient-owned record; not a diagnostic device.
- **CURA MIND relevance:** Partial. OMNI already produces evidence objects and citations, and the local assistant is grounded in application state. CURA MIND has no EHR connector, payer policy engine, or denial/appeal workflow.
- **Sources:** `https://cloud.google.com/gemini/healthcare` (accessed 2026-11-19, high confidence).
- **Confidence:** High.

#### 12. Microsoft Dragon Copilot

- **Category and users:** Ambient clinical documentation and voice assistant for clinicians and nurses.
- **Strongest documented capabilities:** Combines Dragon Medical speech recognition with DAX ambient technology; ambient note drafting, dictation, review workflows, multilingual capture, nursing workflows, and task automation inside existing EHR documentation. Microsoft publishes a transparency white paper and reports more than 3 million ambient patient encounters assisted (vendor-reported).
- **Problem solved:** Documentation burden and loss of face-to-face time.
- **Documented boundary:** Documentation quality depends on audio and specialty; clinician review is required; not diagnostic; EHR integration is required for full value.
- **CURA MIND relevance:** Partial/demo. CURA MIND has an Ambient Voice SOAP page and SOAP note UI, but no speech recognition, no ambient capture, and no EHR write-back. CURA MIND should consume structured notes rather than rebuild a scribe.
- **Sources:** `https://www.microsoft.com/en-us/health-solutions/clinical-workflow/dragon-copilot` (accessed 2026-11-19, high confidence for product scope; encounter count vendor-reported).
- **Confidence:** High for scope; medium for the encounter count.

#### 13. Oracle Health Clinical AI Agent

- **Category and users:** EHR-embedded clinical AI agent for Oracle Health customers.
- **Strongest documented capabilities:** Chart summarization, critical-information surfacing, draft notes and orders, coding, dictation, chart review, and nursing documentation. Oracle has announced US availability for inpatient/ED note generation, coding/dictation/chart review expansion, and nursing availability (prior official announcements).
- **Problem solved:** EHR-native documentation, coding, and chart review.
- **Documented boundary:** Strongest inside Oracle Health; documentation and coding focus; limited independent validation; not a standalone research platform.
- **CURA MIND relevance:** Partial. CURA MIND has SOAP notes, clinical report PDF export, and a local assistant, but no EHR integration, order drafting, or coding engine.
- **Sources:** `https://docs.oracle.com/en/industries/health/` (accessed 2026-11-19; confirms Oracle Health AI Application Suite), `https://www.oracle.com/health/clinical-suite/clinical-ai-agent/` (HTTP 200 in this pass, redirects to the AI Agents page; prior official material for detail).
- **Confidence:** Medium-high for product existence; medium for feature detail.

#### 14. Epic AI

- **Category and users:** EHR-native AI and patient-facing assistant for Epic customers.
- **Strongest documented capabilities:** Epic AI charting, inbox/workspace assistance, predictive models, the Emmie patient assistant inside MyChart (scheduling, billing, statements), and Cosmos, a de-identified research database. Cosmos reports 310 million patients, 22.6 billion encounters, 10.8 billion face-to-face visits, 52.2K clinics, and 2,336 hospitals; Curiosity generates forward-looking risk insights and is trained on 100B+ patient medical events. Cosmos access is restricted to approved participants and cannot be purchased.
- **Problem solved:** EHR-native productivity, patient engagement, and large-scale research.
- **Documented boundary:** Epic-ecosystem lock-in; Cosmos access is restricted; generative features require governance; not available to non-Epic organizations.
- **CURA MIND relevance:** Partial. CURA MIND has a patient dashboard, local assistant, and research views, but no EHR integration, no MyChart-scale patient engagement, and no population database.
- **Sources:** `https://www.epic.com/software/ai/` and `https://cosmos.epic.com/about` (accessed 2026-11-19, high confidence).
- **Confidence:** High.

#### 15. Abridge

- **Category and users:** Ambient clinical intelligence and enterprise clinical AI for health systems, payers, and life sciences.
- **Strongest documented capabilities:** Pre-visit note preparation from existing context; in-visit conversation capture; post-visit note finalization, coding specificity, orders, and patient summaries; 300+ health-system customers; 53M+ conversations powered each year; 28 languages; nursing and inpatient workflows. Abridge publishes work on confabulation elimination and AI evaluation.
- **Problem solved:** Documentation effort, cognitive load, and evidence review of AI-generated notes.
- **Documented boundary:** Documentation and workflow; audio/privacy dependencies; specialty coverage varies; not a diagnostic device.
- **CURA MIND relevance:** Partial/demo. CURA MIND has an Ambient Voice SOAP page and SOAP notes, but no ASR, no linked evidence, and no coding/orders. Abridge's linked-evidence pattern is a design reference, not a capability to copy.
- **Sources:** `https://www.abridge.com/` (accessed 2026-11-19, high confidence for scale and workflow).
- **Confidence:** High for current scope; medium for linked-evidence detail (prior product material).

#### 16. Ambience Healthcare

- **Category and users:** Ambient documentation, CDI, coding, and care orchestration.
- **Strongest documented capabilities:** Pre-visit patient summary and chart context; ambient scribe with multi-speaker attribution and translation; Chart Chat; medication order assist; patient instructions; ICD-10, E/M, HCC, modifier, and add-on code support; inpatient discharge summaries, HPI, A&P, ED MDM, and care orchestration; nursing workflows.
- **Problem solved:** Documentation, coding accuracy, revenue integrity, and handoff completeness.
- **Documented boundary:** Documentation/coding scope; model-provider dependency; clinical review required; "3x ROI" is a vendor marketing claim.
- **CURA MIND relevance:** Partial. CURA MIND has SOAP notes, pharmacy views, and PDF export, but no coding engine, CDI workflow, or order assist.
- **Sources:** `https://www.ambiencehealthcare.com/products` (accessed 2026-11-19, high confidence).
- **Confidence:** High.

#### 17. Nabla

- **Category and users:** Ambient AI, dictation, and coding for health systems and clinicians.
- **Strongest documented capabilities:** Ambient documentation, clinical-grade dictation, E/M and ICD-10 coding suggestions, EHR integrations, developer API, and enterprise governance. Nabla reports 130+ health organizations, 85,000+ clinicians, 20M+ patient encounters per year, 38% reduction in burnout, 55% saving 1+ hour daily, and 66% fewer manual coding reviews (vendor-reported).
- **Problem solved:** Documentation burden and coding review effort.
- **Documented boundary:** Documentation/coding; specialty and language coverage; audio quality dependence; vendor evaluation is not independent regulatory validation.
- **CURA MIND relevance:** Partial/demo. CURA MIND has an ambient SOAP prototype and AI assistant, but no ASR, coding, or API.
- **Sources:** `https://www.nabla.com/` (accessed 2026-11-19, high confidence for scope; metrics vendor-reported).
- **Confidence:** High for scope; medium for metrics.

#### 18. Suki

- **Category and users:** Voice AI assistant for clinicians across ambulatory and inpatient settings.
- **Strongest documented capabilities:** Pre-visit patient summaries; evidence-based clinical Q&A from UpToDate; ambient documentation; order staging from conversation; ICD-10, HCC, CPT, and E/M coding; multilingual patient instructions (80 languages); voice editing; 100+ specialties; 100+ EHR integrations.
- **Problem solved:** Documentation, order entry, coding, and point-of-care question answering.
- **Documented boundary:** Documentation and Q&A; not a diagnostic or research platform; vendor-reported productivity; EHR integration required.
- **CURA MIND relevance:** Partial. CURA MIND's AI Assistant is grounded in local application state and OMNI executes deterministic tools; there is no order staging, coding, or UpToDate integration.
- **Sources:** `https://suki.ai/suki-assistant/` (accessed 2026-11-19, high confidence).
- **Confidence:** High.

---

### Group D — Point-of-care knowledge and diagnostic insight

#### 19. OpenEvidence

- **Category and users:** Evidence-grounded medical knowledge platform for verified healthcare professionals.
- **Strongest documented capabilities:** Clinical question answering grounded in peer-reviewed literature and guidelines; EvidenceGrade to grade cited evidence; official collaborations with NEJM and NCCN (prior official material); free to verified HCPs; reported perfect USMLE score (vendor-reported).
- **Problem solved:** Fast, citation-linked answers at the point of care.
- **Documented boundary:** Knowledge retrieval, not patient-specific inference; US-centric licensing; no local record access; answer synthesis can still err.
- **CURA MIND relevance:** Partial. OMNI uses Europe PMC plus curated sources and displays citations, but CURA MIND has no evidence grading, no conflict detection, and no claim-level verification.
- **Sources:** `https://www.openevidence.com/about` (HTTP 200 in this pass but served an "Unavailable" page; prior official material).
- **Confidence:** Medium. Current feature set and quantitative claims are not re-verified.

#### 20. Regard

- **Category and users:** AI clinical diagnosis and documentation support for health systems.
- **Strongest documented capabilities:** Reviews the full EHR to recommend diagnoses and generate documentation at the point of care; clinical notes; mid-revenue cycle; HCC capture; screening; evidence and traceability for recommendations. The site reports 12,993,284 recommended diagnoses accepted by clinicians and case-study ROI figures (vendor-reported).
- **Problem solved:** Missed diagnoses, documentation gaps, and revenue-cycle friction.
- **Documented boundary:** Diagnosis suggestions require clinician verification; US documentation/coding incentives shape the product; no independent outcome trial asserted; EHR integration required.
- **CURA MIND relevance:** Partial. CURA MIND has transparent risk scores and notes, but no diagnosis recommendation, HCC capture, or full-chart review. Any adoption must preserve clinician confirmation and uncertainty.
- **Sources:** `https://regard.com/` (accessed 2026-11-19, high confidence).
- **Confidence:** High for current scope; vendor-reported for metrics.

---

### Group E — Specialized clinical AI and medical imaging

#### 21. Aidoc

- **Category and users:** Radiology AI triage and care coordination for hospitals and radiology departments.
- **Strongest documented capabilities:** A single platform (aiOS) running a broad portfolio of FDA-cleared and CE/UKCA-marked algorithms for time-sensitive findings, including intracranial haemorrhage, large-vessel occlusion, pulmonary embolism, pneumothorax, aortic dissection, and multiple abdominal findings. The Aidoc Widget consolidates AI results from multiple vendors into one interface; care coordination and patient management are integrated; foundation-model work (CARE) is described.
- **Problem solved:** Prioritizing urgent imaging findings and coordinating care teams.
- **Documented boundary:** Imaging-only; performance varies by scanner/protocol; workflow value depends on activation; clearance is indication-specific.
- **CURA MIND relevance:** None direct. CURA MIND has no imaging diagnostic engine and should not claim one.
- **Sources:** `https://www.aidoc.com/solutions/radiology/` (accessed 2026-11-19, high confidence).
- **Confidence:** High.

#### 22. Viz.ai

- **Category and users:** AI disease detection and care coordination for stroke, vascular, cardiology, pulmonary, and trauma networks.
- **Strongest documented capabilities:** More than 50 FDA-cleared algorithms; flagship large-vessel-occlusion detection; CT perfusion, haemorrhage, aneurysm, aortic disease, pulmonary embolism, hypertrophic cardiomyopathy, acute coronary syndrome, and trauma suites; HIPAA-compliant mobile care coordination across networks.
- **Problem solved:** Reducing time to treatment for time-sensitive disease.
- **Documented boundary:** Neurovascular/cardiac focus; image-dependent; coordination benefits require network adoption; not a general medical record.
- **CURA MIND relevance:** None direct. CURA MIND's Tele-ICU page is a UI/workflow concept, not an FDA-cleared detection system.
- **Sources:** `https://viz.ai/` (accessed 2026-11-19, high confidence).
- **Confidence:** High.

#### 23. Qure.ai

- **Category and users:** Radiology AI for screening and triage, with a strong global-health focus.
- **Strongest documented capabilities:** qXR chest X-ray detection (TB, lung nodules, pneumothorax, pleural effusion, cardiothoracic ratio), qER head CT, stroke care coordination, and qTrack reporting. The site reports 45M+ lives impacted, 105+ countries via 5,500+ sites, and 1B+ training datasets; WHO-evaluated TB AI.
- **Problem solved:** Accessible imaging screening and triage in resource-constrained settings.
- **Documented boundary:** Imaging-only; regulatory claims differ by country; screening performance depends on prevalence; not a full diagnostic pathway.
- **CURA MIND relevance:** Weak. CURA MIND has infection-risk content but no image interpretation. A risk questionnaire must not be conflated with qXR.
- **Sources:** `https://qure.ai/` (accessed 2026-11-19, high confidence; scale figures vendor-reported).
- **Confidence:** High for scope; medium for metrics.

#### 24. PathAI

- **Category and users:** Digital pathology AI for laboratories, health systems, and biopharma.
- **Strongest documented capabilities:** AISight image management and AISight Dx digital pathology platform (FDA 510(k) cleared and CE-IVDR marked); AI products for tumour detection, biomarker quantification (PD-L1, HER2, ER, PR, Ki-67), MASH, inflammatory bowel disease, and tumour microenvironment analysis; PathExplore; clinical trial lab operations; a precision pathology network. PathAI has entered a definitive merger agreement to be acquired by Roche.
- **Problem solved:** Pathology workflow, reproducible biomarker quantification, and trial endpoints.
- **Documented boundary:** Pathology-only; scanner and stain variability; primary diagnosis still requires a pathologist; regulatory claims are indication-specific.
- **CURA MIND relevance:** None direct. CURA MIND does not process whole-slide images.
- **Sources:** `https://pathai.com/` (accessed 2026-11-19, high confidence).
- **Confidence:** High.

#### 25. Paige

- **Category and users:** Digital pathology diagnostics and AI for cancer care; now a Tempus company.
- **Strongest documented capabilities:** Diagnostic AI, Paige Alba multi-modal pathology co-pilot, foundation models, OmniScreen prescreening and characterization, and life-sciences AI services. Paige Prostate received the first FDA De Novo authorization for an AI-based pathology tool to help detect prostate cancer; Paige PanCancer has Breakthrough Device designation; FullFocus viewer is FDA 510(k)-cleared (prior official and FDA material).
- **Problem solved:** Cancer detection and pathology workflow.
- **Documented boundary:** Narrow organ-specific indications; digitization requirements; not a general diagnostic AI; now part of Tempus.
- **CURA MIND relevance:** None direct.
- **Sources:** `https://paige.ai/` (accessed 2026-11-19, high confidence for company status and product categories); prior FDA material for clearances.
- **Confidence:** High for current status; medium for specific clearance details in this pass.

#### 26. Cleerly

- **Category and users:** AI-enabled coronary CT angiography analysis for cardiology and health systems.
- **Strongest documented capabilities:** Quantifies plaque volume, composition, length, and location; evaluates stenosis in 2D and 3D; estimates ischemia likelihood; supports serial CCTA comparison; integrates with reporting workflows. The site cites the CREDENCE and PACIFIC trials for diagnostic performance.
- **Problem solved:** More precise coronary risk assessment from CCTA than traditional stenosis grading alone.
- **Documented boundary:** Requires CCTA; imaging and population constraints; not a substitute for invasive angiography or clinical judgement; regulatory claims are product-specific.
- **CURA MIND relevance:** Weak. CURA MIND has cardiovascular risk content and a Cardio-Genomic Cross-Map, but no imaging quantification. Do not claim equivalence.
- **Sources:** `https://cleerlyhealth.com/` (accessed 2026-11-19, high confidence).
- **Confidence:** High for scope; medium for trial details.

#### 27. GE HealthCare Edison

- **Category and users:** Enterprise intelligence platform for medical imaging and devices.
- **Strongest documented capabilities:** Aggregates data from multiple sources and devices; hosts AI applications and smart devices; provides an AI Orchestrator for curated third-party and GE applications; developer programme; data traceability during algorithm development; integration with the ACR AI-LAB (prior official material).
- **Problem solved:** Deploying and governing imaging AI across a hospital installed base.
- **Documented boundary:** Device/enterprise-centric; value depends on GE installed base; not a patient-owned longitudinal record; product page unavailable in this pass.
- **CURA MIND relevance:** Partial at the concept level. CURA MIND's OMNI is an application-level deterministic orchestrator, not a device-level AI runtime.
- **Sources:** `https://www.gehealthcare.com/products/edison` (HTTP 404 in this pass; prior official material).
- **Confidence:** Medium. Do not use Edison as the sole basis for a critical decision.

#### 28. Siemens Healthineers AI-Rad Companion

- **Category and users:** AI-powered radiology post-processing across CT, MR, and X-ray.
- **Strongest documented capabilities:** Multi-modality, multi-organ applications: Brain MR (morphometry and white-matter hyperintensity), Chest CT (lung, heart, vertebra, aorta segmentation; nodule and coronary calcium quantification; prior comparison), Chest X-ray (lesion, pneumothorax, effusion, atelectasis, consolidation; no-actionable-finding flag), Prostate MR (lesion detection, segmentation, PI-RADS), and Organs RT (automated contouring). Results are delivered as structured DICOM and integrate into PACS/reporting.
- **Problem solved:** Repetitive radiology post-processing and measurement consistency.
- **Documented boundary:** Imaging-only; modality-specific; availability and clearance vary by country; Chest X-ray is pending 510(k) clearance in the US; not a general diagnostic system.
- **CURA MIND relevance:** None direct.
- **Sources:** `https://www.siemens-healthineers.com/digital-health-solutions/ai-rad-companion` (accessed 2026-11-19, high confidence).
- **Confidence:** High.

#### 29. Philips Healthcare AI

- **Category and users:** Enterprise imaging, patient monitoring, and clinical decision support.
- **Strongest documented capabilities:** Horizon Trends for at-a-glance vital-sign deviation; ST Map for multi-axis ST-segment visualization; Advanced Event Surveillance for patient-specific notifications; AI across imaging, cardiology, and monitoring; AI Manager as a vendor-neutral integration point; Capsule for device connectivity (prior official material).
- **Problem solved:** Cognitive load and early recognition of deterioration at the bedside.
- **Documented boundary:** Enterprise/device-centric; integration projects are heavy; claims are product-specific; not a research workspace.
- **CURA MIND relevance:** Partial. CURA MIND has a live vitals ticker, signal-quality assessment, and a device interface, but no monitor integration or validated deterioration algorithm.
- **Sources:** `https://www.usa.philips.com/healthcare/technology/clinical-decision-support-solutions` (accessed 2026-11-19, high confidence).
- **Confidence:** High.

#### 30. NVIDIA MONAI / Healthcare AI

- **Category and users:** Open medical-imaging AI framework and enterprise toolkit for researchers and developers.
- **Strongest documented capabilities:** MONAI Core (PyTorch-based medical imaging), MONAI Label (active learning), Auto3DSeg (3D segmentation), MONAI Model Zoo (25 pre-trained models, 15 by NVIDIA), federated learning support via NVIDIA FLARE, and the NVIDIA MONAI Toolkit container under NVIDIA AI Enterprise (15 pre-trained models, enterprise support).
- **Problem solved:** Accelerating medical-imaging AI development and deployment.
- **Documented boundary:** Requires ML engineering and GPU infrastructure; no clinical workflow, regulatory clearance, or patient record; not a finished application.
- **CURA MIND relevance:** None currently. CURA MIND's models are tabular/clinical and scikit-learn-based. MONAI is only relevant if imaging is added later.
- **Sources:** `https://docs.nvidia.com/clara/monai` (accessed 2026-11-19, high confidence).
- **Confidence:** High.

---

## 5. 30-platform feature extraction summary

| # | Platform | Strongest documented capability | Real problem solved | CURA MIND actual equivalent | Status | Confidence |
|---|---|---|---|---|---|---|
| 1 | Tempus Lens / Tempus One | Multimodal oncology data access and cohort analysis | Research data access and trial matching | Local cohort explorer, trial matcher page | Partial | High/medium |
| 2 | Flatiron Health | Curated oncology RWE and endpoint validation | Regulatory-grade oncology evidence | Longitudinal records, provenance | Partial | High |
| 3 | Truveta | Normalized daily EHR + notes/images/claims | Research-ready longitudinal data | Local records, provenance | Partial | High |
| 4 | TriNetX | Federated no-code cohort query | Multi-site research without pooling | Local cohort explorer | Partial | Medium-high |
| 5 | ConcertAI | Oncology RWD, NCCN-aligned variables, trial matching | Oncology decision support | Trial matcher, guideline content | Partial | Medium |
| 6 | Aetion | Reproducible causal analysis platform | Regulatory-grade RWE | Exploratory causal pages | Demo/partial | Medium-high |
| 7 | SOPHiA GENETICS | Genomic analysis and interpretation | Variant interpretation at scale | VCF parser, PGx engine | Partial | Medium-high |
| 8 | Owkin | Federated learning | Privacy-preserving multi-site training | Federated Research page | Interface/demo | High |
| 9 | Unlearn | Digital twins for trials | Trial efficiency | Patient Digital Twin simulation | Demo | High |
| 10 | nference | Federated multimodal RWD | Deep multimodal research | Local multimodal record | Partial | High |
| 11 | Google Gemini for Healthcare | Cited chart timeline, payer workflows, read-only EHR | Chart synthesis and admin burden | OMNI evidence, local assistant | Partial | High |
| 12 | Microsoft Dragon Copilot | Ambient documentation and voice | Documentation burden | Ambient Voice SOAP demo | Demo | High |
| 13 | Oracle Health Clinical AI Agent | EHR-native summarization, notes, orders, coding | Documentation and coding | SOAP notes, PDF export | Partial | Medium-high |
| 14 | Epic AI | EHR AI, Emmie, Cosmos | Productivity, engagement, research | Patient dashboard, local assistant | Partial | High |
| 15 | Abridge | Ambient notes with review, coding, orders | Documentation and evidence review | Ambient SOAP demo, notes | Demo/partial | High |
| 16 | Ambience | Full workflow documentation, CDI, coding | Documentation and revenue integrity | Notes, pharmacy, PDF | Partial | High |
| 17 | Nabla | Ambient docs, dictation, coding | Documentation and coding | Ambient SOAP demo | Demo | High |
| 18 | Suki | Assistant, order staging, coding, Q&A | Clinician workflow burden | Local assistant, SOAP | Partial | High |
| 19 | OpenEvidence | Evidence-graded literature Q&A | Point-of-care evidence retrieval | OMNI Europe PMC + curated sources; `registry.js` claims scanner | Partial | Medium |
| 20 | Regard | Full-chart diagnosis prompts and documentation | Missed diagnoses and documentation gaps | Risk scores, notes | Partial | High |
| 21 | Aidoc | Radiology triage and care coordination | Urgent imaging prioritization | None | Missing | High |
| 22 | Viz.ai | 50+ cleared algorithms and mobile coordination | Time-sensitive disease coordination | None | Missing | High |
| 23 | Qure.ai | Chest X-ray/TB/stroke AI | Accessible imaging screening | Infection-risk content only | Missing | High |
| 24 | PathAI | Digital pathology and biomarker AI | Pathology workflow and biomarkers | None | Missing | High |
| 25 | Paige | Cancer pathology AI | Cancer detection | None | Missing | High |
| 26 | Cleerly | CCTA plaque/ischemia quantification | Coronary risk assessment | Cardiovascular risk content | Missing | High |
| 27 | GE HealthCare Edison | Imaging AI orchestration | Enterprise imaging AI deployment | OMNI app-level orchestration; `registry.js` governance fields | Partial concept | Medium |
| 28 | Siemens AI-Rad Companion | Multi-modality radiology post-processing | Radiology workload | None | Missing | High |
| 29 | Philips | Monitoring decision support | Bedside cognitive load | Vitals ticker, signal quality | Partial | High |
| 30 | NVIDIA MONAI | Medical imaging AI framework | Imaging model development | None; registry pattern borrowed, no MONAI dependency | Not applicable | High |

---

## 6. Cross-cutting findings

### 6.1 The market is vertically specialized

Nearly every platform owns one layer: data (Truveta, TriNetX, Flatiron, Tempus), documentation (Abridge, Ambience, Nabla, Suki, Dragon), imaging (Aidoc, Viz, Qure, Cleerly, Siemens), pathology (PathAI, Paige), genomics (SOPHiA), or infrastructure (NVIDIA). Very few connect a single patient's full multimodal record to reproducible, explainable inference at the point of exploration.

### 6.2 Regulatory clearance is concentrated

Imaging and pathology vendors hold clearances. Documentation and orchestration products are generally unregulated workflow software. CURA MIND must not imply clinical-grade status it does not have.

### 6.3 Evidence transparency is now a product feature

Google's cited timeline, Abridge's confabulation work, Regard's traceability, and OpenEvidence's evidence grading all show that citations and provenance are competitive requirements, not just ethical ones. CURA MIND's provenance-first design is aligned, but it is not yet applied consistently to AI outputs.

### 6.4 Scale is data-network scale, not model scale

The defensible assets are longitudinal, linked, consented data and the governance around them. CURA MIND cannot match population scale. It can win on depth, ownership, local processing, and reproducibility for an individual or a small team.

### 6.5 "Agentic" is used loosely

Several vendors describe agents that assemble cohorts or draft notes. None of the audited public materials demonstrates an agent that executes a broad set of existing clinical functions with deterministic authorization, evidence objects, human confirmation, and an audit trail. That is the specific gap OMNI AI targets.

### 6.6 Access restrictions are part of the competitive landscape

Epic Cosmos cannot be purchased; Truveta and TriNetX require membership; Oracle and Epic AI are EHR-coupled; OpenEvidence is geographically restricted; Tempus and GE pages are bot-protected. These are distribution and access boundaries, not necessarily technical weaknesses.

---

## 7. Corrections to the prior competitive reports

The earlier `reports/competitive_audit/` documents were treated as inputs, not authority. The following claims require correction or qualification:

| Prior claim | Current finding | Action |
|---|---|---|
| Flatiron reports "more than 1,000 publications" | Flatiron's current page reports 2,000+ peer-reviewed publications and 45+ regulatory decisions | Update to 2,000+ |
| Tempus Lens has roughly 9 million de-identified cancer cases | Tempus investor page reports 45M+ research records; the old 9M figure is not verified | Replace with 45M+ research records, labelled company-reported |
| Paige is an independent pathology company | Paige describes itself as "a Tempus company" | Update ownership and competitive grouping |
| PathAI is independent | PathAI has a definitive merger agreement to be acquired by Roche | Add ownership/merger note |
| Siemens chest CT modules are FDA-cleared | Current page says AI-Rad Companion products are regulated devices in their own right; Chest X-ray is pending 510(k) in the US | Do not generalize clearances |
| Cleerly's PARAMOUNT trial met its primary endpoint | Not re-verified in this pass | Remove effect claims; retain CREDENCE/PACIFIC only as company-cited |
| Regard has a Microsoft Dragon Copilot partnership | Not re-verified in this pass | Remove or label unverified |
| OpenEvidence features and scores are current | Official site returned HTTP 200 but served an "Unavailable" page in this pass | Label medium confidence; do not use metrics |
| GE Edison capabilities are fully verified | Product page returned HTTP 404 | Label medium confidence |
| Prior gap analysis labels several capabilities "Working" | Repository audit shows demo, heuristic, interface-only, or disconnected implementations | Replace with the status categories in the audit |
| CURA MIND has no backend and no tests | T0 repaired the FastAPI backend and added 16 pytest, 28 Vitest, and 3 Playwright tests; the backend is not deployed and the default UI remains local | Updated in the audit and checkpoint |
| CURA MIND persists only to localStorage | `src/lib/dataStore.js` is now the persistence seam; local remains the default and server mode exposes health/profiles only; the app snapshot is still local | Qualified, not overclaimed |
| Readmission heuristic uses "~25%" | The unsupported claim was removed in T0; the heuristic remains unvalidated | Updated |
| Model registry is only a demo catalog | T0 separates the registered UCI benchmark (checksum, metrics, limitations) from the demo catalog; no backend enforcement exists | Qualified |

---

## 8. What CURA MIND should not copy

- **Population data licensing.** Truveta, TriNetX, Flatiron, Tempus, and ConcertAI depend on contracts and data networks CURA MIND does not have.
- **Regulated imaging/pathology detection.** Aidoc, Viz, Qure, PathAI, Paige, Cleerly, Siemens, and Philips hold clearances and clinical evidence CURA MIND cannot reproduce quickly or safely.
- **Ambient speech recognition.** Dragon, Abridge, Ambience, Nabla, and Suki have audio pipelines, language models, and EHR integrations. CURA MIND should consume structured text rather than rebuild ASR.
- **EHR-native write-back.** Oracle, Epic, and Google operate inside EHR governance. CURA MIND can export structured summaries; it should not claim write-back.
- **Autonomous diagnosis or coding.** Regard, Ambience, and Suki keep clinicians in the loop. CURA MIND must do the same.
- **Proprietary content.** Do not copy NCCN guidelines, UpToDate content, NEJM content, vendor UI, code, or workflow designs. Use public functional patterns and independently authored content.

---

## 9. What CURA MIND can credibly learn

1. **From Truveta and TriNetX:** make provenance, normalization, and data-quality visible; provide a "verify" view for every cohort or analysis.
2. **From Aetion and Flatiron:** separate analysis specification from execution; show assumptions, negative controls, and validation status.
3. **From Google and Abridge:** cite the source span behind every generated statement; make review the default.
4. **From Regard and Suki:** turn suggestions into a review queue with accept/reject/edit and audit, never autonomous action.
5. **From Epic and Tempus:** treat the patient timeline as the primary object; attach research, notes, and risk to the same longitudinal record.
6. **From Philips:** show trend deviation and data quality, not just a single threshold alert.
7. **From GE and NVIDIA:** govern models and datasets with versioning, intended use, and deployment status.
8. **From OpenEvidence:** grade evidence and expose conflicts rather than presenting a single confident answer.
9. **From Unlearn and Owkin:** label simulations as simulations and federated claims as architecture, not validated clinical capability.
10. **From all 30:** the product is the workflow, not the model. CURA MIND should integrate existing capabilities into a coherent, auditable workflow rather than add more disconnected pages.

---

## 10. Source index

All URLs accessed 2026-11-19 unless otherwise stated. Post-T0 access pass: 28/30 official URLs returned HTTP 200; PathAI returned HTTP 403 (Cloudflare); GE HealthCare Edison returned HTTP 404. OpenEvidence returned HTTP 200 but served an "Unavailable" page; Aetion redirected to Datavant.

**Group A**
- Tempus investor relations: https://investors.tempus.com/ (HTTP 200)
- Tempus Lens: https://www.tempus.com/lens/ (not re-fetched this pass; investor page used)
- Flatiron: https://flatiron.com/real-world-evidence (HTTP 200)
- Truveta: https://www.truveta.com/data/ (HTTP 200)
- TriNetX: https://trinetx.com/solutions/trinetx-live/ (HTTP 200)
- ConcertAI: https://concertai.com/cancerlinq-suite ; https://concertai.com/real-world-evidence (HTTP 200)
- Aetion: https://aetion.com/technology/platform/ (HTTP 200; redirects to Datavant)
- Datavant: https://www.datavant.com/

**Group B**
- SOPHiA GENETICS: https://www.sophiagenetics.com/sophia-ddm/
- Owkin: https://owkin.com/federated-learning/
- Unlearn: https://unlearn.ai/clinical-trial-solutions/
- nference: https://nference.com/nsights/

**Group C**
- Google Gemini for Healthcare: https://cloud.google.com/gemini/healthcare
- Microsoft Dragon Copilot: https://www.microsoft.com/en-us/health-solutions/clinical-workflow/dragon-copilot
- Oracle Health docs: https://docs.oracle.com/en/industries/health/
- Oracle Clinical AI Agent: https://www.oracle.com/health/clinical-suite/clinical-ai-agent/ (HTTP 200; redirects to AI Agents)
- Epic AI: https://www.epic.com/software/ai/
- Epic Cosmos: https://cosmos.epic.com/about
- Abridge: https://www.abridge.com/
- Ambience: https://www.ambiencehealthcare.com/products
- Nabla: https://www.nabla.com/
- Suki: https://suki.ai/suki-assistant/

**Group D**
- OpenEvidence: https://www.openevidence.com/about (HTTP 200 but "Unavailable" page)
- Regard: https://regard.com/

**Group E**
- Aidoc: https://www.aidoc.com/solutions/radiology/
- Viz.ai: https://viz.ai/
- Qure.ai: https://qure.ai/
- PathAI: https://pathai.com/ (HTTP 403; Cloudflare challenge)
- Paige: https://paige.ai/
- Cleerly: https://cleerlyhealth.com/
- GE HealthCare Edison: https://www.gehealthcare.com/products/edison (HTTP 404)
- Siemens AI-Rad Companion: https://www.siemens-healthineers.com/digital-health-solutions/ai-rad-companion
- Philips clinical decision support: https://www.usa.philips.com/healthcare/technology/clinical-decision-support-solutions

**Group F**
- NVIDIA MONAI: https://docs.nvidia.com/clara/monai (HTTP 200 this pass; prior pass had a connection reset)

**Independent scientific sources used in the problem study**
- Jencks SF, Williams MV, Coleman EA. Rehospitalizations among patients in the Medicare fee-for-service program. N Engl J Med. 2009;360(14):1418-1428. doi:10.1056/NEJMsa0803563.
- Coleman EA, Parry C, Chalmers S, Min SJ. The care transitions intervention: results of a randomized controlled trial. Arch Intern Med. 2006;166(17):1822-1828. doi:10.1001/archinte.166.17.1822.
- Kripalani S, LeFevre F, Phillips CO, Williams MV, Basaviah P, Baker DW. Deficits in communication and information transfer between hospital-based and primary care physicians. JAMA. 2007;297(8):831-841. doi:10.1001/jama.297.8.831.
- Kansagara D, Englander H, Salanitro A, et al. Risk prediction models for hospital readmission: a systematic review. JAMA. 2011;306(15):1688-1698. doi:10.1001/jama.2011.1515.
- van Walraven C, Dhalla IA, Bell C, et al. Derivation and validation of an index to predict early death or unplanned readmission after discharge from hospital to the community. CMAJ. 2010;182(6):551-557. doi:10.1503/cmaj.091117.
- Donzé J, Aujesky D, Williams D, Schnipper JL. Potentially avoidable 30-day hospital readmissions in medical patients. JAMA Intern Med. 2013;173(8):632-638. doi:10.1001/jamainternmed.2013.3023.
- Strack B, DeShazo JP, Gennings C, et al. Impact of HbA1c measurement on hospital readmission rates: analysis of 70,000 clinical database patient records. Biomed Res Int. 2014;2014:781670. doi:10.1155/2014/781670.
- Mahmoudi E, Kamdar N, Kim N, Gonzales G, Singh K, Waljee AK. Use of electronic medical records in development and validation of risk prediction models of hospital readmission: systematic review. BMJ. 2020;369:m958. doi:10.1136/bmj.m958.

---

## 11. Conclusion

The 30-platform research supports a narrow, additive strategy. CURA MIND should not compete on data-network scale, regulated imaging, ambient capture, or EHR-native write-back. It should compete on the one thing the market has not integrated well: a patient-owned, local-first, **evidence-linked** record. The primary problem is that medical AI conclusions cannot currently be verified — users cannot tell which claims are supported by data, which are deterministic, which are heuristic, and which are simulated. The transition-of-care packet is the demonstrator where that problem becomes concrete; the reproducible research workspace is where it becomes measurable. The next documents convert this conclusion into a feature matrix, a gap matrix, a prioritized roadmap, and an implementation plan that can be approved or rejected on evidence.
