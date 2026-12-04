"""Database URL helpers shared by application startup and migrations."""

from ipaddress import IPv6Address, AddressValueError

from sqlalchemy.engine import URL, make_url
from sqlalchemy.exc import ArgumentError


_POSTGRESQL_DRIVERS = {"postgres", "postgresql", "postgresql+psycopg"}


def _validate_postgresql_url(parsed: URL) -> None:
    """Reject malformed network locations without echoing connection details."""
    host = parsed.host
    if (
        not host
        or any(character in host for character in "[]/\\\\@?#")
        or any(character.isspace() for character in host)
    ):
        raise ValueError("DATABASE_URL is invalid")

    # A colon in a host must represent a valid IPv6 literal. SQLAlchemy
    # removes the surrounding brackets when parsing a valid IPv6 authority.
    if ":" in host:
        try:
            IPv6Address(host)
        except AddressValueError:
            raise ValueError("DATABASE_URL is invalid") from None

    try:
        port = parsed.port
    except ValueError:
        raise ValueError("DATABASE_URL is invalid") from None

    if port is not None and not 1 <= port <= 65535:
        raise ValueError("DATABASE_URL is invalid")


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
        except (ArgumentError, ValueError):
            raise ValueError("DATABASE_URL is invalid") from None
    else:
        raise ValueError("DATABASE_URL must be a URL string")

    if parsed.drivername not in _POSTGRESQL_DRIVERS:
        # Do not canonicalize or otherwise alter SQLite or unrelated URLs.
        return original if original is not None else parsed.render_as_string(hide_password=False)

    _validate_postgresql_url(parsed)
    normalized = parsed.set(drivername="postgresql+psycopg")
    return normalized.render_as_string(hide_password=False)
