# Top 30 Competitor Comparison (Condensed)

**Full audit:** `reports/competitive_audit/top_30_platforms.md`, `top_30_feature_matrix.md`, `competitor_gap_analysis.md`.
**Date:** 19 November 2026.
**Caveat:** "Strength" is a summary of public documentation, not an independent benchmark. No vendor performance claim is treated as validated.

## 1. Comparison table

| # | Platform | Category | Publicly documented strength | Relationship to CURA MIND |
|---|---|---|---|---|
| 1 | Tempus Lens | Oncology RWD / drug development | Multimodal clinical, molecular, pathology, imaging data; cohort assembly and trial simulation at ~9M cases | Different scale and buyer; overlaps on multimodal linkage, not on local patient depth |
| 2 | Flatiron Health | Oncology RWE | Curated US/UK/DE/JP oncology datasets; 1,000+ publications; Telescope AI | Data-network scale; CURA MIND cannot match data; shares evidence/linkage ambition |
| 3 | Truveta | EHR data network | 140M+ patients, linked SDOH/mortality/claims, notes and images | Population scale vs individual depth; no point-of-care workspace |
| 4 | TriNetX | Federated RWD network | No-code queries over a global federated EHR/lab/registry network | Privacy-preserving analytics; CURA MIND is local, not federated network-scale |
| 5 | ConcertAI | Oncology RWD / AI | 13M-patient oncology database; CancerLinQ with NCCN alignment; Cara agent | Guideline-linked insights; CURA MIND has trial matcher and risk engines, not oncology RWD |
| 6 | Aetion | Regulatory-grade RWE | Transparent, reproducible causal analyses; CFR Part 11 alignment; FDA collaboration | Methodological gold standard; CURA MIND is exploratory, not regulatory-grade |
| 7 | SOPHiA GENETICS | Genomic analysis | Vendor-agnostic DDM analysis for oncology, rare disease, liquid biopsy, PGx | Genomics depth; CURA MIND interprets/links variants, does not call them clinically |
| 8 | Owkin | Federated AI / discovery | Federated learning (Connect/Substra), multimodal models, AI scientist | Privacy-preserving research; CURA MIND has local + federated UI, not multi-site training |
| 9 | Unlearn | Digital twins for trials | EMA-qualified digital twin method for Phase 2/3; disease-specific generators | Trial surrogate; CURA MIND's digital twin is an interactive simulation, not a validated control arm |
| 10 | nference | Federated clinical AI | 6.8M–11M+ patient nSights network; structured + notes + imaging | Multimodal research at network scale; CURA MIND is single-workspace |
| 11 | Google Gemini for Healthcare | Enterprise healthcare AI | Launched Nov 2026; multimodal chart/image/lab understanding; Gemini Enterprise connectors | Orchestration and multimodal reasoning; cloud-only, preview, enterprise |
| 12 | Microsoft Dragon Copilot | Ambient documentation | Dragon + DAX; ambient notes, dictation, multilingual, nursing | Documentation; CURA MIND consumes notes, does not rebuild a scribe |
| 13 | Oracle Health Clinical AI Agent | EHR-embedded agent | Chart summary, notes, orders, coding, dictation, nursing | EHR-native workflow; CURA MIND is EHR-agnostic and local |
| 14 | Epic AI | EHR AI + patient assistant | Emmie in MyChart, Epic AI charting, Cosmos ~320M patients, agent platform | Ecosystem and scale; CURA MIND cannot integrate at that depth |
| 15 | Abridge | Ambient clinical intelligence | Linked evidence, 300+ health systems, inpatient and nursing | Documentation transparency benchmark; no cross-domain record reasoning |
| 16 | Ambience Healthcare | Ambient + CDI/coding | 100+ specialties, CDI, ICD-10, conditions advisor, nursing | Coding/CDI out of scope for CURA MIND |
| 17 | Nabla Copilot | Ambient documentation | Ambient, dictation, coding, Epic/NextGen integrations | Documentation; not a competitor for the research workspace |
| 18 | Suki Assistant | Voice AI assistant | Ambient, dictation, coding, Q&A, 100+ EHRs | Assistant UX; CURA MIND's AI Assistant is grounded in local app state |
| 19 | OpenEvidence | Evidence-grounded knowledge | NEJM/NCCN collaborations, EvidenceGrade, free to HCPs | Closest on citations; no patient record or function execution |
| 20 | Regard | Chart-wide diagnosis support | Reads full record, recommends diagnoses, HCC capture, Max agent | Closest on chart-wide insight; diagnosis/coding orientation differs |
| 21 | Aidoc | Radiology triage | Broad FDA-cleared portfolio; abdomen CT foundation model; ~2,000 hospitals | Regulated imaging; out of scope |
| 22 | Viz.ai | Neurovascular care coordination | 50+ FDA-cleared algorithms; 1,700+ hospitals; transfer-time studies | Regulated imaging/workflow; out of scope |
| 23 | Qure.ai | Radiology screening | Chest X-ray/TB, head CT; multiple FDA/CE clearances; global health | Imaging screening; out of scope |
| 24 | PathAI | Digital pathology | FDA-cleared AISight Dx for primary diagnosis; PathExplore | Regulated pathology; out of scope |
| 25 | Paige | Digital pathology | First FDA De Novo for AI pathology (prostate); PanCancer BDD | Regulated pathology; out of scope |
| 26 | Cleerly | Coronary CT AI | Plaque/stenosis/ischaemia quantification; FDA-cleared; PARAMOUNT RCT | Cardiovascular imaging; CURA MIND has risk content, not imaging |
| 27 | GE HealthCare Edison | Enterprise imaging/device AI | Data aggregation, AI orchestrator, developer programme, device integration | Enterprise orchestration; CURA MIND is application-level |
| 28 | Siemens AI-Rad Companion | Radiology post-processing | Chest CT/X-ray/MR modules; FDA-cleared modules; teamplay | Imaging; out of scope |
| 29 | Philips Healthcare AI | Imaging, monitoring, CDS | AI across imaging/cardiology/monitoring; AI Manager vendor-neutral | Enterprise devices; CURA MIND has device data UI, not monitors |
| 30 | NVIDIA MONAI / Clara | Medical imaging AI infrastructure | MONAI Core, Label, Auto3DSeg, FLARE; NVIDIA AI Enterprise | Infrastructure; not a clinical product; no overlap with current scope |

## 2. The closest competitors (and why they are still different)

### OpenEvidence — closest on trust

- **Why close:** evidence-grounded answers, citations, EvidenceGrade, HCP trust.
- **Why different:** no patient record, no execution of the app's clinical functions, no local multimodal linkage. CURA MIND should match its citation clarity and not try to beat its corpus.
- **What to learn:** source-quality grading and "why this source was cited" are excellent UX patterns.

### Regard — closest on chart-wide insight

- **Why close:** reads the whole record, surfaces diagnoses, explains conclusions, conversational agent.
- **Why different:** diagnosis/documentation/HCC orientation for US health systems; not a research workspace; not local-first.
- **What to learn:** traceability per conclusion and a clean clinical Q&A surface.

### Epic AI / Cosmos — closest on combining patient and research data

- **Why close:** patient-facing assistant plus a massive research database.
- **Why different:** Epic-only ecosystem; Cosmos access is restricted; not a local, EHR-agnostic workspace.
- **What to learn:** patient-facing simplicity (Emmie) and governance at scale.

### Tempus Lens — closest on multimodal oncology research

- **Why close:** multimodal data, cohort assembly, trial simulation, agentic analysis.
- **Why different:** oncology, enterprise, data-licensing model; CURA MIND is patient-scoped and local.
- **What to learn:** cohort workflow clarity and multimodal data organisation.

### Aetion — closest on reproducibility

- **Why close:** transparent, reproducible causal evidence.
- **Why different:** regulatory-grade population studies; CURA MIND is an exploratory workspace.
- **What to learn:** pre-specified methods and auditability.

## 3. Where CURA MIND is genuinely differentiated

| Differentiator | Evidence | Nearest competitor | Durability |
|---|---|---|---|
| Patient-scoped multimodal linkage | Records + labs + genetics + signals + timeline | Epic/Tempus (institutional scale) | Medium–high |
| Evidence envelope per result | `omniEvidence.js`, OMNI UI | OpenEvidence (literature only) | Medium |
| Deterministic tool execution | 21 registered tools, no code/SQL path | No public equivalent found | Medium |
| Local-first deployment | Local persistence, local pipeline | Privacy niches only | Medium |
| Artifact-gated benchmark | UCI page refuses pending metrics | Aetion (enterprise) | Medium |
| Honest limitations | Every result + report | Rare in consumer AI | Low copy barrier, high trust value |

## 4. Where CURA MIND is clearly behind

| Capability | Leader | Gap |
|---|---|---|
| Population data scale | Epic Cosmos / Truveta / TriNetX | Orders of magnitude |
| Regulated imaging | Aidoc / Viz / Qure / Cleerly / Siemens / GE | No product, no clearance |
| Pathology | PathAI / Paige | No product |
| Ambient documentation | Abridge / Ambience / Nabla / Suki / Dragon | Prototype only |
| Coding/CDI | Ambience / Oracle / Regard | Not built |
| EHR integration | Epic / Oracle | No certification |
| Clinical outcome evidence | Cleerly (PARAMOUNT), Viz, Aidoc | None |
| External validation | Aetion / Unlearn | Single dataset |

## 5. Comparison conclusion

CURA MIND is not a better version of any one of these 30 platforms. It is a **different product for a different unit of analysis**. The comparison is useful only if it makes the boundary explicit: population scale, regulated diagnostics and EHR workflow belong to the incumbents; individual-level evidence, reproducibility and local ownership are the open space. The moment CURA MIND claims parity on the left column, it loses the credibility that makes the right column valuable.
