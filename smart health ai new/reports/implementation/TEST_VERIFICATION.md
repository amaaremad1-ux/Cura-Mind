# Test Verification

Executed locally on Windows (PowerShell) in `E:\CURA MIND\smart health ai new`
on branch `feat/t0-foundation`. These are commands that were actually run in the
current session, with their actual results.

## Backend

```powershell
$env:PYTHONPATH='backend'
$env:PYTHONIOENCODING='utf-8'
.\.venv\Scripts\python.exe -m pytest -q
```

Result:

```
63 passed, 5 warnings in 27.56s
```

Warnings are third-party deprecations (Starlette `TestClient`, a FastAPI 422
constant, and an Alembic config-path separator notice). They are not test
failures.

Coverage includes:

- Browser session cookie, CSRF, logout rejection without CSRF, and bearer-token
  compatibility (`test_auth_session.py`).
- Query-parameter credentials rejected while body authentication succeeds
  (`test_auth.py`).
- Startup secret requirements, placeholder rejection, development-only SQL echo,
  and the new production configuration gate (`test_security_settings.py`).
- App-state revisions, ETag compare-and-swap, and 409 conflicts
  (`test_app_state.py`).
- Registry seed parity and research-allowed / clinical-denied authorization
  (`test_registry.py`).
- Profile and legacy API ownership, cross-user isolation, and role checks
  (`test_profiles.py`, `test_legacy_api_authorization.py`).
- Workflow lifecycle and server orchestration (`test_workflows.py`,
  `test_orchestration.py`).
- Alembic upgrade → schema parity → downgrade → upgrade against a disposable
  SQLite database (`test_migrations.py`).

The migration test runs in the backend suite. A live PostgreSQL migration run was
not possible locally (no local PostgreSQL service, Docker, or `psql`). CI defines
a PostgreSQL 16 service and runs `alembic upgrade head`, `alembic check`, and a
downgrade/upgrade cycle, but that workflow has not been executed on a hosted
runner from this environment and is not claimed as verified.

## Frontend

```powershell
npm test -- --reporter=dot
```

Result:

```
Test Files  29 passed (29)
     Tests  128 passed (128)
```

New in this session:

- `src/context/AuthContext.test.jsx` (9 tests): role grants, local-mode
  disablement, session restore, 401 handling, login success/failure, and
  sign-out resilience.
- `src/context/appDataSync.test.jsx` (4 tests): server hydration, owned-local
  migration, foreign-owner refusal, and 409 conflict presentation.

## Lint

```powershell
npm run lint
```

Result: exit code `0`. Remaining findings are warnings in pre-existing specialty
modules (unused setters/variables) and do not fail the gate.

## Production build

```powershell
npm run build
```

Result: exit code `0`. Vite emitted the pre-existing large-chunk warning for the
main bundle (approximately 2.9 MB minified / 878 KB gzip); the build succeeded.

## End-to-end smoke

```powershell
npx playwright test
```

Result:

```
3 passed (16.5s)
```

The smoke suite verifies the application shell loads without uncaught errors,
the Model Registry renders the registered UCI benchmark, and the data-mode badge
does not leak provider credentials.

## Dependency audit

```powershell
npm audit
npm audit --omit=dev
```

Result: `found 0 vulnerabilities` for both.

## Whitespace

`git diff --check` was re-run after the edits; the two previously reported
trailing-whitespace findings (`alembic/versions/001_initial_schema.py:4` and
`backend/app/api/v1.py`) were removed.

## Not verified

- GitHub Actions: implemented but not executed from this environment.
- Live PostgreSQL migrations: no local PostgreSQL available.
- Europe PMC live retrieval inside the browser: the adapter and fallback are
  tested; provider behavior under load is not guaranteed.
- Clinical validity, external validation, fairness, or regulatory clearance of
  any model: not performed and not claimed.
