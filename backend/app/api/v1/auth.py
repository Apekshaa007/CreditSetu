"""Authentication inspection endpoints for API v1."""

from fastapi import APIRouter, Depends

from app.api.deps import get_current_user
from app.schemas.auth import AuthenticatedUser, AuthSessionResponse

router = APIRouter(prefix="/auth", tags=["auth"])


@router.get(
    "/me",
    response_model=AuthSessionResponse,
    summary="Inspect authenticated user session",
)
async def read_current_user(
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> AuthSessionResponse:
    """Return the verified Supabase Auth user extracted from the Bearer JWT."""
    return AuthSessionResponse(authenticated=True, user=current_user)
