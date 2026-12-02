"""Smart Health AI Database Session Management."""

import os
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, Session
from importlib import import_module
from typing import Generator

from app.core.config import Settings, settings
from app.db.database_url import normalize_database_url


def sql_echo_enabled(config: Settings = settings) -> bool:
    """Allow SQL echo only when explicitly enabled in development."""
    return bool(
        config.DEBUG
        and config.SQLALCHEMY_ECHO
        and config.ENVIRONMENT == "development"
    )


# Normalize PostgreSQL URLs before passing them to SQLAlchemy. psycopg 3 is the
# declared driver, so plain postgresql:// must not select the psycopg2 dialect.
connect_args = {}
database_uri = normalize_database_url(settings.SQLALCHEMY_DATABASE_URI)

if database_uri.startswith("sqlite"):
    # SQLite needs check_same_thread=False for FastAPI
    connect_args = {"check_same_thread": False}
    # Ensure absolute path for SQLite database file
    db_path = database_uri.replace("sqlite:///", "")
    if not os.path.isabs(db_path):
        db_path = os.path.join(os.getcwd(), db_path)
    database_uri = f"sqlite:///{db_path}"

# SQLAlchemy engine creation is the point where DATABASE_URL reaches the driver.
# Never log database_uri: it may contain a password.
engine = create_engine(
    database_uri,
    pool_pre_ping=True,
    connect_args=connect_args,
    echo=sql_echo_enabled(),
)

# Create session factory
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def get_db() -> Generator[Session, None, None]:
    """Dependency to get a database session."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def create_all_tables():
    """Create all tables (use Alembic migrations in production)."""
    sqlmodel = import_module("sqlmodel")
    sqlmodel.SQLModel.metadata.create_all(bind=engine)


def drop_all_tables():
    """Drop all tables (use with caution)."""
    sqlmodel = import_module("sqlmodel")
    sqlmodel.SQLModel.metadata.drop_all(bind=engine)
