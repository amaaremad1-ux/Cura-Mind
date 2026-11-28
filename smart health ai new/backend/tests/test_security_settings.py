"""Fail-closed signing-secret and SQL logging configuration tests."""

import pytest
from pydantic import ValidationError
from typing import Any

from app.core.config import Settings
from app.db.session import sql_echo_enabled


def _settings(**overrides: Any) -> Settings:
    return Settings(_env_file=None, **overrides)  # pyright: ignore[reportCallIssue]


def test_secret_key_is_required(monkeypatch: pytest.MonkeyPatch):
    monkeypatch.delenv("SECRET_KEY", raising=False)

    with pytest.raises(ValidationError):
        _settings()


@pytest.mark.parametrize(
    "secret",
    [
        "too-short",
        "REPLACE_WITH_A_GENERATED_RANDOM_SECRET",
    ],
)
def test_secret_key_rejects_short_and_placeholder_values(secret: str):
    with pytest.raises(ValidationError):
        _settings(SECRET_KEY=secret)


def test_debug_and_sql_echo_are_off_by_default():
    config = _settings(SECRET_KEY="a" * 48)

    assert config.DEBUG is False
    assert config.SQLALCHEMY_ECHO is False
    assert sql_echo_enabled(config) is False


def test_sql_echo_requires_explicit_development_opt_in():
    development = _settings(
        SECRET_KEY="a" * 48,
        ENVIRONMENT="development",
        DEBUG=True,
        SQLALCHEMY_ECHO=True,
    )
    production = _settings(
        SECRET_KEY="a" * 48,
        ENVIRONMENT="production",
        DEBUG=True,
        SQLALCHEMY_ECHO=True,
    )

    assert sql_echo_enabled(development) is True
    assert sql_echo_enabled(production) is False


def _production(**overrides: Any) -> Settings:
    base: dict[str, Any] = {
        "SECRET_KEY": "a" * 48,
        "ENVIRONMENT": "production",
        "DEBUG": False,
        "COOKIE_SECURE": True,
        "ALLOWED_HOSTS": ["cura.example.org"],
        "DATABASE_URL": "postgresql+psycopg://cura:strong-password@db:5432/cura",
    }
    base.update(overrides)
    return _settings(**base)


def test_production_settings_accept_explicit_safe_configuration():
    from app.core.config import (
        assert_production_configuration,
        production_configuration_errors,
    )

    config = _production()

    assert production_configuration_errors(config) == []
    assert_production_configuration(config)  # does not raise


def test_production_debug_is_rejected_at_startup():
    from app.core.config import production_configuration_errors

    errors = production_configuration_errors(_production(DEBUG=True))

    assert any("DEBUG" in error for error in errors)


def test_production_wildcard_hosts_are_rejected_at_startup():
    from app.core.config import production_configuration_errors

    errors = production_configuration_errors(_production(ALLOWED_HOSTS=["*"]))

    assert any("ALLOWED_HOSTS" in error for error in errors)


def test_production_insecure_cookies_are_rejected_at_startup():
    from app.core.config import production_configuration_errors

    errors = production_configuration_errors(_production(COOKIE_SECURE=False))

    assert any("COOKIE_SECURE" in error for error in errors)


def test_production_placeholder_database_password_is_rejected_at_startup():
    from app.core.config import production_configuration_errors

    errors = production_configuration_errors(
        _production(
            DATABASE_URL="postgresql+psycopg://cura:CHANGE_ME@db:5432/cura",
        )
    )

    assert any("DATABASE_URL" in error for error in errors)


def test_unsafe_production_configuration_fails_closed():
    from app.core.config import assert_production_configuration

    with pytest.raises(RuntimeError):
        assert_production_configuration(_production(DEBUG=True, COOKIE_SECURE=False))


def test_development_is_not_subject_to_production_gate():
    from app.core.config import production_configuration_errors

    config = _settings(
        SECRET_KEY="a" * 48,
        ENVIRONMENT="development",
        DEBUG=True,
        ALLOWED_HOSTS=["*"],
    )

    assert production_configuration_errors(config) == []
