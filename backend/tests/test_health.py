"""Smoke tests for the CreditSetu FastAPI foundation."""

from fastapi.testclient import TestClient

from app.core.config import Settings
from app.main import create_app


def test_health_endpoint_returns_ok() -> None:
    app = create_app(Settings(app_env="test"))
    client = TestClient(app)

    response = client.get("/api/v1/health")

    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ok"
    assert body["service"] == "CreditSetu API"
    assert body["version"] == "0.1.0"
    assert body["environment"] == "test"
    assert "timestamp" in body


def test_cors_allows_configured_origin() -> None:
    app = create_app(
        Settings(cors_origins="http://localhost:5173,https://example.org")
    )
    client = TestClient(app)

    response = client.get(
        "/api/v1/health",
        headers={"Origin": "https://example.org"},
    )

    assert response.status_code == 200
    assert response.headers.get("access-control-allow-origin") == "https://example.org"


def test_not_found_returns_structured_error() -> None:
    app = create_app(Settings(app_env="test"))
    client = TestClient(app)

    response = client.get("/api/v1/nonexistent")

    assert response.status_code == 404
    body = response.json()
    assert body["error"] == "http_error"
    assert body["status_code"] == 404
    assert body["path"] == "/api/v1/nonexistent"


def test_unhandled_exception_returns_structured_500() -> None:
    app = create_app(Settings(app_env="test"))

    @app.get("/api/v1/boom")
    async def boom() -> None:
        raise RuntimeError("sensitive internal detail")

    client = TestClient(app, raise_server_exceptions=False)
    response = client.get("/api/v1/boom")

    assert response.status_code == 500
    body = response.json()
    assert body["error"] == "internal_server_error"
    assert body["status_code"] == 500
    assert body["message"] == "An unexpected error occurred."
    assert "sensitive internal detail" not in response.text
