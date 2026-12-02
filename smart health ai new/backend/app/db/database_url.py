"""Database URL helpers shared by application startup and migrations."""

from sqlalchemy.engine import URL, make_url
from sqlalchemy.exc import ArgumentError


_POSTGRESQL_DRIVERS = {"postgres", "postgresql", "postgresql+psycopg"}


def normalize_database_url(database_url: str | URL | None) -> str:
    """Use psycopg 3 for PostgreSQL URLs without changing other URL schemes.

    SQLAlchemy's ``postgresql://`` default selects psycopg2. The application
    depends on psycopg 3, so legacy and standard PostgreSQL URL schemes are
    explicitly routed through its dialect. SQLAlchemy's URL parser preserves
    credentials safely (including percent-encoded passwords) and query options.
    """
    if database_url is None:
        raise ValueError("DATABASE_URL must be configured")

    if isinstance(database_url, URL):
        parsed = database_url
        original = None
    elif isinstance(database_url, str):
        original = database_url
        if not database_url.strip():
            raise ValueError("DATABASE_URL must be configured")
        try:
            parsed = make_url(database_url)
        except ArgumentError as exc:
            raise ValueError("DATABASE_URL is invalid") from exc
    else:
        raise ValueError("DATABASE_URL must be a URL string")

    if parsed.drivername not in _POSTGRESQL_DRIVERS:
        # Do not canonicalize or otherwise alter SQLite or unrelated URLs.
        return original if original is not None else parsed.render_as_string(hide_password=False)

    normalized = parsed.set(drivername="postgresql+psycopg")
    return normalized.render_as_string(hide_password=False)
