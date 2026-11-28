# Known Limitations

This file states what the system does not do. It is intentionally conservative:
an absent capability is listed rather than represented by a placeholder.

## Clinical and scientific

- No CURA MIND model has external, temporal, prospective, or fairness
  validation. The UCI readmission benchmark reports held-out AUROC 0.6627
  (95% CI 0.6476–0.6767) and AUPRC 0.2249 (95% CI 0.2083–0.2432) with no
  external validation.
- The LACE/HOSPITAL readmission heuristic and the multi-disease risk heuristic
  are `demo_only` and `clinical_use: prohibited`. Their displayed probabilities
  are band midpoints, not calibrated patient-level risks.
- Clinical use of any registry artifact is denied unless the entry is explicitly
  `cleared` with validation evidence. No current artifact meets that bar.
- Model evaluation computes metrics on caller-supplied predictions. It does not
  load or execute model artifacts, verify splits, or certify fairness.

## Imaging, pathology, and multimodal data

- No radiology, pathology, or cardiac imaging model is implemented.
- Binary DICOM parsing, pixel access, image OCR, and image processing are not
  implemented. Only whitelisted DICOM JSON metadata is reviewed and imported.
- DICOM metadata text can still contain identifying strings; human review is
  required before import.
- No speech/transcription provider is integrated. Documentation modules operate
  on user-supplied text.

## Research infrastructure

- There is no population data warehouse, no real-world evidence network, and no
  federated learning runtime. Cohort feasibility runs over local or explicitly
  supplied rows.
- Literature retrieval uses the public Europe PMC endpoint plus a curated source
  catalogue. Ranking and critical appraisal are limited compared with commercial
  evidence products.
- The research knowledge graph is a deterministic local visualization. It does
  not infer scientific relationships; relations require source-backed data or
  explicit researcher assertions.
- Contradiction detection and automatic evidence grading are not performed by
  server execution tools; claims remain `pending` review.

## Data and persistence

- Document extraction and review happen in the browser. Server orchestration
  consumes human-approved records only.
- Diagnosis and medication entries can be self-reported.
- One-time local-to-server migration is owner-scoped. A local snapshot with an
  unknown owner and no known account is treated as migratable; in authenticated
  server mode the account id is used to block another account's snapshot.
- SQLite is the local default. PostgreSQL deployments must run Alembic; the
  PostgreSQL path is covered by CI configuration but was not run locally in this
  environment.

## Security and operations

- The production startup gate checks static configuration (debug, hosts, secure
  cookies, placeholder database password). It is not a substitute for secret
  rotation, network policy, TLS termination review, or a penetration test.
- Browser route policy is a usability boundary. Server endpoints enforce roles
  independently; the client policy is not the security boundary.
- GitHub Actions quality gates are implemented but have not been executed on a
  hosted runner from this environment.
- No push, deployment, production database change, or real patient data
  migration was performed.

## Platform matrix

- The 30-platform matrix records public capability benchmarks and CURA MIND
  mappings. It does not assert vendor affiliation, API access, credentials, or
  proprietary integration.
- 13 of 30 benchmark capabilities are marked `Not implemented`; 11 are
  simulation/demo only; 6 are local research implementations. No row is marked
  as a native product-equivalent implementation.

## Reports and export

- Research reports export as JSON. PDF export of the unified envelope and a
  multi-reviewer approval workflow are not implemented.
- Implementation tracker rows marked `TESTED` reflect local suite results, not an
  independent audit or hosted CI run.
