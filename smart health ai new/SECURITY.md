# Security

## Authentication and Authorization

- Server mode uses HttpOnly browser-session cookies.
- Unsafe browser requests send the double-submit CSRF token.
- Backend routes enforce role and ownership checks.
- Guest sessions are server-issued, isolated, expiring and restricted.
- Frontend route guards do not replace backend authorization.

## AI and External Data

- Provider secrets remain server-side.
- Browser session-only provider keys are never written to browser storage.
- External requests require per-request consent where applicable.
- Identifiers are screened/redacted before external literature and provider calls.

## Files and Execution

- ZIP OOXML processing is in-memory with size, entry-count and expansion limits.
- Unsafe archive paths are rejected.
- Uploaded file binaries are not persisted by the browser file workspace.
- OMNI never executes SQL, shell or arbitrary code.

## Remaining Verification

- Live PostgreSQL deployment and migration execution require a database runtime.
- External provider credentials are not available for live provider tests.
- OCR/DICOM/HL7/audio runtimes require separate verified services or packages.

## Auth Audit in This Checkpoint

- Server mode requires authenticated session or guest principal; frontend route checks are usability boundaries and backend endpoints retain independent role/ownership checks.
- HttpOnly session cookie, double-submit CSRF cookie/header check and same-origin credential sending remain enabled.
- Logout clears browser cookies; it is not represented as server revocation of stateless JWT bearer credentials.
- Login's post-authentication redirect accepts only same-app absolute-path strings and rejects protocol-relative destinations.

## Batch 2 Hardening

- Patient, record, laboratory and biomarker list endpoints are bounded by `limit` and `offset` query parameters.
- In-process anonymous guest and OMNI rate-limit state prunes expired entries.
- API requests receive an `X-Request-ID` and emit structured method/path/status/duration logs without bodies or secrets.
- The server API base resolver rejects remote HTTP origins while allowing local development HTTP endpoints.
- Database migrations are additive and preserve existing records; no destructive migration or production database operation was performed.
