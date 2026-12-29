"""Pydantic v2 schemas for Supabase authentication and user identity."""

from typing import Any
from uuid import UUID

from pydantic import BaseModel, Field


class AuthenticatedUser(BaseModel):
    """Verified user identity extracted from a Supabase-issued JWT."""

    user_id: UUID = Field(..., description="Supabase Auth user UUID (JWT sub claim).")
    email: str | None = Field(default=None, description="Verified user email if present.")
    role: str | None = Field(default=None, description="Supabase JWT role claim.")
    aal: str | None = Field(default=None, description="Authenticator assurance level.")
    session_id: str | None = Field(default=None, description="Supabase Auth session ID.")
    app_metadata: dict[str, Any] = Field(
        default_factory=dict,
        description="Application metadata from the verified token.",
    )
    user_metadata: dict[str, Any] = Field(
        default_factory=dict,
        description="User metadata from the verified token.",
    )


class AuthSessionResponse(BaseModel):
    """Response payload for authenticated session inspection."""

    authenticated: bool = Field(default=True, description="Whether the caller is authenticated.")
    user: AuthenticatedUser = Field(..., description="Authenticated user identity.")
