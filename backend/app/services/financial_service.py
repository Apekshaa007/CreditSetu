"""Financial record persistence and ownership enforcement service."""

from decimal import Decimal
from typing import Any
from uuid import UUID

from supabase import Client

from app.core.exceptions import (
    AuthorizationError,
    BadRequestError,
    ResourceNotFoundError,
)
from app.schemas.auth import AuthenticatedUser
from app.schemas.financial import FinancialRecordCreate, FinancialRecordUpdate
from app.services.audit_service import AuditService
from app.services.business_service import get_business_by_id
from app.services.db_errors import raise_mapped_db_error


def _serialize_decimals(data: dict[str, Any]) -> dict[str, Any]:
    """Convert Decimal values to exact strings to avoid floating-point drift."""
    return {
        key: str(val) if isinstance(val, Decimal) else val
        for key, val in data.items()
    }


def create_financial_record(
    user_client: Client,
    audit_service: AuditService,
    *,
    user: AuthenticatedUser,
    payload: FinancialRecordCreate,
) -> dict[str, Any]:
    """Create a financial record for an owned business."""
    get_business_by_id(
        user_client,
        audit_service,
        user=user,
        business_id=payload.business_id,
    )

    data = _serialize_decimals(payload.model_dump(mode="python", exclude_none=True))
    data["business_id"] = str(payload.business_id)
    data["period_start"] = payload.period_start.isoformat()
    data["period_end"] = payload.period_end.isoformat()
    data["user_id"] = str(user.user_id)
    data["verification_status"] = "unverified"

    try:
        response = user_client.table("financial_records").insert(data).execute()
    except Exception as exc:
        raise_mapped_db_error(exc, context="financial record")

    rows = response.data or []
    if not rows:
        raise BadRequestError("Financial record could not be created.")

    created = rows[0]
    audit_service.record_event(
        actor_id=user.user_id,
        action="financial_record.created",
        entity_type="financial_record",
        entity_id=UUID(str(created["id"])),
        metadata={
            "business_id": str(payload.business_id),
            "period_type": payload.period_type,
            "source_type": payload.source_type,
        },
    )
    return created


def list_financial_records(
    user_client: Client,
    audit_service: AuditService,
    *,
    user: AuthenticatedUser,
    business_id: UUID | None = None,
    limit: int = 50,
    offset: int = 0,
) -> list[dict[str, Any]]:
    """List financial records accessible to the authenticated user."""
    if business_id is not None:
        get_business_by_id(
            user_client,
            audit_service,
            user=user,
            business_id=business_id,
        )

    try:
        query = (
            user_client.table("financial_records")
            .select("*")
            .eq("user_id", str(user.user_id))
        )
        if business_id is not None:
            query = query.eq("business_id", str(business_id))
        response = (
            query.order("period_end", desc=True)
            .range(offset, offset + limit - 1)
            .execute()
        )
        return list(response.data or [])
    except Exception as exc:
        raise_mapped_db_error(exc, context="financial record")


def get_financial_record_by_id(
    user_client: Client,
    audit_service: AuditService,
    *,
    user: AuthenticatedUser,
    record_id: UUID,
) -> dict[str, Any]:
    """Retrieve a single financial record by ID, enforcing ownership."""
    try:
        response = (
            user_client.table("financial_records")
            .select("*")
            .eq("id", str(record_id))
            .limit(1)
            .execute()
        )
    except Exception as exc:
        raise_mapped_db_error(exc, context="financial record")

    rows = response.data or []
    if not rows:
        raise ResourceNotFoundError("Financial record not found.")

    record = rows[0]
    if str(record.get("user_id")) != str(user.user_id):
        audit_service.record_event(
            actor_id=user.user_id,
            action="financial_record.access_denied",
            entity_type="financial_record",
            entity_id=record_id,
            outcome="denied",
        )
        raise AuthorizationError("You do not have permission to access this financial record.")

    return record


def update_financial_record(
    user_client: Client,
    audit_service: AuditService,
    *,
    user: AuthenticatedUser,
    record_id: UUID,
    payload: FinancialRecordUpdate,
) -> dict[str, Any]:
    """Update an owned financial record."""
    updates = _serialize_decimals(payload.model_dump(mode="python", exclude_unset=True))
    if not updates:
        raise BadRequestError("At least one field must be provided for update.")

    existing = get_financial_record_by_id(
        user_client,
        audit_service,
        user=user,
        record_id=record_id,
    )
    if existing.get("verification_status") == "verified":
        raise BadRequestError("Verified financial records cannot be modified directly.")

    try:
        response = (
            user_client.table("financial_records")
            .update(updates)
            .eq("id", str(record_id))
            .eq("user_id", str(user.user_id))
            .execute()
        )
    except Exception as exc:
        raise_mapped_db_error(exc, context="financial record")

    rows = response.data or []
    if not rows:
        raise ResourceNotFoundError("Financial record not found.")

    updated = rows[0]
    audit_service.record_event(
        actor_id=user.user_id,
        action="financial_record.updated",
        entity_type="financial_record",
        entity_id=record_id,
        metadata={"updated_fields": sorted(updates.keys())},
    )
    return updated
