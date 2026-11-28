# Competitive Advantage

**Date:** 19 November 2026

## 1. The advantage in one paragraph

CURA MIND is not competing on data scale, regulated imaging or EHR distribution. Its advantage is **the evidence chain around individual-level clinical reasoning**: it links a patient's records, labs, genetics and signals locally; executes deterministic functions rather than generating prose; attaches sources, versions and limitations to every result; and proves its claims with a reproducible artifact. That combination is difficult for population platforms (wrong unit), scribes (wrong job) and general chatbots (wrong trust model) to copy without changing their product.

## 2. Five advantages, with evidence and durability

### A1. Patient-scoped multimodal linkage

- **What:** one workspace links records, labs, biomarkers, genetics, device signals and timeline events for one person or a small cohort.
- **Evidence:** `AppDataContext`, `grounding.js`, `crossDomain.js`, Patient Timeline, OMNI tools that read the same state.
- **Why competitors struggle:** Truveta/Tempus link at population scale; consumer apps rarely connect genetics + labs + signals + notes; EHR portals show data but do not reason across it.
- **Durability:** medium–high. The data model and accumulated records create switching costs.

### A2. Deterministic execution instead of generated answers

- **What:** OMNI routes a request to a static registry of 21 tools that call existing engines. No SQL, shell or arbitrary code path.
- **Evidence:** `omniTools.js`, `omniOrchestrator.js`, the tool adapter pattern over `liverFibrosis`, `readmissionRisk`, `unifiedRiskEngine`, `benchmark`, `appDataSelectors`.
- **Why competitors struggle:** vendor "agents" are usually bounded to one workflow; general chatbots cannot execute the app's functions; building a broad registry requires a broad existing app, which CURA MIND already has.
- **Durability:** medium. The registry is copyable in principle, but the integration surface and evidence contract are not trivial.

### A3. Evidence provenance as a product object

- **What:** every result has facts, evidence, citations, limitations, explanation and a module link. External literature carries dates and source quality.
- **Evidence:** `omniEvidence.js`, OMNI evidence panel, curated authoritative sources + Europe PMC, `provenance.js`.
- **Why competitors struggle:** OpenEvidence does citations for literature, not for the patient's own record; Epic shows data, not a reasoning chain; scribes link note text, not clinical conclusions.
- **Durability:** medium. Provenance UX can be copied; the accumulated corpus and schema are stickier.

### A4. Reproducible research plumbing

- **What:** fixed seed, patient-disjoint split, dataset hash, calibration on validation, one test evaluation, model card, bootstrap CIs, permutation importance.
- **Evidence:** `research/uci_readmission/*`, `model_card.json`, `/uci-readmission-evidence`, SHA-256 `0689e7ec…df97`, AUROC 0.663.
- **Why competitors struggle:** enterprise RWE platforms do this at high cost and population scale; consumer apps rarely publish a held-out benchmark at all.
- **Durability:** medium. The method is public; the habit of publishing honest results is a cultural advantage.

### A5. Local-first privacy and ownership

- **What:** the working app and pipeline run locally; no mandatory upload; identifier redaction in OMNI.
- **Evidence:** local persistence, no server dependency for the UI, `omniPrivacy.js`, offline research run.
- **Why competitors struggle:** cloud/data-network business models depend on centralisation; a local mode cannibalises their economics.
- **Durability:** medium. Local-first is copyable, but incumbents have a conflict of interest.

## 3. What is *not* an advantage

| Claim | Why it is not an advantage |
|---|---|
| "AI-powered" | Every competitor says it; meaningless. |
| "21 tools / 11 agents" | A number, not value. The value is execution and evidence, not the count. |
| "Uses an LLM" | Commodity; the app's value is that calculations are deterministic. |
| "0.663 AUROC" | Modest; do not present it as superior accuracy. |
| "More pages than competitor X" | Breadth without depth is a demo, not a moat. |
| "HIPAA/GDPR compliant" | Not certified as a deployed product; do not claim it. |
| "FDA-ready" | No clearance; claiming readiness is misleading. |

## 4. Advantage durability matrix

| Advantage | Copy difficulty | Time to copy (estimate) | Defensibility |
|---|---|---|---|
| Multimodal patient linkage | High | 12–24 months for a new entrant | Medium–high |
| Deterministic tool registry | Medium | 6–12 months | Medium |
| Evidence envelope | Medium | 3–9 months | Medium |
| Reproducible benchmark | Low–medium | 1–3 months | Medium (trust compounds) |
| Local-first deployment | Medium | 6–12 months for a cloud incumbent | Medium |
| Domain workflows (liver, readmission, infection) | Medium | 6–12 months | Medium |
| Academic relationships | High | Years | High but slow |

These are qualitative estimates, not measured data.

## 5. How to defend the advantage

1. **Stay narrow.** Five to seven flagship workflows with end-to-end evidence beat forty shallow pages.
2. **Publish the benchmark and the limitations.** Trust is the product; every honest limitation increases credibility.
3. **Make export effortless.** A user who can leave with their evidence is more likely to stay; lock-in through obstruction destroys the positioning.
4. **Own the evidence corpus.** Curate, date and review sources; make provenance visibly current.
5. **Build academic relationships.** They are slow, durable and align with the product's credibility.
6. **Never overclaim.** One diagnostic claim or invented metric would erase the trust advantage.

## 6. What would erase the advantage

| Event | Why it is existential |
|---|---|
| A false or invented metric is discovered | Destroys the entire provenance positioning |
| A privacy incident involving identifiers | Destroys the local-first promise |
| A diagnostic claim triggers regulatory action | Forces a product retreat and legal cost |
| An incumbent ships a credible local evidence workspace | Removes the main differentiator |
| The product becomes a services consultancy | Loses scalability and product focus |
| Import remains too hard | Users never reach the evidence layer |

## 7. 30-second version

> "The big platforms have more data and the scribes write faster notes. We do the thing neither does: we take one patient's whole record, run the actual clinical functions, and show the evidence, the version and the limits behind every number — locally. Our benchmark is real, including the parts that are unflattering. That is why a research team can defend our output and cannot defend a chatbot's."
