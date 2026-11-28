"""Alembic environment for CURA MIND / Smart Health AI.

The previous environment imported ``models.Base`` from a module that does not
exist and therefore could not run. This version targets the actual SQLModel
metadata used by the FastAPI application, and resolves the database URL from
the same environment variable the application uses (``DATABASE_URL``).

PostgreSQL deployments run migrations; SQLite development can still create
tables from metadata. Tests may point ``DATABASE_URL`` at a disposable
PostgreSQL database.
"""

from logging.config import fileConfig
import os
from pathlib import Path
import sys

from alembic import context
from sqlalchemy import engine_from_config, pool

# Make ``app`` importable when Alembic is invoked from the project root.
BACKEND_DIR = Path(__file__).resolve().parent.parent / "backend"
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.core.config import settings  # noqa: E402
from app.models import SQLModel  # noqa: E402  (registers every table)

config = context.config

if config.config_file_name is not None:
    fileConfig(config.config_file_name)

# One source of truth: the application's DATABASE_URL. Alembic.ini's URL is a
# placeholder so a developer cannot accidentally migrate the wrong database
# because of a stale checked-in password.
database_url = os.environ.get("DATABASE_URL") or settings.SQLALCHEMY_DATABASE_URI
if not database_url:
    raise RuntimeError("DATABASE_URL is not configured")
config.set_main_option("sqlalchemy.url", database_url.replace("%", "%%"))

target_metadata = SQLModel.metadata


def _configure(**kwargs) -> None:
    context.configure(
        target_metadata=target_metadata,
        compare_type=True,
        compare_server_default=True,
        render_as_batch=database_url.startswith("sqlite"),
        **kwargs,
    )


def run_migrations_offline() -> None:
    """Run migrations without a live database connection."""
    _configure(
        url=database_url,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
    )
    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online() -> None:
    """Run migrations against the configured database."""
    connectable = engine_from_config(
        config.get_section(config.config_ini_section, {}),
        prefix="sqlalchemy.",
        poolclass=pool.NullPool,
    )
    with connectable.connect() as connection:
        _configure(connection=connection)
        with context.begin_transaction():
            context.run_migrations()


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
