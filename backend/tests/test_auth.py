"""Tests for Supabase JWT verification, auth dependencies, and protected routes."""

from datetime import datetime, timedelta, timezone
from types import SimpleNamespace
from uuid import uuid4

from cryptography.hazmat.primitives.asymmetric import rsa
from fastapi import Depends
from fastapi.testclient import TestClient
import jwt

from app.api.deps import get_jwt_verifier, require_roles
from app.core.config import Settings
from app.core.security import SupabaseJWTVerifier
from app.main import create_app
from app.schemas.auth import AuthenticatedUser

_TEST_HS256_SECRET = "test-super-secret-jwt-key-at-least-32-bytes"
_TEST_SUPABASE_URL = "https://example-project.supabase.co"
_TEST_ISSUER = f"{_TEST_SUPABASE_URL}/auth/v1"
_TEST_AUDIENCE = "authenticated"


def _make_auth_settings(**overrides: object) -> Settings:
    defaults: dict[str, object] = {
        "app_env": "test",
        "supabase_url": _TEST_SUPABASE_URL,
        "supabase_jwt_secret": _TEST_HS256_SECRET,
        "supabase_jwt_audience": _TEST_AUDIENCE,
    }
    defaults.update(overrides)
    return Settings(**defaults)  # type: ignore[arg-type]


def _build_claims(
    *,
    sub: str | None = None,
    exp_delta_seconds: int = 300,
    iss: str = _TEST_ISSUER,
    aud: str = _TEST_AUDIENCE,
    role: str = "authenticated",
    email: str = "msme.owner@example.in",
) -> dict[str, object]:
    now = datetime.now(timezone.utc)
    return {
        "sub": sub or str(uuid4()),
        "exp": int((now + timedelta(seconds=exp_delta_seconds)).timestamp()),
        "iat": int(now.timestamp()),
        "iss": iss,
        "aud": aud,
        "role": role,
        "email": email,
        "aal": "aal1",
        "session_id": "sess-123",
    }


def _sign_hs256(claims: dict[str, object], secret: str = _TEST_HS256_SECRET) -> str:
    return jwt.encode(claims, secret, algorithm="HS256")


def test_openapi_docs_and_auth_route_are_registered() -> None:
    app = create_app(_make_auth_settings())
    client = TestClient(app)

    docs_resp = client.get("/api/v1/docs")
    assert docs_resp.status_code == 200

    schema_resp = client.get("/api/v1/openapi.json")
    assert schema_resp.status_code == 200
    assert "/api/v1/auth/me" in schema_resp.json()["paths"]


def test_protected_endpoint_rejects_missing_auth() -> None:
    app = create_app(_make_auth_settings())
    client = TestClient(app)

    response = client.get("/api/v1/auth/me")

    assert response.status_code == 401
    assert response.headers.get("www-authenticate") == "Bearer"
    body = response.json()
    assert body["error"] == "authentication_error"
    assert body["status_code"] == 401


def test_protected_endpoint_rejects_non_bearer_scheme() -> None:
    app = create_app(_make_auth_settings())
    client = TestClient(app)

    response = client.get("/api/v1/auth/me", headers={"Authorization": "Basic abc123"})

    assert response.status_code == 401
    assert response.json()["error"] == "authentication_error"


def test_protected_endpoint_accepts_valid_hs256_jwt() -> None:
    user_id = str(uuid4())
    token = _sign_hs256(_build_claims(sub=user_id, email="asha@kirana.in"))
    app = create_app(_make_auth_settings())
    client = TestClient(app)

    response = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200
    body = response.json()
    assert body["authenticated"] is True
    assert body["user"]["user_id"] == user_id
    assert body["user"]["email"] == "asha@kirana.in"
    assert body["user"]["role"] == "authenticated"


def test_protected_endpoint_accepts_valid_rs256_jwks_jwt() -> None:
    private_key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    public_key = private_key.public_key()
    user_id = str(uuid4())
    token = jwt.encode(
        _build_claims(sub=user_id),
        private_key,
        algorithm="RS256",
        headers={"kid": "test-kid-1"},
    )

    class _FakeJWKClient:
        def get_signing_key_from_jwt(self, raw_token: str) -> SimpleNamespace:
            assert raw_token == token
            return SimpleNamespace(key=public_key)

    settings = _make_auth_settings(supabase_jwt_secret="")
    app = create_app(settings)
    app.dependency_overrides[get_jwt_verifier] = lambda: SupabaseJWTVerifier(
        settings,
        jwk_client=_FakeJWKClient(),  # type: ignore[arg-type]
    )
    client = TestClient(app)

    response = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200
    assert response.json()["user"]["user_id"] == user_id


def test_rejects_expired_jwt() -> None:
    token = _sign_hs256(_build_claims(exp_delta_seconds=-60))
    app = create_app(_make_auth_settings())
    client = TestClient(app)

    response = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 401
    assert "expired" in response.json()["message"].lower()


def test_rejects_invalid_signature_jwt() -> None:
    token = _sign_hs256(_build_claims(), secret="wrong-secret-key-that-does-not-match")
    app = create_app(_make_auth_settings())
    client = TestClient(app)

    response = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 401
    assert response.json()["error"] == "authentication_error"


def test_rejects_invalid_issuer_and_audience() -> None:
    app = create_app(_make_auth_settings())
    client = TestClient(app)

    bad_iss_token = _sign_hs256(_build_claims(iss="https://evil.example.com/auth/v1"))
    resp_iss = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {bad_iss_token}"},
    )
    assert resp_iss.status_code == 401
    assert "issuer" in resp_iss.json()["message"].lower()

    bad_aud_token = _sign_hs256(_build_claims(aud="wrong-audience"))
    resp_aud = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {bad_aud_token}"},
    )
    assert resp_aud.status_code == 401
    assert "audience" in resp_aud.json()["message"].lower()


def test_rejects_alg_none_and_non_uuid_sub() -> None:
    app = create_app(_make_auth_settings())
    client = TestClient(app)

    unsigned_token = jwt.encode(_build_claims(), None, algorithm="none")
    resp_none = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {unsigned_token}"},
    )
    assert resp_none.status_code == 401

    bad_sub_token = _sign_hs256(_build_claims(sub="not-a-valid-uuid"))
    resp_sub = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {bad_sub_token}"},
    )
    assert resp_sub.status_code == 401


def test_require_roles_enforces_403_and_allows_matching_role() -> None:
    app = create_app(_make_auth_settings())

    @app.get("/api/v1/admin-only")
    async def admin_only(
        user: AuthenticatedUser = Depends(require_roles("service_admin")),
    ) -> dict[str, str]:
        return {"user_id": str(user.user_id)}

    client = TestClient(app)

    user_token = _sign_hs256(_build_claims(role="authenticated"))
    forbidden_resp = client.get(
        "/api/v1/admin-only",
        headers={"Authorization": f"Bearer {user_token}"},
    )
    assert forbidden_resp.status_code == 403
    assert forbidden_resp.json()["error"] == "authorization_error"

    admin_token = _sign_hs256(_build_claims(role="service_admin"))
    ok_resp = client.get(
        "/api/v1/admin-only",
        headers={"Authorization": f"Bearer {admin_token}"},
    )
    assert ok_resp.status_code == 200
