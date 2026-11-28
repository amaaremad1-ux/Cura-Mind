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
import logging
import time
import uuid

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

logger = logging.getLogger("cura_mind.http")


@app.middleware("http")
async def request_observability(request, call_next):
    request_id = request.headers.get("X-Request-ID") or str(uuid.uuid4())
    started = time.perf_counter()
    try:
        response = await call_next(request)
    except Exception:
        logger.exception(
            "Unhandled API exception",
            extra={"request_id": request_id, "method": request.method, "path": request.url.path},
        )
        raise
    elapsed_ms = round((time.perf_counter() - started) * 1000, 2)
    logger.info(
        "API request",
        extra={
            "request_id": request_id,
            "method": request.method,
            "path": request.url.path,
            "status": response.status_code,
            "elapsed_ms": elapsed_ms,
        },
    )
    response.headers["X-Request-ID"] = request_id
    return response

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
