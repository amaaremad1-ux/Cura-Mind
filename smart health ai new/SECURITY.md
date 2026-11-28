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
