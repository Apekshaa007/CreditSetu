"""Environment-driven application configuration using Pydantic v2 Settings."""

from functools import lru_cache
import json
from pathlib import Path

from pydantic import SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict

_ROOT_ENV_FILE = Path(__file__).resolve().parents[3] / ".env"
_BACKEND_ENV_FILE = Path(__file__).resolve().parents[2] / ".env"


class Settings(BaseSettings):
    """Runtime settings loaded from environment variables and optional .env files."""

    model_config = SettingsConfigDict(
        env_file=(str(_ROOT_ENV_FILE), str(_BACKEND_ENV_FILE)),
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    app_name: str = "CreditSetu API"
    app_version: str = "0.1.0"
    app_env: str = "development"
    api_v1_prefix: str = "/api/v1"

    # Stored as raw string so comma-separated values work without JSON decoding errors.
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"

    # Supabase & PostgreSQL configuration (loaded from environment; never hardcoded).
    supabase_url: str = ""
    supabase_anon_key: str = ""
    supabase_service_role_key: SecretStr = SecretStr("")
    supabase_jwt_secret: SecretStr = SecretStr("")
    database_url: SecretStr = SecretStr("")

    # Configurable JWT verification parameters.
    supabase_jwt_audience: str = "authenticated"
    supabase_jwt_issuer: str = ""
    supabase_jwks_url: str = ""
    supabase_jwt_algorithms: str = "RS256,ES256,HS256"
    supabase_jwks_cache_ttl_seconds: int = 300
    db_connect_timeout_seconds: int = 5

    @property
    def cors_origins_list(self) -> list[str]:
        """Parse CORS_ORIGINS from either a JSON array string or comma-separated list."""
        return self._parse_string_list(self.cors_origins)

    @property
    def jwt_algorithms_list(self) -> list[str]:
        """Parse allowed JWT signing algorithms from configuration."""
        return [alg.upper() for alg in self._parse_string_list(self.supabase_jwt_algorithms)]

    @property
    def effective_jwt_issuer(self) -> str:
        """Return configured JWT issuer or derive it from SUPABASE_URL."""
        if self.supabase_jwt_issuer.strip():
            return self.supabase_jwt_issuer.strip().rstrip("/")
        base_url = self.supabase_url.strip().rstrip("/")
        return f"{base_url}/auth/v1" if base_url else ""

    @property
    def effective_jwks_url(self) -> str:
        """Return configured JWKS URL or derive it from SUPABASE_URL."""
        if self.supabase_jwks_url.strip():
            return self.supabase_jwks_url.strip()
        base_url = self.supabase_url.strip().rstrip("/")
        return f"{base_url}/auth/v1/.well-known/jwks.json" if base_url else ""

    @property
    def is_supabase_configured(self) -> bool:
        """Return True when Supabase URL and anon key are both configured."""
        return bool(self.supabase_url.strip() and self.supabase_anon_key.strip())

    @property
    def is_auth_configured(self) -> bool:
        """Return True when at least one JWT verification mechanism is configured."""
        has_jwks = bool(self.effective_jwks_url)
        has_secret = bool(self.supabase_jwt_secret.get_secret_value().strip())
        return has_jwks or has_secret

    @property
    def is_database_configured(self) -> bool:
        """Return True when DATABASE_URL is configured."""
        return bool(self.database_url.get_secret_value().strip())

    @staticmethod
    def _parse_string_list(raw_value: str) -> list[str]:
        """Parse either a JSON string array or a comma-separated list."""
        raw = raw_value.strip()
        if not raw:
            return []
        if raw.startswith("["):
            parsed = json.loads(raw)
            if isinstance(parsed, list):
                return [str(item).strip() for item in parsed if str(item).strip()]
        return [item.strip() for item in raw.split(",") if item.strip()]


@lru_cache
def get_settings() -> Settings:
    """Return a cached Settings instance."""
    return Settings()
