"""Tests for safe PostgreSQL driver URL normalization."""

import pytest
from sqlalchemy.engine import make_url

from app.db.database_url import normalize_database_url


def test_standard_postgresql_url_uses_psycopg3():
    result = normalize_database_url("postgresql://app_user:local-test@db.example.test:5432/cura")
    parsed = make_url(result)

    assert parsed.drivername == "postgresql+psycopg"
    assert parsed.username == "app_user"
    assert parsed.password == "local-test"
    assert parsed.host == "db.example.test"
    assert parsed.port == 5432
    assert parsed.database == "cura"


def test_supabase_session_pooler_username_is_preserved():
    result = normalize_database_url(
        "postgresql://postgres.example-project-ref:local-test@"
        "aws-1-eu-west-1.pooler.supabase.com:5432/postgres"
    )
    parsed = make_url(result)

    assert parsed.drivername == "postgresql+psycopg"
    assert parsed.username == "postgres.example-project-ref"
    assert parsed.host == "aws-1-eu-west-1.pooler.supabase.com"
    assert parsed.port == 5432
    assert parsed.database == "postgres"


def test_percent_encoded_reserved_password_characters_are_preserved():
    result = normalize_database_url(
        "postgresql://app_user:p%40ss%3Aword%2Fvalue@db.example.test/cura"
    )
    parsed = make_url(result)

    assert parsed.password == "p@ss:word/value"
    assert "%40" in result
    assert "%3A" in result
    assert "%2F" in result


def test_already_normalized_url_is_not_double_prefixed():
    url = "postgresql+psycopg://app_user:local-test@db.example.test/cura"

    result = normalize_database_url(url)

    assert result == url
    assert make_url(result).drivername == "postgresql+psycopg"


def test_query_parameters_and_ssl_options_are_preserved():
    result = normalize_database_url(
        "postgresql://app_user:local-test@db.example.test:5432/cura"
        "?sslmode=require&application_name=cura"
    )
    parsed = make_url(result)

    assert parsed.drivername == "postgresql+psycopg"
    assert parsed.query == {"sslmode": "require", "application_name": "cura"}


def test_valid_ipv6_database_host_is_accepted():
    result = normalize_database_url(
        "postgresql://app_user:local-test@[2001:db8::1]:5432/cura"
    )
    parsed = make_url(result)

    assert parsed.host == "2001:db8::1"
    assert parsed.port == 5432
    assert parsed.drivername == "postgresql+psycopg"


def test_non_postgresql_url_is_returned_unchanged():
    url = "sqlite:///./smarthealth.db?mode=ro"

    assert normalize_database_url(url) == url


def test_missing_or_blank_database_url_is_rejected():
    for value in (None, "", "  "):
        with pytest.raises(ValueError, match="DATABASE_URL"):
            normalize_database_url(value)


@pytest.mark.parametrize(
    "database_url",
    [
        "postgresql://user:secret@[malformed/cura",
        "postgresql:///cura",
        "postgresql://user:secret@db.example.test:bad/cura",
        "postgresql://user:secret@db.example.test:70000/cura",
    ],
)
def test_malformed_postgresql_url_is_rejected_without_disclosing_it(database_url):
    with pytest.raises(ValueError, match="DATABASE_URL") as error:
        normalize_database_url(database_url)

    assert "secret" not in str(error.value)
    assert database_url not in str(error.value)
