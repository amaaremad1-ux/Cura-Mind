# Backend deployment notes

This directory is the build context for the FastAPI service.

## Container build

- Build context: `smart health ai new/backend`
- Dockerfile: `Dockerfile`
- Start command: provided by the Dockerfile; it listens on `0.0.0.0:$PORT` (default `8000`).
- Health endpoint: `/healthz`
- API documentation: `/api/docs` (review access policy before exposing publicly).

## Required production configuration

Set these as encrypted environment variables in the hosting provider. Never commit a real
`.env` file or paste secrets into issue/PR comments.

- `ENVIRONMENT=production`
- `DEBUG=false`
- `SECRET_KEY`: unique random value of at least 32 bytes
- `DATABASE_URL`: PostgreSQL connection URL using the psycopg driver
- `COOKIE_SECURE=true`
- `COOKIE_SAMESITE=none` when the frontend and API are on different HTTPS origins
- `ALLOWED_HOSTS`: include the assigned API hostname
- `BACKEND_CORS_ORIGINS`: include only the exact trusted frontend origin(s)
- `AUTO_CREATE_TABLES=false`

Do not use SQLite for production or rely on container-local disk for persistent data.

## Database migration blocker

The current Supabase project was inspected and its public schema had no application
tables and no applied migrations. The repository's Alembic configuration and migration
files are outside this backend directory. Before directing production traffic, arrange
a reviewed, one-time Alembic migration against the intended Supabase PostgreSQL database.
Do not enable automatic table creation as a substitute.

## Deployment verification

After deployment, verify:

1. `GET /healthz` returns a healthy response.
2. The application can connect to PostgreSQL.
3. Alembic reports the expected schema revision and required tables exist.
4. Authentication, CORS, session cookies, and core API workflows work.
5. No patient data is used for testing without appropriate authorization and safeguards.

A successful container build or health check alone does not establish clinical validity,
security compliance, or production readiness.
