# Top 30 Healthcare Platforms — Competitive Intelligence Audit

**Prepared for:** CURA MIND additive upgrade
**Audit date:** 18 November 2026
**Scope:** 30 platforms named in the upgrade directive
**Evidence standard:** every capability statement below is attributed to the vendor's own public product page, documentation, regulatory notice, or peer-reviewed publication. Vendor-reported performance figures are labelled as vendor-reported. No independent benchmark is implied unless one is cited.

> **How to read this audit.** These 30 companies are not one market. They cluster into real-world data and evidence, genomics and computational discovery, clinical documentation, point-of-care knowledge, imaging and pathology diagnostics, and AI infrastructure. CURA MIND does not compete with most of them head-on, and this audit does not pretend that it does. The purpose is to locate genuine overlap, identify capabilities CURA MIND already has, and prevent duplicate work.

## Maturity and evidence legend

| Code | Meaning |
|---|---|
| **Commercial-scale** | Multi-site commercial deployment; public customer references or regulatory clearances. |
| **Growth** | Commercial product with narrower deployment or an emerging category. |
| **Research / infrastructure** | Primarily a research platform, developer toolkit, or data network rather than a finished clinical product. |
| **Regulated** | Has at least one FDA clearance/authorisation, CE mark, or equivalent for a clinical indication. |
| **Unregulated workflow** | Productivity or research software not marketed as a diagnostic device. |

---

## Group A — Real-world data and evidence platforms

### 1. Tempus Lens
- **Category:** Oncology real-world data and drug-development platform.
- **Documented capabilities:** Lens is described by Tempus as an agentic platform for oncology drug development that assembles cohorts, simulates trials, and generates fit-for-use evidence. It combines clinical, molecular (DNA/RNA), digital pathology and radiology data; Tempus reports a library of roughly 9 million de-identified cancer cases, with a conversational layer (Tempus One) over the data.
- **Evidence / maturity:** Commercial-scale. Evidence is observational real-world data plus Tempus's own molecular testing; no public, independent head-to-head validation of Lens cohort estimates is asserted here.
- **Integrations:** Enterprise data licensing, pharma R&D workflows, Tempus sequencing services.
- **Limitations:** Oncology-only; observational confounding; contracting and data-access barriers; not a patient-facing record.
- **Overlap with CURA MIND:** Multimodal longitudinal linkage and cohort-style research. CURA MIND operates at patient/workspace scale, not population data-licensing scale.
- **Source:** https://lens.tempus.com/platform ; https://tempus.com/lens

### 2. Flatiron Health
- **Category:** Oncology real-world evidence.
- **Documented capabilities:** Curated oncology EHR-derived datasets (US, UK, Germany, Japan), "Panoramic" longitudinal datasets, LLM-assisted extraction of real-world progression and other variables, and the Telescope AI insight platform. Flatiron reports more than 1,000 publications using its data.
- **Evidence / maturity:** Commercial-scale. The publication count is a vendor-reported metric; individual studies remain observational.
- **Integrations:** Health-system EHR feeds, life-science analytics, regulatory-grade evidence packages.
- **Limitations:** Oncology and specific geographies; EHR documentation bias; proprietary curation pipeline that external researchers cannot fully audit.
- **Overlap with CURA MIND:** Longitudinal evidence assembly and provenance. CURA MIND's provenance model is local and inspectable rather than network-curated.
- **Source:** https://flatiron.com/real-world-evidence ; https://resources.flatiron.com/press/flatiron-health-surpasses-1000-research-publications

### 3. Truveta
- **Category:** EHR data network and research platform.
- **Documented capabilities:** Daily-updated de-identified EHR data from member US health systems, reported at more than 140 million patients, linked with social determinants, mortality and claims; notes and images are available for research. Truveta markets the data as regulatory-grade.
- **Evidence / maturity:** Commercial-scale. A peer-reviewed overview of the data is published by Truveta; independent replication of every derived variable is not claimed.
- **Integrations:** Health-system membership, life-science and academic research access, analytics workspace.
- **Limitations:** US health-system membership bias; de-identification and re-identification risk management; no point-of-care decision support.
- **Overlap with CURA MIND:** Structured plus unstructured longitudinal evidence. CURA MIND is patient-scoped and local-first; Truveta is population-scoped.
- **Source:** https://truveta.com/Truveta-Data ; https://truveta.com/blog/research/continuously-updated-real-world-clinical-data

### 4. TriNetX
- **Category:** Federated global health research network.
- **Documented capabilities:** TriNetX LIVE, a no-code query and analytics platform over a federated network harmonising EHR, laboratory and tumour-registry data. Queries are sent to the data rather than data being pooled, which the company positions as a privacy and compliance advantage.
- **Evidence / maturity:** Commercial-scale. Widely used for feasibility and observational research; results depend on source-data coding.
- **Integrations:** Member health systems, academic research institutions, clinical trial design workflows.
- **Limitations:** Federated schemas constrain variable depth; observational; no direct patient care; query results are estimates.
- **Overlap with CURA MIND:** Privacy-preserving analytics and cohort exploration. CURA MIND's privacy posture is local processing rather than a federated network.
- **Source:** https://trinetx.com/solutions/live-platform ; https://trinetx.com/data

### 5. ConcertAI
- **Category:** Oncology real-world data and AI, including the CancerLinQ Suite.
- **Documented capabilities:** A reported 13-million-patient oncology database drawn from close to 1,000 US cancer centres; CancerLinQ aligns more than 200 data variables with NCCN guidelines and offers real-time treatment comparisons, trial matching, and a proprietary agentic AI layer (Cara) for curation and explainable insights.
- **Evidence / maturity:** Commercial-scale. ASCO-affiliated CancerLinQ heritage; vendor-reported scale.
- **Integrations:** Community oncology practices, life sciences, EHR-derived data pipelines.
- **Limitations:** Oncology; US-centric; guideline alignment is not a substitute for individual clinical judgement.
- **Overlap with CURA MIND:** Guideline-linked decision support and trial matching (CURA MIND has a Clinical Trial Matcher page). CURA MIND's guideline content is local and citation-linked.
- **Source:** https://concertai.com/real-world-evidence ; https://concertai.com/cancerlinq-suite

### 6. Aetion Evidence Platform
- **Category:** Regulatory-grade real-world evidence analytics.
- **Documented capabilities:** AEP is a modular, data-agnostic platform for transparent, reproducible causal analyses of RWD. Aetion describes use across the drug lifecycle, AWS-hosted deployment, alignment with HIPAA, GDPR and 21 CFR Part 11, and an FDA collaboration that included replicating published randomised trials.
- **Evidence / maturity:** Commercial-scale; methodologically explicit. Datavant announced an agreement to acquire Aetion (2025), which may change product packaging.
- **Integrations:** Claims, EHR and registry data; regulatory submissions; AWS Marketplace.
- **Limitations:** Evidence quality is bounded by the source data and study design; requires epidemiologic expertise; not a clinical UI.
- **Overlap with CURA MIND:** Reproducible analysis and provenance. CURA MIND's causal/XAI modules are exploratory, not regulatory-grade.
- **Source:** https://aetion.com/technology/platform/ ; https://news.aetion.com/aetion-launches-aetion-evidence-platform-availability-in-aws-marketplace

---

## Group B — Genomics, federated learning and computational discovery

### 7. SOPHiA GENETICS
- **Category:** Genomic analysis and interpretation platform.
- **Documented capabilities:** SOPHiA DDM analyses raw sequencing data for oncology (SNVs, indels, CNVs, HRD, MSI), rare disease, liquid biopsy and pharmacogenomics; it is vendor- and sequencer-agnostic, with quality warnings and structured reports. The company advertises 98–99% analytical accuracy on its site (vendor claim).
- **Evidence / maturity:** Commercial-scale, regulated in some applications. CE-IVD and research-use configurations exist; the exact regulatory status varies by assay and jurisdiction.
- **Integrations:** Sequencing laboratories, hospital genetics, Azure/NVIDIA compute.
- **Limitations:** Genomics-only; interpretation depends on the underlying assay and knowledge base; not a whole-person record.
- **Overlap with CURA MIND:** Variant review and pharmacogenomics (CURA MIND has genetic profile, family genome, ZKP genomics). CURA MIND is not a clinical-grade variant caller.
- **Source:** https://sophiagenetics.com/sophia-ddm ; https://sophiagenetics.com/applications/pharmacogenomics

### 8. Owkin
- **Category:** Federated learning and AI for biomedical discovery.
- **Documented capabilities:** Owkin Connect/Substra enables model training across distributed data without exchanging records; multimodal patient data and foundation models support biomarker discovery, trial enrichment and an "AI scientist" (K Pro) for target discovery. Published federated-learning work in Nature Medicine is cited by the company.
- **Evidence / maturity:** Growth/commercial research. Peer-reviewed methods exist; clinical deployment is narrower than the platform narrative.
- **Integrations:** Hospital consortia, pharma partners, pathology and omics data.
- **Limitations:** Research use; federated infrastructure requires site participation; model portability across scanners and populations is not guaranteed.
- **Overlap with CURA MIND:** Federated research page and local-first privacy. CURA MIND does not train cross-site foundation models.
- **Source:** https://owkin.com/federated-learning ; https://owkin.com

### 9. Unlearn
- **Category:** Digital twins for clinical trials.
- **Documented capabilities:** Disease-specific Digital Twin Generators produce forecasts of individual disease progression from baseline data, intended to reduce control-arm sample size and increase trial power. Unlearn states that its digital-twin method received a qualification opinion from the European Medicines Agency for Phase 2/3 use.
- **Evidence / maturity:** Growth, regulated-adjacent. Disease-specific models exist for ALS, Huntington's, Alzheimer's and others.
- **Integrations:** Trial sponsors, statistical analysis plans, regulatory interactions.
- **Limitations:** Requires historical patient-level data; disease-specific; regulatory acceptance varies; not a bedside tool.
- **Overlap with CURA MIND:** The Patient Digital Twin page is an interactive simulation, not a validated trial surrogate. The audit must not conflate the two.
- **Source:** https://unlearn.ai/clinical-trial-solutions ; https://unlearn.ai/platform/digital-twin-technology

### 10. nference
- **Category:** Federated clinical AI and real-world evidence.
- **Documented capabilities:** nSights ingests structured EHR, notes, imaging and waveforms from academic medical centres into a federated analytics platform; capabilities include cohort design, patient-journey exploration and predictive models. The company reports 6.8M+ to 11M+ patient lives depending on the page.
- **Evidence / maturity:** Commercial-scale research network (Mayo Clinic, Duke Health and others cited).
- **Integrations:** Health-system data partnerships; life-science research.
- **Limitations:** Partner-network access; unstructured-data extraction error; observational.
- **Overlap with CURA MIND:** Multimodal evidence linking and cohort exploration. CURA MIND is single-workspace and inspectable.
- **Source:** https://nference.com/nsights ; https://nference.com/medical

---

## Group C — Clinical documentation, ambient AI and EHR agents

### 11. Google Gemini for Healthcare
- **Category:** Enterprise healthcare AI platform.
- **Documented capabilities:** Launched 10 November 2026, Gemini for healthcare is a purpose-built agent for Gemini Enterprise Standard/Plus customers, initially in preview in the US. It connects to clinical records and multimodal data (charts, images, labs), supports multi-agent workflows, and is positioned for clinical, operational and financial tasks under healthcare governance controls.
- **Evidence / maturity:** Growth. Public launch is recent; independent clinical-outcome evidence is limited. Google publishes model cards and healthcare privacy commitments.
- **Integrations:** Google Cloud, EHR connectors, Gemini Enterprise.
- **Limitations:** Preview status; cloud dependency; configuration and governance are customer responsibilities; not a patient-owned record.
- **Overlap with CURA MIND:** OMNI-style orchestration and multimodal chart understanding. CURA MIND runs locally, with deterministic tools and explicit evidence objects.
- **Source:** https://cloud.google.com/gemini/healthcare ; https://cloud.google.com/blog/products/ai-machine-learning/gemini-for-healthcare

### 12. Microsoft Dragon Copilot
- **Category:** Ambient clinical documentation and voice assistant.
- **Documented capabilities:** Combines Dragon Medical speech recognition with DAX ambient technology; ambient note drafting, dictation, review workflows, multilingual capture, nursing workflows, and task automation inside existing EHR documentation. Microsoft reports more than 3 million ambient patient encounters assisted (vendor-reported).
- **Evidence / maturity:** Commercial-scale; unregulated workflow software. Microsoft publishes a transparency white paper.
- **Integrations:** Major EHRs, Microsoft Cloud for Healthcare, mobile apps.
- **Limitations:** Documentation quality depends on audio and specialty; clinician review required; not diagnostic.
- **Overlap with CURA MIND:** The existing Ambient Voice SOAP page. CURA MIND should not rebuild a scribe; it can consume structured notes.
- **Source:** https://www.microsoft.com/en-us/health-solutions/clinical-workflow/dragon-copilot ; https://learn.microsoft.com/en-us/industry/healthcare/dragon-copilot/whitepapers/transparency

### 13. Oracle Health Clinical AI Agent
- **Category:** EHR-embedded clinical AI agent.
- **Documented capabilities:** Chart summarisation, critical-information surfacing, draft notes and orders, coding, dictation, chart review and nursing documentation. Oracle announced US availability for inpatient/ED note generation (March 2026), coding/dictation/chart review expansion (August 2026) and nursing availability (September 2026).
- **Evidence / maturity:** Commercial-scale; unregulated workflow. Tightly coupled to Oracle Health EHR data.
- **Integrations:** Oracle Health/Cerner EHR, clinical suites.
- **Limitations:** Strongest inside Oracle Health; documentation and coding focus; limited independent validation.
- **Overlap with CURA MIND:** Clinical notes/SOAP and report generation. CURA MIND's differentiator is the local evidence chain, not EHR-native authoring.
- **Source:** https://www.oracle.com/health/clinical-suite/clinical-ai-agent/ ; https://oracle.com/news/announcement/oracle-health-expands-clinical-ai-agent-with-coding-dictation-chart-review-2026-08-19

### 14. Epic AI
- **Category:** EHR-native AI and patient-facing assistant.
- **Documented capabilities:** Epic AI charting, inbox/workspace assistance, predictive models, the Emmie patient assistant inside MyChart (scheduling, billing, statements), and Cosmos, a research database reported at roughly 320 million patients and 21 billion encounters. Epic reports more than 85% of customers using some Epic AI and has announced an agent platform.
- **Evidence / maturity:** Commercial-scale; mix of regulated predictive models and unregulated generative features. Cosmos is a de-identified research asset available to participating organisations.
- **Integrations:** Epic EHR, MyChart, Cosmos.
- **Limitations:** Epic-ecosystem lock-in; Cosmos access is restricted to approved participants and cannot be purchased; generative features require governance.
- **Overlap with CURA MIND:** Patient-facing assistance and research data. CURA MIND is EHR-agnostic and patient-owned.
- **Source:** https://epic.com/software/ai ; https://cosmos.epic.com/about

### 15. Abridge
- **Category:** Ambient clinical intelligence.
- **Documented capabilities:** Conversation capture, structured note generation, linked evidence for verifying AI drafts, visit preparation, orders captured during conversation, patient summaries, inpatient H&P/progress notes, and a nursing product. Abridge reports 300+ health-system customers.
- **Evidence / maturity:** Commercial-scale; unregulated workflow. Linked evidence is a meaningful transparency feature.
- **Integrations:** Epic Haiku/Hyperspace and other EHR workflows.
- **Limitations:** Documentation-only; audio/privacy dependencies; specialty coverage varies.
- **Overlap with CURA MIND:** Note generation and evidence linking. Abridge's linked-evidence pattern is a design reference, not a capability CURA MIND should duplicate.
- **Source:** https://abridge.com/ai ; https://abridge.com/platform/clinicians

### 16. Ambience Healthcare
- **Category:** Ambient documentation, CDI and coding.
- **Documented capabilities:** AutoScribe across 100+ specialties (including emergency and hospital medicine), point-of-care CDI, ICD-10 code recommendations, a Conditions Advisor for inpatient documentation, care orchestration for inpatient teams, and a nursing suite that turns narrated assessments into structured flowsheets. The company states parts of the platform are built on OpenAI models.
- **Evidence / maturity:** Commercial-scale; unregulated workflow plus coding support. "3x ROI" is a vendor marketing claim.
- **Integrations:** Major EHRs, Microsoft Azure Marketplace.
- **Limitations:** Documentation/coding scope; model-provider dependency; clinical review required.
- **Overlap with CURA MIND:** SOAP notes and clinical report export. CURA MIND is not a coding product.
- **Source:** https://www.ambiencehealthcare.com/products ; https://ambiencehealthcare.com/blog/ambience-healthcare-launches-care-orchestration-for-inpatient-teams

### 17. Nabla Copilot
- **Category:** Ambient AI and clinical documentation.
- **Documented capabilities:** Ambient note generation, dictation, real-time intelligence, ICD-10 coding suggestions, personalised note editing ("Magic Edit"), and EHR integrations including Epic and NextGen. Nabla publishes an evaluation whitepaper and offers a developer API.
- **Evidence / maturity:** Commercial-scale; unregulated workflow. Vendor evaluation, not independent regulatory validation.
- **Integrations:** Epic, NextGen, API/WebSocket transcription.
- **Limitations:** Documentation/coding; specialty and language coverage; audio quality dependence.
- **Overlap with CURA MIND:** Ambient SOAP. CURA MIND has a working local prototype; there is no reason to rebuild Nabla.
- **Source:** https://nabla.com ; https://nabla.com/coding

### 18. Suki Assistant
- **Category:** Voice AI assistant for clinicians.
- **Documented capabilities:** Ambient note generation, dictation, ICD-10 coding, clinical Q&A, patient summaries, pre-charting and problem-based charting, with integration across 100+ EHRs. Suki reports an average 76% reduction in documentation time (vendor-reported).
- **Evidence / maturity:** Commercial-scale; unregulated workflow. Enterprise rollout at Rush is publicly cited.
- **Integrations:** 100+ EHRs, developer documentation/MCP tooling.
- **Limitations:** Documentation and Q&A; not a diagnostic or research platform; vendor-reported productivity.
- **Overlap with CURA MIND:** AI assistant and note drafting. CURA MIND's AI Assistant is grounded in local application state; OMNI executes deterministic tools.
- **Source:** https://suki.ai/suki-assistant ; https://www.suki.ai/clinicians/

---

## Group D — Point-of-care knowledge and diagnostic insight

### 19. OpenEvidence
- **Category:** Evidence-grounded medical knowledge platform.
- **Documented capabilities:** Clinical question answering grounded in peer-reviewed literature and guidelines, with official AI collaborations with NEJM and NCCN. EvidenceGrade grades the strength of cited evidence; the platform is free to verified healthcare professionals and reports a perfect USMLE score (vendor-reported).
- **Evidence / maturity:** Commercial-scale in HCP workflow; not a medical device. Evidence quality is citation-linked, but answer synthesis can still err.
- **Integrations:** Web/mobile, HCP verification, journal and guideline content.
- **Limitations:** Knowledge retrieval, not patient-specific inference; US-centric licensing; no local record access.
- **Overlap with CURA MIND:** Literature retrieval and citation display (OMNI uses Europe PMC plus curated sources). OpenEvidence is the benchmark for citation transparency.
- **Source:** https://openevidence.com/about ; https://openevidence.com/user-guide/ask-overview

### 20. Regard
- **Category:** AI clinical insights and diagnosis support.
- **Documented capabilities:** Reads the full EHR record, surfaces undiagnosed conditions, recommends diagnoses, drafts notes, supports HCC capture and chart review, and offers a conversational clinical agent ("Max"). Regard states that every conclusion is traceable.
- **Evidence / maturity:** Growth/commercial; unregulated workflow. Deployed with US health systems; partnership with Microsoft Dragon Copilot announced for HIMSS 2026.
- **Integrations:** EHRs, Microsoft Dragon Copilot.
- **Limitations:** US documentation/coding incentives shape the product; diagnosis suggestions require clinician verification; no independent outcome trial asserted.
- **Overlap with CURA MIND:** Diagnostic insight and chart review. CURA MIND's risk engines are transparent scoring models, not revenue-cycle diagnosis capture.
- **Source:** https://regard.com/technology ; https://withregard.com

---

## Group E — Imaging, cardiology and enterprise AI

### 21. Aidoc
- **Category:** Radiology AI triage and care coordination.
- **Documented capabilities:** A single platform running a large portfolio of FDA-cleared algorithms for time-sensitive findings (e.g., intracranial haemorrhage, large-vessel occlusion, pulmonary embolism, pneumothorax, aortic dissection), plus a comprehensive abdomen CT foundation model with multiple cleared indications. Aidoc reports deployment across nearly 2,000 hospitals.
- **Evidence / maturity:** Commercial-scale; FDA-cleared/CE-marked indications. Clearance is not a claim of improved patient outcomes for every indication.
- **Integrations:** PACS, radiology workflows, care teams.
- **Limitations:** Imaging-only; performance varies by scanner/protocol; workflow value depends on activation.
- **Overlap with CURA MIND:** None direct. CURA MIND has no imaging diagnostic engine and should not claim one.
- **Source:** https://www.aidoc.com/solutions/radiology/ ; https://aidoc.com/about/news/ai-saving-brain-fda-clears-aidocs-complete-ai-stroke-package

### 22. Viz.ai
- **Category:** AI disease detection and care coordination.
- **Documented capabilities:** More than 50 FDA-cleared algorithms, with flagship large-vessel-occlusion detection and HIPAA-compliant mobile care coordination across stroke networks; deployed in over 1,700 hospitals. Published studies report reductions in transfer times (company-cited).
- **Evidence / maturity:** Commercial-scale; FDA-cleared. Real-world studies exist; independent replication varies by outcome.
- **Integrations:** PACS, EMS, stroke networks, mobile.
- **Limitations:** Neurovascular/cardiac focus; image-dependent; coordination benefits require network adoption.
- **Overlap with CURA MIND:** None direct. CURA MIND's Tele-ICU page is a UI/workflow concept, not an FDA-cleared detection system.
- **Source:** https://viz.ai ; https://viz.ai/large-vessel-occlusion

### 23. Qure.ai
- **Category:** Radiology AI for screening and triage.
- **Documented capabilities:** qXR chest X-ray detection (including TB, lung nodules, pneumothorax, pleural effusion, cardiothoracic ratio), qER head CT, and qSpot-TB. Multiple FDA 510(k) clearances and CE marks; a paediatric TB indication is cited.
- **Evidence / maturity:** Commercial-scale in global health and radiology; regulated indications. Screening performance depends on population prevalence.
- **Integrations:** PACS, portable X-ray devices, public-health programmes.
- **Limitations:** Imaging-only; regulatory claims differ by country; not a full diagnostic pathway.
- **Overlap with CURA MIND:** Infection risk and TB content, but not image interpretation. Do not conflate a risk questionnaire with qXR.
- **Source:** https://qure.ai/us/regulatory-and-privacy ; https://qure.ai/us/evidences

### 24. PathAI
- **Category:** Digital pathology AI.
- **Documented capabilities:** AISight image management system and AISight Dx, which received FDA clearance for primary diagnosis with a predetermined change control plan; AI products for tumour detection, biomarker quantification and tumour-microenvironment analysis (PathExplore), deployed in labs and trials.
- **Evidence / maturity:** Commercial-scale; FDA-cleared for specified uses. Pathology AI performance is tissue- and assay-specific.
- **Integrations:** Digital pathology scanners, lab workflows, biopharma trials.
- **Limitations:** Pathology-only; scanner and stain variability; primary diagnosis still requires a pathologist.
- **Overlap with CURA MIND:** None direct. CURA MIND does not process whole-slide images.
- **Source:** https://pathai.com/ai-product-solution ; https://pathai.com/news/pathai-receives-fda-clearance-for-aisight-dx-platform-for-primary-diagnosis

### 25. Paige
- **Category:** Digital pathology diagnostics.
- **Documented capabilities:** Paige Prostate received the first FDA De Novo authorisation for an AI-based pathology tool to help detect prostate cancer; Paige PanCancer has Breakthrough Device designation; FullFocus viewer is FDA 510(k)-cleared. The company also offers a digital pathology platform.
- **Evidence / maturity:** Commercial-scale; regulated. The original Paige Prostate validation is published; independent post-market performance is less established.
- **Integrations:** Leica Aperio scanners, pathology labs.
- **Limitations:** Narrow organ-specific indications; digitisation requirements; not a general diagnostic AI.
- **Overlap with CURA MIND:** None direct.
- **Source:** https://paige.ai/diagnostic-ai ; https://www.fda.gov/news-events/press-announcements/fda-authorizes-software-can-help-identify-prostate-cancer

### 26. Cleerly
- **Category:** AI-enabled coronary CT analysis.
- **Documented capabilities:** Quantifies and characterises coronary plaque, stenosis and ischaemia likelihood from coronary CT angiography; FDA-cleared LABS and ISCHEMIA products; a CAD staging system has Breakthrough Device designation. The PARAMOUNT randomised trial of AI-enabled plaque-based care reported meeting its primary endpoint at AHA 2026 (company announcement).
- **Evidence / maturity:** Commercial-scale; FDA-cleared. PARAMOUNT is a notable randomised outcome trial, though full peer-reviewed results should be checked before citing effect sizes.
- **Integrations:** Cardiac CT labs, health systems, payers (CPT code for ISCHEMIA cited).
- **Limitations:** Requires CCTA; imaging and population constraints; not a substitute for invasive angiography or clinical judgement.
- **Overlap with CURA MIND:** Cardiovascular risk content and Cardio-Genomic Cross-Map, but no imaging quantification. Do not claim equivalence.
- **Source:** https://cleerly.com/what-is-cleerly ; https://cleerly.com/press/paramount-first-randomized-trial

### 27. GE HealthCare Edison
- **Category:** Enterprise intelligence platform for medical imaging and devices.
- **Documented capabilities:** Edison aggregates data from multiple sources and devices, hosts AI applications and smart devices, provides an AI Orchestrator for curated third-party and GE apps, a developer programme, and an integration with the ACR AI-LAB. Data traceability during algorithm development is emphasised.
- **Evidence / maturity:** Commercial-scale; mix of regulated device features and unregulated orchestration.
- **Integrations:** GE imaging modalities, PACS, third-party apps, hospital IT.
- **Limitations:** Device/enterprise-centric; value depends on GE installed base; not a patient-owned longitudinal record.
- **Overlap with CURA MIND:** AI orchestration concept. CURA MIND's orchestrator is application-level and deterministic, not device-level.
- **Source:** https://www.gehealthcare.com/products/edison ; https://gehealthcare.com/en/services/digital-solutions/applied-intelligence-applications

### 28. Siemens Healthineers AI-Rad Companion
- **Category:** AI-powered radiology post-processing.
- **Documented capabilities:** Deep-learning modules for chest CT, chest X-ray and MR that segment anatomy, highlight abnormalities, and compare measurements with reference values; runs on the teamplay platform. Several chest CT modules are FDA-cleared; availability and clearance vary by country.
- **Evidence / maturity:** Commercial-scale; regulated modules. Module-specific validation; not a general diagnostic system.
- **Integrations:** Siemens scanners, teamplay, PACS.
- **Limitations:** Imaging-only; modality-specific; requires compatible acquisition.
- **Overlap with CURA MIND:** None direct.
- **Source:** https://www.siemens-healthineers.com/digital-health-solutions/ai-rad-companion ; https://siemens-healthineers.com/en-us/press-room/press-releases/fdaclearsairadcompanion.html

### 29. Philips Healthcare AI
- **Category:** Enterprise imaging, monitoring and clinical decision support.
- **Documented capabilities:** AI across imaging, cardiology, patient monitoring and clinical decision support (e.g., ST Map, Horizon Trends, ProtocolWatch); AI Manager provides a vendor-neutral integration point for AI assets; Capsule solutions connect device data into the record.
- **Evidence / maturity:** Commercial-scale; mix of regulated devices and workflow software. Claims are product-specific.
- **Integrations:** Philips monitors, imaging systems, hospital IT, third-party AI.
- **Limitations:** Enterprise/device-centric; integration projects are heavy; not a research workspace.
- **Overlap with CURA MIND:** Patient monitoring and device data (CURA MIND has a Device Interface and live vitals). CURA MIND is a local workspace, not a monitor vendor.
- **Source:** https://www.usa.philips.com/healthcare/technology/clinical-decision-support-solutions ; https://philips.com/a-w/about/ai-in-healthcare.html

---

## Group F — AI infrastructure

### 30. NVIDIA MONAI / Clara
- **Category:** Open medical-imaging AI framework and enterprise toolkit.
- **Documented capabilities:** MONAI Core is a PyTorch-based domain framework for medical imaging; MONAI Label supports interactive annotation; Auto3DSeg provides automated 3D segmentation; NVIDIA FLARE supports federated learning; the MONAI Toolkit container is available under NVIDIA AI Enterprise. Clara Train is the older SDK lineage.
- **Evidence / maturity:** Research/infrastructure. Widely used in peer-reviewed imaging research; not a clinical product by itself.
- **Integrations:** PyTorch ecosystem, NVIDIA GPUs, enterprise AI platforms.
- **Limitations:** Requires ML engineering; no clinical workflow, regulatory clearance or patient record; not comparable to a finished application.
- **Overlap with CURA MIND:** Model development tooling. CURA MIND's models are tabular/clinical and scikit-learn-based; MONAI is not needed unless imaging is added.
- **Source:** https://docs.nvidia.com/clara/monai ; https://catalog.ngc.nvidia.com/orgs/nvidia/teams/clara/containers/monai-toolkit

---

## Cross-cutting observations

1. **The market is vertically specialised.** Nearly every platform owns one layer: data (Truveta, TriNetX, Flatiron), documentation (Abridge, Ambience, Nabla, Suki, Dragon), imaging (Aidoc, Viz, Qure, Cleerly, Siemens), pathology (PathAI, Paige), genomics (SOPHiA), or infrastructure (NVIDIA). Very few connect a single patient's full multimodal record to reproducible, explainable inference at the point of exploration.
2. **Regulatory clearance is concentrated in imaging and pathology.** Documentation and orchestration products are generally unregulated workflow software. CURA MIND must not imply clinical-grade status it does not have.
3. **Evidence transparency is becoming a product feature.** OpenEvidence's EvidenceGrade, Abridge's linked evidence and Regard's traceability all show that citations and provenance are now competitive, not just ethical, requirements. CURA MIND's provenance-first design is aligned with this trend.
4. **Scale is data-network scale, not model scale.** The defensible assets are longitudinal, linked, consented data and the governance around them. CURA MIND cannot match population scale; it can win on depth, ownership and reproducibility for an individual or a research team.
5. **"Agentic" is used loosely.** Several vendors describe agents that assemble cohorts or draft notes. None of the audited public materials demonstrates an agent that executes a broad set of existing clinical functions with deterministic authorization and audit. That is the specific gap OMNI AI targets.

## What CURA MIND already has (verified in this repository)

- Longitudinal patient record with medical records, blood/lab data, genetic records, device signals, and a unified timeline.
- Liver fibrosis assessment, readmission risk, multi-disease risk engine, infection/exposure prophylaxis, biomarker mapping, cross-domain and family-genome analysis.
- Explainability (XAI), causal analysis, OOD/adversarial guard, zero-knowledge genomics UI.
- Research workspace: dataset builder, research lab, model registry, validation study, fairness, federated research, trial matcher, synthetic cohort, discovery reports.
- Local-first architecture; no required cloud data upload for the working frontend.
- New: OMNI AI tool registry with 21 tools over 11 agent roles, deterministic routing, evidence objects, audit log, and a confirmation-gated write action.
- New: reproducible UCI 30-day readmission experiment with patient-disjoint splits, calibration, bootstrap CIs, permutation importance and artifact-backed UI.

## What CURA MIND does not have (and should not claim)

- FDA-cleared imaging, pathology or ECG diagnostics.
- Population-scale EHR data licences.
- Ambient scribe accuracy validated against a health system's documentation standards.
- Clinical-grade variant calling or genomic interpretation.
- Prospective clinical outcome evidence.
- Enterprise EHR certification or HIPAA/GDPR certification as a deployed product.

These boundaries are stated deliberately. The competitive position depends on credibility, not on claiming parity with regulated devices.
