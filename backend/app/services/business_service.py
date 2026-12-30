"""Business profile persistence and ownership enforcement service."""

from typing import Any
from uuid import UUID

from supabase import Client

from app.core.exceptions import (
    AuthorizationError,
    BadRequestError,
    ResourceNotFoundError,
)
from app.schemas.auth import AuthenticatedUser
from app.schemas.business import BusinessCreate, BusinessUpdate
from app.services.audit_service import AuditService
from app.services.db_errors import raise_mapped_db_error


def create_business(
    user_client: Client,
    audit_service: AuditService,
    *,
    user: AuthenticatedUser,
    payload: BusinessCreate,
) -> dict[str, Any]:
    """Create a business profile owned by the authenticated user."""
    data = payload.model_dump(mode="json", exclude_none=True)
    # Ownership is always derived from the verified JWT, never request body.
    data["user_id"] = str(user.user_id)

    try:
        response = user_client.table("businesses").insert(data).execute()
    except Exception as exc:
        raise_mapped_db_error(exc, context="business profile")

    rows = response.data or []
    if not rows:
        raise BadRequestError("Business profile could not be created.")

    created = rows[0]
    audit_service.record_event(
        actor_id=user.user_id,
        action="business.created",
        entity_type="business",
        entity_id=UUID(str(created["id"])),
        metadata={"business_type": created.get("business_type"), "state": created.get("state")},
    )
    return created


def list_businesses(
    user_client: Client,
    *,
    user: AuthenticatedUser,
    limit: int = 50,
    offset: int = 0,
) -> list[dict[str, Any]]:
    """List businesses owned by the authenticated user."""
    try:
        response = (
            user_client.table("businesses")
            .select("*")
            .eq("user_id", str(user.user_id))
            .order("created_at", desc=True)
            .range(offset, offset + limit - 1)
            .execute()
        )
        return list(response.data or [])
    except Exception as exc:
        raise_mapped_db_error(exc, context="business profile")


def get_my_business(
    user_client: Client,
    *,
    user: AuthenticatedUser,
) -> dict[str, Any]:
    """Retrieve the authenticated user's primary (most recent) business profile."""
    items = list_businesses(user_client, user=user, limit=1, offset=0)
    if not items:
        raise ResourceNotFoundError("No business profile found for the current user.")
    return items[0]


def get_business_by_id(
    user_client: Client,
    audit_service: AuditService,
    *,
    user: AuthenticatedUser,
    business_id: UUID,
) -> dict[str, Any]:
    """Retrieve a business profile by ID, enforcing ownership."""
    try:
        response = (
            user_client.table("businesses")
            .select("*")
            .eq("id", str(business_id))
            .limit(1)
            .execute()
        )
    except Exception as exc:
        raise_mapped_db_error(exc, context="business profile")

    rows = response.data or []
    if not rows:
        raise ResourceNotFoundError("Business profile not found.")

    business = rows[0]
    if str(business.get("user_id")) != str(user.user_id):
        audit_service.record_event(
            actor_id=user.user_id,
            action="business.access_denied",
            entity_type="business",
            entity_id=business_id,
            outcome="denied",
        )
        raise AuthorizationError("You do not have permission to access this business profile.")

    return business


def update_business(
    user_client: Client,
    audit_service: AuditService,
    *,
    user: AuthenticatedUser,
    business_id: UUID,
    payload: BusinessUpdate,
) -> dict[str, Any]:
    """Update an owned business profile."""
    updates = payload.model_dump(mode="json", exclude_unset=True)
    if not updates:
        raise BadRequestError("At least one field must be provided for update.")

    # Verify ownership before attempting update.
    get_business_by_id(
        user_client,
        audit_service,
        user=user,
        business_id=business_id,
    )

    try:
        response = (
            user_client.table("businesses")
            .update(updates)
            .eq("id", str(business_id))
            .eq("user_id", str(user.user_id))
            .execute()
        )
    except Exception as exc:
        raise_mapped_db_error(exc, context="business profile")

    rows = response.data or []
    if not rows:
        raise ResourceNotFoundError("Business profile not found.")

    updated = rows[0]
    audit_service.record_event(
        actor_id=user.user_id,
        action="business.updated",
        entity_type="business",
        entity_id=business_id,
        metadata={"updated_fields": sorted(updates.keys())},
    )
    return updated
