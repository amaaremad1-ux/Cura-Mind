try:
    from pydantic_settings import BaseSettings
except ImportError as exc:  # pragma: no cover - dependency is pinned in requirements
    raise RuntimeError(
        "pydantic-settings is required. Install backend/requirements.txt before "
        "starting the API."
    ) from exc

from typing import Literal

from pydantic import Field, SecretStr, field_validator


class Settings(BaseSettings):
    model_config = {"extra": "ignore", "env_file": ".env", "env_file_encoding": "utf-8", "case_sensitive": False}
    APP_NAME: str = "Smart Health AI"
    APP_VERSION: str = "0.1.0"
    ENVIRONMENT: Literal["development", "test", "staging", "production"] = "development"
    DEBUG: bool = False
    SQLALCHEMY_ECHO: bool = False
    HOST: str = "0.0.0.0"
    PORT: int = 8000
    ALLOWED_HOSTS: list[str] = ["*"]
    BACKEND_CORS_ORIGINS: list[str] = []
    POSTGRES_SERVER: str = "localhost"
    POSTGRES_PORT: int = 5432
    POSTGRES_USER: str = "smarthealth"
    POSTGRES_PASSWORD: SecretStr = Field(default_factory=lambda: SecretStr("ChangeMe"))
    POSTGRES_DB: str = "smarthealth"
    SQLALCHEMY_DATABASE_URI: str = Field(
        alias="DATABASE_URL",
        default="sqlite:///./smarthealth.db",
    )
    SECRET_KEY: SecretStr
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24  # 1 day
    REFRESH_TOKEN_EXPIRE_DAYS: int = 30
    ALGORITHM: str = "HS256"
    # Browser session cookie. `Secure` is also forced automatically when the
    # request arrives over HTTPS, so this flag is only needed behind a proxy
    # that terminates TLS before the application sees the scheme.
    COOKIE_SECURE: bool = False
    COOKIE_SAMESITE: str = "lax"
    COOKIE_DOMAIN: str | None = None
    APP_STATE_MAX_BYTES: int = 5 * 1024 * 1024
    # Private medical-document storage. The service key is server-only and must
    # never be exposed to the browser or included in API responses.
    SUPABASE_URL: str | None = None
    SUPABASE_SERVICE_ROLE_KEY: SecretStr | None = None
    SUPABASE_DOCUMENTS_BUCKET: str = "cura-medical-documents"
    MEDICAL_DOCUMENT_MAX_BYTES: int = 10 * 1024 * 1024
    ENABLE_AUTH: bool = True
    # Anonymous access. A guest receives an isolated, rate-limited, expiring
    # session with the built-in `patient` role. It cannot read anyone else's
    # records and cannot reach researcher/clinician/admin endpoints.
    ANONYMOUS_ACCESS_ENABLED: bool = True
    GUEST_SESSION_EXPIRE_MINUTES: int = 60 * 12
    GUEST_RETENTION_DAYS: int = 7
    GUEST_RATE_LIMIT_PER_HOUR: int = 30
    ENABLE_FHIR_EXPORT: bool = True
    ENABLE_GENOMICS: bool = True
    ENABLE_LIVER_ASSESSMENTS: bool = True
    ENABLE_INFECTIOUS_DISEASE: bool = True
    # Backend LLM provider configuration. Secrets stay server-side only and are
    # never serialised to the browser bundle or health responses.
    LLM_PROVIDER: Literal["auto", "openai", "anthropic", "gemini", "disabled"] = "auto"
    OPENAI_API_KEY: SecretStr | None = None
    OPENAI_BASE_URL: str = "https://api.openai.com/v1"
    OPENAI_MODEL: str = "gpt-4o-mini"
    ANTHROPIC_API_KEY: SecretStr | None = None
    ANTHROPIC_MODEL: str = "claude-3-5-sonnet-latest"
    GEMINI_API_KEY: SecretStr | None = None
    GEMINI_MODEL: str = "gemini-2.5-flash"
    LLM_TIMEOUT_SECONDS: float = 25.0
    LLM_MAX_TOKENS: int = 1200
    LLM_TEMPERATURE: float = 0.2
    LLM_MAX_RETRIES: int = 2
    OMNI_ANONYMOUS_RATE_LIMIT_PER_HOUR: int = 60
    # Development convenience: create tables from SQLModel metadata only when the
    # database is SQLite. PostgreSQL deployments must use Alembic migrations.
    AUTO_CREATE_TABLES: bool = True

    @field_validator("SECRET_KEY")
    @classmethod
    def validate_secret_key(cls, value: SecretStr) -> SecretStr:
        secret = value.get_secret_value()
        if (
            len(secret.encode("utf-8")) < 32
            or secret.upper().startswith(("REPLACE_WITH_", "CHANGE_ME", "YOUR_SECRET"))
        ):
            raise ValueError("SECRET_KEY must contain at least 32 bytes; generate a unique random value.")
        return value

settings = Settings()  # pyright: ignore[reportCallIssue]  # required values are loaded from the environment/.env


# Values that must never reach a production deployment. They are placeholders
# from the example configuration and common default credentials.
_PLACEHOLDER_DB_PASSWORDS = (
    "change_me",
    "changeme",
    "replace_with",
    "postgres:postgres",
    ":password@",
    "cura_test",
)


def production_configuration_errors(config: "Settings") -> list[str]:
    """Return every unsafe production setting that can be checked statically.

    This is deliberately a startup gate rather than a request-time check: a
    misconfigured deployment must fail to start, not serve traffic with debug
    output, wildcard hosts or a default database password.
    """
    if config.ENVIRONMENT != "production":
        return []

    errors: list[str] = []
    if config.DEBUG:
        errors.append("DEBUG must be false in production")
    if "*" in config.ALLOWED_HOSTS:
        errors.append("ALLOWED_HOSTS must list explicit hosts in production")
    if not config.COOKIE_SECURE:
        errors.append("COOKIE_SECURE must be true in production")

    database_url = config.SQLALCHEMY_DATABASE_URI.lower()
    if not database_url.startswith(("postgres://", "postgresql://", "postgresql+psycopg://")):
        errors.append("DATABASE_URL must point to PostgreSQL in production")
    if database_url.startswith(("postgres", "postgresql")):
        if any(token in database_url for token in _PLACEHOLDER_DB_PASSWORDS):
            errors.append(
                "DATABASE_URL contains a placeholder or default password"
            )
    return errors


def assert_production_configuration(config: "Settings | None" = None) -> None:
    """Fail closed when a production deployment is unsafe to start."""
    target = config or settings
    errors = production_configuration_errors(target)
    if errors:
        raise RuntimeError(
            "Unsafe production configuration: " + "; ".join(errors)
        )


def get_settings():
    return settings
