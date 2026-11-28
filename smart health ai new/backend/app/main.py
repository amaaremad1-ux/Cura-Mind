"""FastAPI application factory for Smart Health AI.

T0 recovery notes:
- This file previously defined `app = FastAPI(...)` twice. The second definition
  silently replaced the first, duplicating middleware and router registration.
  There is now exactly one application object.
- The API router is included exactly once at `/api/v1`.
- SQLite development databases can be created from SQLModel metadata. PostgreSQL
  deployments continue to rely on Alembic migrations.
"""

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.trustedhost import TrustedHostMiddleware

from app.api.v1 import api_router
from app.core.config import assert_production_configuration, settings
from app.core.security import setup_security_middleware


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Initialise a SQLite development database when configured.

    PostgreSQL deployments must use Alembic (`alembic upgrade head`). Creating
    tables from SQLModel metadata against an Alembic-managed PostgreSQL schema
    would hide model/migration drift, so it is intentionally skipped there.
    """
    # Refuse to start a production deployment with debug, wildcard hosts,
    # insecure cookies or placeholder database credentials.
    assert_production_configuration(settings)

    if settings.AUTO_CREATE_TABLES and settings.SQLALCHEMY_DATABASE_URI.startswith("sqlite"):
        from app.db.session import create_all_tables

        create_all_tables()
    yield


app = FastAPI(
    title="Smart Health AI -- Medical Intelligence Platform",
    description="Unified AI-powered medical intelligence ecosystem",
    version="0.1.0",
    docs_url="/api/docs",
    redoc_url="/api/redoc",
    openapi_url="/api/openapi.json",
    lifespan=lifespan,
)

# Security headers middleware
setup_security_middleware(app)

# CORS -- explicit origins in deployment; wildcard without credentials in dev.
if settings.BACKEND_CORS_ORIGINS:
    app.add_middleware(
        CORSMiddleware,
        allow_origins=list(settings.BACKEND_CORS_ORIGINS),
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
        allow_headers=["*"],
    )
else:
    app.add_middleware(
        CORSMiddleware,
        allow_origins=["*"],
        allow_credentials=False,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
        allow_headers=["*"],
    )

if settings.ALLOWED_HOSTS:
    app.add_middleware(
        TrustedHostMiddleware,
        allowed_hosts=settings.ALLOWED_HOSTS,
    )


@app.get("/healthz", include_in_schema=False)
async def health_check():
    return {"status": "ok", "service": "smart-health-ai-backend"}


@app.get("/", include_in_schema=False)
async def root():
    return {
        "message": "Smart Health AI -- Medical Intelligence Platform",
        "version": "0.1.0",
        "docs": "/api/docs",
    }


app.include_router(api_router, prefix="/api/v1")
