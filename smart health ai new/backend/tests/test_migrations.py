"""Alembic must build the same schema as the SQLModel models.

This test runs against a disposable SQLite database so it can run on a laptop
without PostgreSQL. CI runs the same migrations against a PostgreSQL service.
"""

from pathlib import Path

from alembic import command
from alembic.config import Config
from sqlalchemy import create_engine, inspect
from sqlmodel import SQLModel

import app.models  # noqa: F401  (register metadata)

PROJECT_ROOT = Path(__file__).resolve().parents[2]


def _alembic_config() -> Config:
    """Load the repository config regardless of the pytest working directory.

    CI runs pytest from ``backend/``; a relative ``Config("alembic.ini")`` would
    then fail even though the file is valid. Resolve both the ini and the
    script directory from this test file instead.
    """
    config = Config(str(PROJECT_ROOT / "alembic.ini"))
    config.set_main_option("script_location", str(PROJECT_ROOT / "alembic"))
    config.set_main_option("prepend_sys_path", str(PROJECT_ROOT / "backend"))
    return config


def test_migration_matches_models_and_reverses(tmp_path, monkeypatch):
    db_path = Path(tmp_path) / "migration.db"
    url = f"sqlite:///{db_path.as_posix()}"
    monkeypatch.setenv("DATABASE_URL", url)

    config = _alembic_config()
    command.upgrade(config, "head")

    engine = create_engine(url)
    inspector = inspect(engine)
    migrated = set(inspector.get_table_names()) - {"alembic_version"}
    expected = set(SQLModel.metadata.tables)
    assert migrated == expected, (
        f"migration/model drift: missing={sorted(expected - migrated)} "
        f"extra={sorted(migrated - expected)}"
    )

    for table_name in sorted(expected):
        migrated_columns = {c["name"] for c in inspector.get_columns(table_name)}
        model_columns = {c.name for c in SQLModel.metadata.tables[table_name].columns}
        assert migrated_columns == model_columns, (
            f"{table_name} column drift: "
            f"missing={sorted(model_columns - migrated_columns)} "
            f"extra={sorted(migrated_columns - model_columns)}"
        )

    # No pending autogenerate operations after the migration.
    command.check(config)

    command.downgrade(config, "base")
    inspector = inspect(create_engine(url))
    remaining = set(inspector.get_table_names()) - {"alembic_version"}
    assert not remaining, f"downgrade left tables behind: {sorted(remaining)}"
