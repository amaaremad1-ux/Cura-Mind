# Implementation Progress

This record separates work found in the repository from work completed in the
current session. It is written against the actual working tree on branch
`feat/t0-foundation`, not against a plan or an earlier report.

## State found at handover

The working tree already contained a large, uncommitted implementation:

- Browser authentication with an HttpOnly `cura_session` JWT cookie and
  double-submit CSRF (`cura_csrf` + `X-CSRF-Token`), with bearer-token API auth
  retained for programmatic clients.
- User-scoped server app-state (`/api/v1/app-state`) with ETag/revision
  compare-and-swap, HTTP 409 conflicts, one-time local migration, and conflict
  recovery.
- A persisted model registry with research-versus-clinical authorization,
  multiple seed artifacts, and point-of-use enforcement inside `executeTool`.
- Evidence Ledger, Unified Report Envelope, Unified Medical Data Core,
  longitudinal patient intelligence, model governance/evaluation, clinical
  workflow tasks, and server-side OMNI orchestration with persisted traces.
- A 30-platform capability matrix and Research Intelligence workspace.
- Backend tests, frontend tests, Playwright smoke tests, and a CI workflow with
  PostgreSQL, secret scanning, dependency audit, least-privilege permissions and
  concurrency.

The committed `HEAD` still contained legacy authentication endpoints that read
the password from query parameters. The working tree had already converted both
login and registration to JSON request bodies and added a rejection test.

## Completed in this session

### 1. Finished the interrupted security task

- Confirmed `POST /api/v1/auth/login` and `POST /api/v1/auth/register[/json]`
  accept credentials only in the JSON body.
- Confirmed `backend/tests/test_auth.py::test_query_parameter_credentials_are_not_accepted`
  rejects query-string credentials with HTTP 422 while body authentication
  succeeds.
- Confirmed browser logout requires CSRF and that a missing header returns 403
  without ending the session.
- Audited backend logging for credential exposure; no password, token, secret or
  credential logging was found.
- Added a fail-closed production startup gate in
  `backend/app/core/config.py::assert_production_configuration`, invoked from
  the FastAPI lifespan in `backend/app/main.py`. A production deployment now
  refuses to start when:
  - `DEBUG` is true,
  - `ALLOWED_HOSTS` still contains `"*"`,
  - `COOKIE_SECURE` is false,
  - a PostgreSQL `DATABASE_URL` contains a placeholder/default password.
- Added seven regression tests in `backend/tests/test_security_settings.py`.
- Documented the production requirements in `.env.example`.
- Removed the two trailing-whitespace findings reported by `git diff --check`.
- Ignored local SQLite/migration scratch databases in `.gitignore`.

### 2. Closed the remaining foundation test gaps

- Added `src/context/AuthContext.test.jsx` covering role grants, local-mode
  disablement, session restoration, anonymous 401 handling, login success and
  failure, and sign-out with a failed server call.
- Added `src/context/appDataSync.test.jsx` covering server hydration without a
  seed upload, one-time owned-local migration with a first-write ETag, refusal
  to migrate another account's local snapshot, and stale-write 409 handling that
  surfaces a conflict instead of overwriting.

### 3. Replaced empty implementation reports

Five report files were present but zero bytes. They now contain generated or
verified content:

- `PLATFORM_30_CAPABILITY_MATRIX.md` is generated from
  `src/lib/platformCapabilityMatrix.js` so it cannot drift from the in-app data.
- `MASTER_IMPLEMENTATION_TRACKER.md` records the eight systems and foundation
  tasks with honest status.
- `TEST_VERIFICATION.md` records the exact commands and results.
- `KNOWN_LIMITATIONS.md` records the real boundaries.
- This file records the handover and changes.

`PROJECT_TRACKER.md` gained a `SEC-01` row for the security work.

## Verification results

| Gate | Command | Result |
|---|---|---|
| Backend | `$env:PYTHONPATH='backend'; .\.venv\Scripts\python.exe -m pytest -q` | 63 passed |
| Frontend | `npm test` | 128 passed / 29 files |
| Lint | `npm run lint` | exit 0, warnings only |
| Build | `npm run build` | exit 0, large-chunk warning |
| E2E | `npx playwright test` | 3 passed |
| Audit | `npm audit` / `npm audit --omit=dev` | 0 vulnerabilities |

## What was not done

- No push, merge, deployment, production database change, or real patient data
  migration.
- GitHub Actions was not executed from this environment; CI is implemented but
  unverified on a hosted runner.
- No clinical validation was performed or claimed for any model.
- Imaging, pathology, binary DICOM, OCR, and genomic interpretation remain
  unimplemented and are labeled as such.
