"""Supabase JWT verification and security helpers."""

from functools import lru_cache
from typing import Any
from uuid import UUID

import jwt
from jwt import PyJWKClient
from jwt.exceptions import (
    ExpiredSignatureError,
    InvalidAudienceError,
    InvalidIssuerError,
    InvalidSignatureError,
    PyJWKClientError,
    PyJWTError,
)

from app.core.config import Settings
from app.core.exceptions import AuthenticationError, ConfigurationError
from app.schemas.auth import AuthenticatedUser

_ASYMMETRIC_ALGORITHMS = frozenset({"RS256", "RS384", "RS512", "ES256", "ES384", "ES512"})
_SYMMETRIC_ALGORITHMS = frozenset({"HS256"})


@lru_cache(maxsize=8)
def _get_cached_jwk_client(jwks_url: str, cache_ttl: int) -> PyJWKClient:
    """Return a cached PyJWKClient for the given JWKS URL."""
    return PyJWKClient(
        jwks_url,
        cache_jwk_set=True,
        lifespan=cache_ttl,
    )


class SupabaseJWTVerifier:
    """Cryptographically verifies Supabase Auth access tokens (JWKS or HS256 secret)."""

    def __init__(
        self,
        settings: Settings,
        *,
        jwk_client: PyJWKClient | None = None,
    ) -> None:
        self._settings = settings
        self._jwk_client = jwk_client

    def verify_token(self, token: str) -> AuthenticatedUser:
        """Verify JWT signature and standard claims, returning an AuthenticatedUser."""
        if not token or not token.strip():
            raise AuthenticationError("Missing bearer token.")

        if not self._settings.is_auth_configured:
            raise ConfigurationError(
                "Supabase authentication is not configured on the server."
            )

        alg = self._extract_and_validate_algorithm(token)
        key = self._resolve_verification_key(token, alg)
        payload = self._decode_and_verify(token, key, alg)
        return self._build_user(payload)

    def _extract_and_validate_algorithm(self, token: str) -> str:
        try:
            header = jwt.get_unverified_header(token)
        except PyJWTError as exc:
            raise AuthenticationError("Malformed authentication token.") from exc

        alg = str(header.get("alg") or "").upper()
        allowed = set(self._settings.jwt_algorithms_list)
        if not alg or alg == "NONE" or alg not in allowed:
            raise AuthenticationError("Unsupported or disallowed token signing algorithm.")
        return alg

    def _resolve_verification_key(self, token: str, alg: str) -> Any:
        if alg in _ASYMMETRIC_ALGORITHMS:
            client = self._get_jwk_client()
            try:
                signing_key = client.get_signing_key_from_jwt(token)
            except PyJWKClientError as exc:
                raise AuthenticationError("Unable to resolve token signing key.") from exc
            return signing_key.key

        if alg in _SYMMETRIC_ALGORITHMS:
            secret = self._settings.supabase_jwt_secret.get_secret_value().strip()
            if not secret:
                raise AuthenticationError("Token signing configuration is not available.")
            return secret

        raise AuthenticationError("Unsupported token signing algorithm.")

    def _get_jwk_client(self) -> PyJWKClient:
        if self._jwk_client is not None:
            return self._jwk_client
        jwks_url = self._settings.effective_jwks_url
        if not jwks_url:
            raise AuthenticationError("JWKS endpoint is not configured for asymmetric tokens.")
        return _get_cached_jwk_client(
            jwks_url,
            self._settings.supabase_jwks_cache_ttl_seconds,
        )

    def _decode_and_verify(self, token: str, key: Any, alg: str) -> dict[str, Any]:
        audience = self._settings.supabase_jwt_audience.strip() or None
        issuer = self._settings.effective_jwt_issuer or None

        try:
            return jwt.decode(
                token,
                key,
                algorithms=[alg],
                audience=audience,
                issuer=issuer,
                options={
                    "verify_signature": True,
                    "verify_exp": True,
                    "verify_aud": audience is not None,
                    "verify_iss": issuer is not None,
                    "require": ["exp", "sub"],
                },
            )
        except ExpiredSignatureError as exc:
            raise AuthenticationError("Authentication token has expired.") from exc
        except InvalidAudienceError as exc:
            raise AuthenticationError("Invalid authentication token audience.") from exc
        except InvalidIssuerError as exc:
            raise AuthenticationError("Invalid authentication token issuer.") from exc
        except InvalidSignatureError as exc:
            raise AuthenticationError("Invalid authentication token signature.") from exc
        except PyJWTError as exc:
            raise AuthenticationError("Invalid authentication token.") from exc

    @staticmethod
    def _build_user(payload: dict[str, Any]) -> AuthenticatedUser:
        raw_sub = payload.get("sub")
        try:
            user_id = UUID(str(raw_sub))
        except (TypeError, ValueError) as exc:
            raise AuthenticationError("Token subject is not a valid user UUID.") from exc

        app_metadata = payload.get("app_metadata")
        user_metadata = payload.get("user_metadata")

        return AuthenticatedUser(
            user_id=user_id,
            email=payload.get("email"),
            role=payload.get("role"),
            aal=payload.get("aal"),
            session_id=payload.get("session_id"),
            app_metadata=app_metadata if isinstance(app_metadata, dict) else {},
            user_metadata=user_metadata if isinstance(user_metadata, dict) else {},
        )
