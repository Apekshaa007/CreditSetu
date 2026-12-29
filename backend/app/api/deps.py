"""Reusable FastAPI dependencies for authentication and authorization."""

from collections.abc import Callable

from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from supabase import Client

from app.core.config import Settings, get_settings
from app.core.exceptions import AuthenticationError, AuthorizationError
from app.core.security import SupabaseJWTVerifier
from app.schemas.auth import AuthenticatedUser
from app.services.audit_service import AuditService
from app.services.supabase_client import create_user_supabase_client

_bearer_scheme = HTTPBearer(auto_error=False)


def get_jwt_verifier(
    settings: Settings = Depends(get_settings),
) -> SupabaseJWTVerifier:
    """Provide a configured SupabaseJWTVerifier instance."""
    return SupabaseJWTVerifier(settings=settings)


def get_bearer_token(
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer_scheme),
) -> str:
    """Extract and validate presence of a Bearer token from the Authorization header."""
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise AuthenticationError("Authorization Bearer token is required.")
    if not credentials.credentials.strip():
        raise AuthenticationError("Authorization Bearer token is empty.")
    return credentials.credentials.strip()


def get_current_user(
    token: str = Depends(get_bearer_token),
    verifier: SupabaseJWTVerifier = Depends(get_jwt_verifier),
) -> AuthenticatedUser:
    """Verify the Bearer JWT and return the authenticated user identity."""
    return verifier.verify_token(token)


def require_roles(*allowed_roles: str) -> Callable[[AuthenticatedUser], AuthenticatedUser]:
    """Return a dependency that enforces the user's JWT role is in allowed_roles."""

    def _check_role(
        current_user: AuthenticatedUser = Depends(get_current_user),
    ) -> AuthenticatedUser:
        if not current_user.role or current_user.role not in allowed_roles:
            raise AuthorizationError(
                "Authenticated user does not have the required role."
            )
        return current_user

    return _check_role


def get_user_supabase(
    token: str = Depends(get_bearer_token),
    settings: Settings = Depends(get_settings),
) -> Client:
    """Provide an RLS-scoped Supabase client bound to the caller's verified JWT."""
    return create_user_supabase_client(settings, token)


def get_audit_service(
    settings: Settings = Depends(get_settings),
) -> AuditService:
    """Provide a controlled server-side AuditService instance."""
    return AuditService(settings=settings)
