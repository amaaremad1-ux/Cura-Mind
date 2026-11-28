# Clinical Suite Audit

The 13-suite navigation is preserved. The following audit distinguishes real calculations/workspace operations from explicitly simulated or unavailable workflows.

## Existing Implementations

1. **Patients & FAB Risk** - Profile and FAB risk views use application state; risk values remain research/heuristic outputs.
2. **Readmission Forecast** - Registry-gated LACE/HOSPITAL-style heuristic. Explicitly not calibrated or clinically validated.
3. **Timeline & Analytics** - Real normalized patient entities, chronological laboratory trends, conflicts, missing data and evidence-linked reports.
4. **Smart Pharmacy & Symptoms** - Local catalog and interaction screening; no definitive prescribing or treatment claim.
5. **Clinical Notes SOAP** - Editable draft workflow; generated or AI-assisted content remains clinician-reviewable draft data.
6. **Clinical Report PDF** - Structured report/export workflow; report contents must remain traceable to real supplied data.
7. **XAI Explainability** - Real artifact importance and model metadata where a valid artifact exists; no causation claim.
8. **Causal Inference Engine** - Graph/path/arithmetic teaching workflow. Demonstrates confounding concepts, not a fitted treatment-effect estimate.
9. **Adversarial & OOD Guard** - Input plausibility/drift-style checks are implemented; not a substitute for a trained OOD detector.
10. **Zero-Knowledge Genomics** - Cryptographic protocol simulation only. The UI explicitly discloses that proof parameters and timings are simulated.
11. **Patient Digital Twin** - Clearly labeled in-silico teaching/simulation. No guaranteed outcome.
12. **Ambient Voice to SOAP** - Scripted consultation playback only unless a real transcription service is added.
13. **Multi-Agent Swarm Control** - Deterministic audit display/rehearsal; not uncontrolled autonomous clinical execution.

## Clinical Boundary

No module is cleared for diagnosis or treatment. Live medical decisions require authorized clinical workflows, validated models, complete provenance and clinician review.

## Implemented Capability Translation

- **Longitudinal traceability:** the patient timeline and report envelope preserve entity-level source references, observed dates and normalization status.
- **Structured documentation:** SOAP editing now starts as an empty clinician draft, may populate from recorded chart fields, validates all sections and saves a `needs_human_review` envelope.
- **Clinical report integrity:** the report uses supplied active-profile and laboratory records rather than named synthetic patient/biomarker fallbacks; missing data is disclosed.
- **Human review:** draft content is never described as signed or clinically approved.
- **Reproducible export:** existing Markdown/JSON/print exporters serialize the report envelope and retain limitations and provenance.
- **Monitoring boundary:** synthetic vitals are explicitly labeled as demo data and are not substituted for real monitoring.

## Remaining Clinical Module Human-Review Export

- Ambient SOAP exports scripted transcript/SOAP output only as `needs_human_review`.
- XAI exports synthetic attribution output; feature attribution is not evidence of causation.
- Causal exports preserve uncertainty and do not claim fitted treatment effects.
- Digital twin exports are synthetic PK/PD scenarios and not prescribing guidance.
- Zero-knowledge genomics exports are simulated protocol requests, not verified cryptographic proofs.
- Multi-agent swarm exports are scripted debate traces, not autonomous clinical decisions.

## Batch 1 Clinical Deepening

- FAB risk reports missing inputs, component provenance and a demo-only disclaimer.
- Readmission export is available only through an authorized/research-gated interface and remains uncalibrated.
- Smart Pharmacy reconciliation requires allergy text/status and explicit clinician/pharmacist verification.
- OOD/audit output identifies fixed demo data, strict-threshold uncertainty and human re-verification requirements.
- Patient timeline and file intelligence expose conflicts, missing data and source limitations through existing local workflows.
