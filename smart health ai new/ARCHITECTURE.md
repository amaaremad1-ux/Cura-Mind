# CURA MIND Architecture

## Runtime

- React 19 and React Router frontend, built with Vite.
- FastAPI 0.162 and Pydantic 2.14 backend.
- SQLModel/SQLAlchemy persistence with SQLite local development and PostgreSQL migration support.
- Alembic migration chain for application schema evolution.
- Existing browser-local and server-persisted data adapters.

## Security Boundary

- Browser authentication uses an HttpOnly session cookie plus a readable double-submit CSRF cookie.
- Unsafe API requests must echo the CSRF value in `X-CSRF-Token`.
- Bearer authentication remains available for scripts and API clients.
- Backend role and patient-profile ownership checks are independent from frontend route visibility.
- Production settings reject wildcard hosts, insecure cookies, debug mode and placeholder database passwords.

## Data and AI Boundaries

- Local OMNI tools operate on scoped application/file context and registered deterministic functions.
- UCI evidence is valid only for explicit UCI requests.
- External AI providers require server credentials or explicit user consent and remain bounded by timeout/retry policies.
- Uploaded file binaries are not persisted by the browser file workspace; extracted text, tables and metadata are stored.

## Observability and Reliability

- API middleware adds a request ID and logs method, path, status and elapsed time without request or response bodies.
- Anonymous guest and OMNI rate-limit maps prune expired entries.
- High-volume patient, record, laboratory and biomarker lists accept bounded limit/offset parameters.
- Server API URLs require HTTPS except local development hosts.
