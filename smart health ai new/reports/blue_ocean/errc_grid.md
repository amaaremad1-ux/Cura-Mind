# Blue Ocean — Eliminate, Reduce, Raise, Create (ERRC) Grid

**Date:** 19 November 2026
**Basis:** 30-platform audit and the CURA MIND capability inventory.

The ERRC grid answers one question: **which factors should CURA MIND stop competing on, lower, strengthen, or invent?** Each action is tied to a concrete product decision, not a slogan.

## 1. The grid

| | **Eliminate** (factors the industry takes for granted that CURA MIND will drop) | **Raise** (factors CURA MIND will push well above industry standard) |
|---|---|---|
| **What** | • Population-scale data ownership as a prerequisite<br>• Diagnostic-device claims the product cannot support<br>• Coding / CDI / revenue-cycle features<br>• Imaging and pathology interpretation<br>• Mandatory cloud upload<br>• Enterprise per-seat sales complexity<br>• Uncited "AI-powered" scores | • Provenance on every conclusion<br>• Reproducibility (hash, seed, model card, version)<br>• Patient-specific explainability<br>• Cross-domain multimodal linkage<br>• Auditability of AI actions<br>• Honest limitation reporting<br>• Patient ownership and data portability |
| **Reduce** | **Create** |
| **What** | • Time to first useful answer<br>• Number of tools needed for one question<br>• Dependence on a general LLM for calculations<br>• Integration surface (no EHR certification)<br>• Setup cost versus enterprise platforms<br>• Documentation burden (consume notes; do not rebuild a scribe) | • OMNI AI: one deterministic orchestrator over existing functions<br>• Evidence envelope: facts + sources + uncertainty + limitations<br>• Artifact-backed benchmark page that refuses to show pending numbers<br>• Dataset/model passport for every run<br>• Confirmation-gated consequential actions<br>• Local research notebook that links claim → source → calculation<br>• "What this result cannot tell you" as a first-class output |

## 2. Eliminate — and why

### E1. Population-scale data ownership as a prerequisite

- **Decision:** do not build or license a population EHR network.
- **Why:** Truveta (140M+), Epic Cosmos (~320M), TriNetX, Flatiron and ConcertAI have years of data partnerships and capital. A small team cannot win this race, and the buyer for a local workspace does not need it.
- **Consequence:** the product must be explicit that its unit of analysis is one patient or one imported cohort, not a national database.
- **Evidence:** competitor profiles 1–6 and 10.

### E2. Diagnostic-device claims

- **Decision:** no "diagnoses", no "clinically validated" language, no implied FDA/CE status.
- **Why:** Aidoc, Viz.ai, Qure.ai, PathAI, Paige, Cleerly, Siemens and GE have cleared indications and clinical evidence. A claim without clearance is a regulatory and trust liability.
- **Consequence:** persistent research-use notice; limitations in every OMNI result; the UCI experiment is labelled a benchmark, not a device.
- **Evidence:** competitor profiles 21–29; `MedicalDisclaimer` and the pending/complete artifact gate.

### E3. Coding, CDI and revenue-cycle optimisation

- **Decision:** do not build ICD-10 coding, HCC capture or CDI workflows.
- **Why:** Ambience, Oracle, Regard, Nabla and Suki already own this, and it changes the buyer, the sales cycle and the regulatory posture. It is orthogonal to the research mission.
- **Consequence:** structured notes remain an input, not a billing product.
- **Evidence:** profiles 13, 16, 17, 18, 20.

### E4. Imaging and pathology interpretation

- **Decision:** no imaging/pathology diagnostic models; no claims of radiology AI.
- **Why:** regulated, data-hungry, capital-intensive, and already served by specialists. A viewer or evidence link is acceptable later; a diagnostic claim is not.
- **Consequence:** the roadmap excludes "AI X-ray" and "AI slide" features.
- **Evidence:** profiles 21–25, 27–29.

### E5. Mandatory cloud upload

- **Decision:** local-first remains the default; cloud sync is optional and explicit.
- **Why:** privacy-restricted research groups and engaged patients are a core segment; upload requirements exclude them.
- **Consequence:** export/import and local persistence are product-critical, not afterthoughts.
- **Evidence:** `AppDataContext` local persistence; research pipeline runs locally.

### E6. Enterprise per-seat sales complexity

- **Decision:** design for a small team or individual first; do not require procurement, implementation consultants or EHR certification to get value.
- **Why:** the enterprise sales motion favours incumbents; a self-serve path is the only realistic distribution for a small team.
- **Consequence:** packaging and onboarding must be simple; pricing hypotheses are tested in `pricing_hypotheses.md`.

### E7. Uncited "AI-powered" scores

- **Decision:** every score must show its inputs, method, version and limitations, or it does not ship.
- **Why:** OpenEvidence's EvidenceGrade and Regard's traceability show that citations are now a competitive feature; uncited scores are a liability.
- **Consequence:** OMNI results use a uniform evidence envelope; the UCI page refuses to render without an artifact.

## 3. Reduce — and how

| Factor | Current industry cost | CURA MIND target | Mechanism | Status |
|---|---|---|---|---|
| Time to first answer | Hours across portal, PubMed, spreadsheet | Minutes | OMNI natural-language router over existing tools | Implemented |
| Tools per question | 4–8 tabs | One console + evidence links | Tool registry + module links | Implemented |
| LLM dependence for calculations | High in generic chatbots | Zero for clinical calculations | Deterministic adapters over existing engines | Implemented |
| Integration surface | EHR certification projects | Import files, no EHR gate | Local records import + context | Partially implemented |
| Setup cost | Enterprise contracts | Local install / preview | Vite app + local Python pipeline | Implemented for dev |
| Documentation burden | Full scribe replacement | Consume structured notes; no scribe parity claim | SOAP/Ambient UI retained, not marketed as a scribe | Prototype |

## 4. Raise — and the proof

| Factor | Industry baseline | CURA MIND target | Proof asset |
|---|---|---|---|
| Provenance | A citation or a data source label | Full evidence envelope per conclusion | `omniEvidence.js`, OMNI evidence panel |
| Reproducibility | A methods paragraph | Hash + seed + split + model card + artifact | `run_experiment.py`, `model_card.json`, UCI page |
| Explainability | Feature importance chart | Plain-language explanation + limitations + link to source | OMNI `explain` array; UCI permutation importance |
| Multimodal linkage | Separate modules | One patient timeline across labs, genetics, records, signals | `grounding.js`, Patient Timeline, Cross-Domain |
| Auditability | Server logs | User-visible audit event per OMNI action | `audit.js`, Audit Trail page |
| Honest limitations | Fine print | Prominent, specific limitations | UCI limitations, OMNI `limitations` |
| Patient ownership | Portal export (if available) | Local data, exportable evidence | Local persistence + report generation |

## 5. Create — genuinely new for this product

1. **OMNI deterministic orchestrator.** A static registry of 21 tools over existing functions, with intent routing, input validation, authorization context, evidence assembly and confirmation gating. This is not a generic chatbot; it executes the application.
2. **Evidence envelope.** A shared result shape: `facts`, `evidence`, `citations`, `limitations`, `explain`, `data`, `status`. Every tool returns it, so the UI can render trust consistently.
3. **Artifact-gated benchmark page.** A page that shows real held-out metrics only when the pipeline artifact says `complete`, and otherwise shows nothing. This is a trust mechanism, not a design flourish.
4. **Dataset/model passport.** The UCI artifact records SHA-256, row/column counts, split seed, environment versions, model hyperparameters and limitations in one machine-readable file.
5. **Confirmation-gated write action.** `dataset.freeze` is the only consequential tool; it requires explicit user confirmation and writes an audit event. No arbitrary SQL, shell or code execution exists.
6. **"What this cannot tell you" as an output.** Every OMNI answer includes limitations and uncertainty, not just a conclusion.

## 6. ERRC action plan

| Horizon | Actions | Success signal |
|---|---|---|
| **Now (this upgrade)** | Ship OMNI console, evidence envelope, privacy guard, UCI benchmark, artifact page, navigation entries, build verification | Build succeeds; 21 tools route; artifact metrics render; no existing route changes |
| **Next (0–3 months)** | Data import quality (FHIR/PDF), exportable evidence bundle, 5 flagship workflows, user testing with 15 researchers, packaged local install | Time-to-answer < 15 min on a real record; 60% of testers complete a workflow unaided |
| **Later (3–12 months)** | Optional encrypted collaboration, model/dataset registry view, external validation of the UCI model on a second site, fairness audit | Second-site AUROC reported with CIs; registry shows lineage end-to-end |
| **Never** | Imaging diagnosis, coding/CDI, population data network, diagnostic-device claims, arbitrary code execution | Guardrails remain in the tool registry and UI copy |

## 7. ERRC conclusion

The grid is deliberately asymmetric. CURA MIND eliminates the factors that define enterprise red oceans, reduces the friction that keeps individual researchers out, raises the trust factors that incumbents under-serve at the individual level, and creates an orchestrator plus a provenance layer that no audited competitor exposes in the same form. The strategy is defensible only if the eliminated factors stay eliminated — scope discipline is the moat.
