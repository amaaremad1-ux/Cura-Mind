# Implementation Plan: CURA MIND Completion

## Overview

Six parent tasks complete the remaining CURA MIND gaps. Within each parent,
sub-tasks are ordered sequentially. Tasks 1–4 are independent (wave 0). Task 5
depends on all of 1–4 (wave 1). Task 6 depends on Task 5 (wave 2).

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1","1.2","1.3","1.4","1.5","2.1","2.2","2.3","3.1","3.2","3.3","3.4","3.5","3.6","4.1","4.2","4.3","4.4","4.5"] },
    { "id": 1, "tasks": ["5.1","5.2","5.3","5.4","5.5"] },
    { "id": 2, "tasks": ["6.1","6.2","6.3"] }
  ]
}
```

## Tasks

- [x] 1. Replace simulated Experiments page with real ModelEvaluationLab
  - [x] 1.1 Read `src/pages/Experiments.jsx` to understand what simulated-metric code exists and identify all imports to remove
  - [x] 1.2 Replace the page body: remove `simulateMetrics`, synthetic dataset config, and simulated form; import and render `ModelEvaluationLab` from `src/components/ModelEvaluationLab.jsx`
  - [x] 1.3 Keep the `export default function Experiments()` name and confirm the `/experiments` route in `src/App.jsx` is unchanged
  - [x] 1.4 Add `src/pages/Experiments.test.jsx` with smoke tests: page renders without crash, shows empty-state text when no evaluations exist, and accepts a valid prediction rows JSON input
  - [x] 1.5 Run `npm test` and confirm all tests pass with no regressions

- [x] 2. Add prominent disclaimer to ValidationStudy page
  - [x] 2.1 Read `src/pages/ValidationStudy.jsx` to understand the current component structure
  - [x] 2.2 Add a `<div className="notice-banner tone-border-warn">` before the first `<Panel>` explaining the PRNG-generated nature of all pairs and that no real device or reference laboratory is involved
  - [x] 2.3 Add a React Router `<Link to="/uci-readmission-evidence">` inside the banner pointing to the only real-data validation page

- [x] 3. Wire scientific charts to real AppDataContext data
  - [x] 3.1 PatientTimeline.jsx: read the existing chart section; if it uses synthetic/static data, replace with data derived from `appData.bloodTests` grouped by analyte and date; add empty-state `<div className="empty-state">` when `bloodTests` is empty
  - [x] 3.2 BiomarkerMap.jsx: read the existing chart section; if it uses synthetic data, replace with counts derived from `appData.biomarkers` grouped by `.status`; add empty-state when `biomarkers` is empty
  - [x] 3.3 ClinicalDataExplorer.jsx: read the existing chart section; if it uses synthetic data, replace with counts derived from `appData.medicalRecords` grouped by `.category`; add empty-state when `medicalRecords` is empty
  - [x] 3.4 ResearchIntelligenceWorkspace.jsx: read the evidence-classification chart section; if it uses synthetic data, replace with counts derived from `researchWorkspace.evidenceClaims` grouped by `.claimType`; add empty-state when no claims exist
  - [x] 3.5 ModelRegistry.jsx: read the evaluation-history chart section; if it uses synthetic data, replace with data from `researchWorkspace.modelEvaluations` sorted by `.createdAt`; add empty-state when no evaluations exist
  - [x] 3.6 For each of the five pages: confirm no chart component receives a zero-filled or placeholder array; verify empty state is a distinct UI element

- [x] 4. Navigation and route integrity audit
  - [x] 4.1 Read `src/App.jsx` and collect all registered `<Route path=...>` values into a checklist
  - [x] 4.2 Read `src/data/navigation.js` and collect all `to:` values into a checklist
  - [x] 4.3 Cross-reference: identify any `to:` value in navigation.js that has no matching route in App.jsx
  - [x] 4.4 For each mismatch found: add the missing `<Route>` import and registration in `src/App.jsx`, or correct the `to:` path in navigation.js — whichever is accurate
  - [x] 4.5 Verify that `/file-intelligence`, `/omni-ai`, `/global-platforms`, `/research-intelligence`, `/consent-records`, `/validation-reports`, and `/research-projects` are all reachable routes

- [x] 5. Full verification pass
  - [x] 5.1 Run `npm run lint`; confirm exit code 0; record the warning count in a comment
  - [x] 5.2 Run `npm test`; confirm ≥ 191 tests pass; if any test fails, fix the regression before proceeding
  - [x] 5.3 Run `npm run build`; confirm exit code 0; record any new chunk-size warnings
  - [x] 5.4 Run `python -m pytest backend`; confirm ≥ 63 tests pass
  - [x] 5.5 Write the final counts and exit codes into a brief summary comment in this tasks file

- [x] 6. Commit working tree
  - [x] 6.1 Stage all modified and untracked source files; explicitly exclude `.db` files, `*.pyc`, `dist/`, `.env`, `node_modules`, and scratch helper scripts (`.*_mig_*.py`, `.write_migration_*.py`)
  - [x] 6.2 Create the commit on branch `feat/t0-foundation` with message: `feat: complete CURA MIND — evaluation lab, honest charts, navigation audit, verification pass`
  - [x] 6.3 Run `git log --oneline -3` to confirm the commit is recorded and report the hash

## Notes

- Do not delete any existing test file or break any currently-passing test.
- Do not change `src/lib/omni/omniTools.js::executeTool` — the authorization boundary is already correct.
- Do not add new npm dependencies.
- For Task 3: if a page already pulls chart data from a real AppDataContext store and already has a proper empty state, record that finding and skip that sub-task (no regression).
- For Task 4: if no mismatches are found, record that finding and no changes are needed.
- For Task 6: the commit must not include binary blobs, database files, or compiled artifacts.


<!-- VERIFICATION SUMMARY (Task 5 results)
Date: 2026-11-23 18:24
npm run lint: exit 0 (warnings only, no errors)
npm test: 195 passed / 0 failed (35 test files)
npm run build: exit 0 (chunk-size warnings for main bundle and pdf worker, pre-existing)
python -m pytest backend: 63 passed / 0 failed

Lint errors fixed: src/lib/omni/omi_file_integration.js (invalid # char), src/lib/transitionPacket.js (unterminated comment)
Test regression fixed: src/pages/Experiments.jsx (missing import statement after rewrite)
New route added: /research-intelligence → ResearchIntelligenceWorkspace
-->
