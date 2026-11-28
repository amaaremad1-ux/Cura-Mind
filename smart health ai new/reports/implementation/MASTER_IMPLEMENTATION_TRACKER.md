# Master Implementation Tracker

Status values: NOT STARTED, IN PROGRESS, IMPLEMENTED, TESTED, VERIFIED, BLOCKED.
`TESTED` means the documented local suites pass. `VERIFIED` is reserved for an
independent hosted run, which has not happened for this working tree.

## Eight unified systems

| # | System | Status | Frontend entry | Backend service | Persistence | Key limitation |
|---:|---|---|---|---|---|---|
| 1 | Unified Medical Intelligence | TESTED | `src/pages/PatientTimeline.jsx`, `src/pages/MedicalRecords.jsx`, `src/lib/unifiedMedicalData.js`, `src/lib/unifiedPatientIntelligence.js` | `AppState.profileRecords`, `AppState.bloodTests` | User-scoped `AppState` and `researchWorkspace` | Document extraction and approval remain browser-local. |
| 2 | Evidence & Claim Verification | TESTED | `src/pages/ResearchIntelligenceWorkspace.jsx`, `src/lib/evidenceLedger.js`, `src/lib/unifiedReportEnvelope.js` | `AppState.researchWorkspace.evidenceSources/evidenceClaims` | User-scoped `AppState` | Server tools do not perform contradiction detection or evidence grading. |
| 3 | Advanced Medical Research Intelligence | IMPLEMENTED, PARTIALLY TESTED | `src/pages/ResearchIntelligenceWorkspace.jsx`, `src/lib/researchKnowledgeGraph.js`, `src/lib/cohortFeasibility.js`, `src/lib/omni/omniEvidence.js` | `AppState.researchWorkspace`, Europe PMC HTTP adapter | `AppState` graph, sources, reports, executions | App-driven retrieval under provider errors/load is not fully validated; no population warehouse. |
| 4 | Multimodal Medical Intelligence | LOCAL ONLY | `src/pages/MedicalRecords.jsx`, `src/lib/medicalDocumentParser.js`, `src/lib/dicomMetadata.js` | User-scoped `AppState` | Reviewed document and DICOM JSON metadata | No binary DICOM parsing, pixel access, image OCR, pathology, or imaging inference. |
| 5 | Longitudinal Patient Intelligence | TESTED | `src/pages/PatientTimeline.jsx`, `src/lib/unifiedPatientIntelligence.js` | `AppState.profileRecords`, `AppState.bloodTests` | `AppState` plus linked Report Envelope | Summarizes imported records; does not compute validated risk evolution. |
| 6 | AI Model Governance & Reliability | TESTED | `src/pages/ModelRegistry.jsx`, `src/lib/modelGovernance.js`, `src/components/ModelEvaluationLab.jsx` | `RegistryEntry`, `registry_service.authorize_use` | `registry_entries`, `modelEvaluations`, `AuditLog` | Computes metrics on supplied predictions; does not execute model artifacts or certify fairness. |
| 7 | Clinical Workflow Intelligence | TESTED | `src/components/ClinicalWorkflowWorkspace.jsx`, `src/lib/workflowClient.js` | `WorkflowInstance`, `WorkflowTask`, `workflow_service` | Workflow tables and `AuditLog` | Clinical approval remains a human action by design. |
| 8 | CURA MIND AI Orchestration (OMNI) | TESTED | `src/pages/OmniAI.jsx`, `src/components/ServerOrchestrationWorkspace.jsx`, `src/lib/omni/omniOrchestrator.js` | `orchestration_service`, server execution catalog, registry | `omni_executions`, `AuditLog`, `AppState`, workflows | Server execution is synchronous when started; cancellation is checked between tools. |

## Security and foundation tasks

| ID | Task | Status | Evidence |
|---|---|---|---|
| F-01 | Foundation audit | TESTED | Backend and frontend suites pass locally. |
| F-02 | Live server registry UI and client | TESTED | `src/lib/registryClient.js`, `src/pages/ModelRegistry.jsx` tests. |
| F-03 | UnifiedDashboard registry gate | TESTED | Fail-closed authorization hook and rendered workflow tests. |
| F-04 | CI quality gates | IMPLEMENTED | PostgreSQL service, migrations, secret scan, dependency audit, permissions, concurrency. Hosted run not verified. |
| F-05 | HTTP/auth/registry integration | TESTED | `src/lib/foundationIntegration.test.js`. |
| U-01 | Unified Medical Data Core | TESTED | Canonical normalization and quality scorecard. |
| E-01 | Evidence Ledger | TESTED | Claim-level provenance with pending verification. |
| R-01 | Unified Report Envelope | TESTED | Schema validator and OMNI report persistence. |
| P-01 | 30-platform matrix | TESTED | Generated report and in-app workspace. |
| RKG-01 | Research knowledge graph | TESTED | Source-backed relations; no inferred scientific edges. |
| CF-01 | Cohort feasibility | TESTED | Local criteria engine over supplied rows. |
| RX-01 | Evidence-connected literature search | TESTED | Europe PMC adapter with curated fallback. |
| RW-01 | Evidence/report consumption | TESTED | Shared envelope, JSON export, cross-links. |
| RW-02 | Research workspace persistence | TESTED | User-scoped snapshot round-trip. |
| UIS-01 | Unified patient/longitudinal intelligence | TESTED | Profile-scoped timeline and conflict detection. |
| UIS-02 | Multimodal document/lab integration | TESTED | Local PDF text extraction, review/import, provenance. |
| MG-01 | Model governance/evaluation/OMNI gate | TESTED | Registry lifecycle, evaluation lab, execution gate. |
| WF-01 | Clinical workflows + OMNI trace | TESTED | Role-scoped tasks and audit events. |
| WF-02 | Server orchestration + eight-system registry | TESTED | Fixed plans, persistence, cancellation, traces. |
| AUD-01 | Legacy API authorization + honest imaging metadata | TESTED | Ownership tests and DICOM JSON whitelist. |
| SEC-01 | Startup hardening + query-credential removal | TESTED | Body-only auth; production startup gate; 7 new tests. |

## Verification snapshot

See `TEST_VERIFICATION.md` for exact commands. At the time of writing:

- Backend: **63 passed**
- Frontend: **128 passed / 29 files**
- Playwright smoke: **3 passed**
- `npm run lint`: exit **0** (warnings only)
- `npm run build`: exit **0**
- `npm audit` and `npm audit --omit=dev`: **0 vulnerabilities**
