"""Tests for Phase 1 configuration validation and database/Supabase error handling."""

from fastapi.testclient import TestClient
import pg8000.dbapi
import pytest

from app.core.config import Settings
from app.core.database import check_database_connectivity
from app.core.exceptions import ConfigurationError, DatabaseConnectionError
from app.main import create_app
from app.services.supabase_client import (
    create_service_supabase_client,
    create_user_supabase_client,
)


def test_settings_derived_urls_and_flags() -> None:
    settings = Settings(
        supabase_url="https://demo.supabase.co/",
        supabase_anon_key="anon-key-placeholder",
        supabase_jwt_algorithms="rs256, es256",
    )

    assert settings.effective_jwt_issuer == "https://demo.supabase.co/auth/v1"
    assert (
        settings.effective_jwks_url
        == "https://demo.supabase.co/auth/v1/.well-known/jwks.json"
    )
    assert settings.jwt_algorithms_list == ["RS256", "ES256"]
    assert settings.is_supabase_configured is True
    assert settings.is_auth_configured is True
    assert settings.is_database_configured is False


def test_missing_auth_configuration_returns_500_without_secrets() -> None:
    app = create_app(
        Settings(
            app_env="test",
            supabase_url="",
            supabase_jwks_url="",
            supabase_jwt_secret="",
        )
    )
    client = TestClient(app)

    response = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": "Bearer dummy.jwt.token"},
    )

    assert response.status_code == 500
    body = response.json()
    assert body["error"] == "configuration_error"


def test_database_connectivity_raises_configuration_error_when_unconfigured() -> None:
    settings = Settings(database_url="")

    with pytest.raises(ConfigurationError):
        check_database_connectivity(settings)


def test_database_connectivity_maps_pg_error_without_leaking_dsn(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    secret_dsn = "postgresql://postgres:supersecretpassword@db.example.co:5432/postgres"
    settings = Settings(database_url=secret_dsn)

    def _failing_connect(*args: object, **kwargs: object) -> object:
        raise pg8000.dbapi.OperationalError(f"could not connect to {secret_dsn}")

    monkeypatch.setattr(pg8000.dbapi, "connect", _failing_connect)

    with pytest.raises(DatabaseConnectionError) as exc_info:
        check_database_connectivity(settings)

    assert "supersecretpassword" not in exc_info.value.message
    assert exc_info.value.status_code == 503


def test_supabase_clients_require_configuration() -> None:
    empty_settings = Settings(
        supabase_url="",
        supabase_anon_key="",
        supabase_service_role_key="",
    )

    with pytest.raises(ConfigurationError):
        create_user_supabase_client(empty_settings, "token")

    with pytest.raises(ConfigurationError):
        create_service_supabase_client(empty_settings)
