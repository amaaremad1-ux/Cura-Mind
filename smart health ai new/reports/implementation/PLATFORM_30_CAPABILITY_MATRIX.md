# 30-Platform Capability Matrix

This table is generated from `src/lib/platformCapabilityMatrix.js`, the same data
the in-app Research Intelligence workspace renders. Status describes what CURA
MIND actually implements, not a claim of affiliation, access, or proprietary
integration with these vendors.

## Summary (30 platforms)

- **Implemented (native):** 0
- **Verified external service:** 0
- **Local research implementation:** 6
- **Simulation / demo only:** 11
- **Not implemented:** 13

## Status legend

- **Implemented (native):** a working local capability exists and is tested.
- **Verified external service:** the integration calls a real public endpoint.
- **Local research implementation:** a transparent local implementation exists;
  it is not a validated clinical product.
- **Simulation / demo only:** a workflow or visualization exists with synthetic
  or explicitly supplied data; no production engine is claimed.
- **Not implemented:** no model, data, credentials, or integration exists.

## Matrix

| # | Platform | Capability benchmarked | CURA MIND system | Status | Existing CURA MIND capability | Remaining gap |
|---:|---|---|---|---|---|---|
| 1 | Tempus AI / Tempus Lens | Precision-medicine and molecular context | Unified Medical Intelligence | Local research implementation | GeneticExplorer, BiomarkerMap, UnifiedDashboard | EHR and molecular fusion remains partial |
| 2 | Flatiron Health | Oncology longitudinal RWE | Longitudinal Patient Intelligence | Simulation / demo only | PatientTimeline, oncology modules | No oncology RWE warehouse |
| 3 | Truveta | Multi-source RWD and population analytics | Cohort Builder and Data Quality | Simulation / demo only | Research Data Hub, cohort engine | No real population warehouse |
| 4 | TriNetX | Cohort discovery and feasibility | Cohort Builder | Local research implementation | Cohort explorer | Limited criterion engine |
| 5 | ConcertAI | Oncology analytics and patient journeys | Unified Medical Intelligence | Simulation / demo only | Oncology and longitudinal modules | No oncology evidence warehouse |
| 6 | Aetion Evidence Platform | Transparent RWE analysis | Research and Evidence systems | Local research implementation | Research methodology, validation | No causal design suite |
| 7 | SOPHiA GENETICS | Genomic molecular interpretation | Genomic data adapter | Local research implementation | GeneticExplorer, family genome | No clinical variant engine |
| 8 | Owkin | Multimodal and federated concepts | Federated/multimodal adapters | Simulation / demo only | FederatedResearch, multimodal signal modules | No live federation |
| 9 | Unlearn | Digital-twin trajectories | Longitudinal simulation | Simulation / demo only | PatientDigitalTwin | No prospective twin validation |
| 10 | nference | Biomedical entity and knowledge discovery | Research Knowledge Graph | Local research implementation | Local knowledge base, OMNI literature search | No production knowledge graph yet |
| 11 | Google Gemini for Healthcare | Medical multimodal synthesis | CURA AI orchestration | Not implemented | OMNI, AI Assistant | No hosted model integration |
| 12 | Microsoft Dragon Copilot | Ambient clinical voice | Multimodal voice adapter | Simulation / demo only | AmbientVoiceSOAP | No speech provider |
| 13 | Oracle Health Clinical AI Agent | Contextual workflow agents | AI Orchestration and Workflow | Not implemented | OMNI workflow routing | No EHR integration |
| 14 | Epic AI | EHR context and care coordination | Canonical record ingestion | Not implemented | Medical records module | No Epic API connection |
| 15 | Abridge | Conversation summarization | Conversation documentation adapter | Simulation / demo only | ClinicalNotesSOAP, AI Assistant | No live speech/NLP provider |
| 16 | Ambience Healthcare | Ambient documentation | Documentation workflow | Simulation / demo only | AmbientVoiceSOAP | No transcription service |
| 17 | Nabla Copilot | Medical conversation assistance | Documentation workflow | Simulation / demo only | ClinicalNotesSOAP | No live medical transcription |
| 18 | Suki Assistant | Voice workflow assistance | Voice adapter | Not implemented | Voice placeholders | No live speech service |
| 19 | OpenEvidence | Evidence-grounded literature retrieval | Evidence & Literature Adapter | Local research implementation | OMNI live Europe PMC search and curated sources | Ranking and appraisal are limited |
| 20 | Regard | Chart synthesis and finding extraction | Unified Medical Intelligence | Simulation / demo only | Medical records extraction | No production clinical NLP |
| 21 | Aidoc | Radiology prioritization | Imaging adapter | Not implemented | No imaging inference implementation | No imaging model |
| 22 | Viz.ai | Time-sensitive imaging workflows | Workflow notification adapter | Not implemented | TeleICU alert hub | No imaging integration |
| 23 | Qure.ai | Chest imaging AI | Imaging adapter | Not implemented | No chest imaging engine | No model or API |
| 24 | PathAI | Digital pathology | Pathology adapter | Not implemented | No pathology implementation | No slide engine |
| 25 | Paige | Cancer pathology AI | Pathology adapter | Not implemented | No pathology implementation | No slide engine |
| 26 | Cleerly | Cardiac quantitative imaging | Imaging/risk adapter | Simulation / demo only | Cardiology module | No imaging model |
| 27 | GE HealthCare Edison | Imaging AI ecosystem | Multimodal Imaging Infrastructure | Not implemented | No vendor-neutral imaging pipeline | No production adapter |
| 28 | Siemens Healthineers AI-Rad Companion | Radiology quantification | Imaging adapter | Not implemented | No imaging implementation | No model/API |
| 29 | Philips Healthcare AI | Clinical image processing | Imaging adapter | Not implemented | No imaging implementation | No model/API |
| 30 | NVIDIA MONAI | Reproducible medical imaging pipelines | Multimodal pipeline interface | Not implemented | No MONAI runtime integration | No imaging pipeline |

## Honest boundaries

- No vendor API, dataset, credential, or affiliation is asserted.
- Imaging and pathology implementations are not present. Those rows are marked
  `Not implemented` rather than represented by a placeholder viewer.
- External retrieval is limited to public Europe PMC plus the curated source
  catalogue. It does not provide the ranking or appraisal of commercial
  evidence products.
- Public reference URLs are recorded in the source file but were not
  independently re-validated in this session.
