"""Traceable consent ledger and withdrawal service."""

from typing import Any
from uuid import UUID

from supabase import Client

from app.core.exceptions import (
    AuthorizationError,
    BadRequestError,
    ConflictError,
    ResourceNotFoundError,
)
from app.schemas.auth import AuthenticatedUser
from app.schemas.consent import ConsentCreate
from app.services.audit_service import AuditService
from app.services.business_service import get_business_by_id
from app.services.db_errors import raise_mapped_db_error


def grant_consent(
    user_client: Client,
    audit_service: AuditService,
    *,
    user: AuthenticatedUser,
    payload: ConsentCreate,
) -> dict[str, Any]:
    """Record a new granted consent event for the authenticated user."""
    if payload.business_id is not None:
        get_business_by_id(
            user_client,
            audit_service,
            user=user,
            business_id=payload.business_id,
        )

    data: dict[str, Any] = {
        "user_id": str(user.user_id),
        "consent_type": payload.consent_type,
        "purpose": payload.purpose,
        "policy_version": payload.policy_version,
        "status": "granted",
    }
    if payload.business_id is not None:
        data["business_id"] = str(payload.business_id)

    try:
        response = user_client.table("consents").insert(data).execute()
    except Exception as exc:
        raise_mapped_db_error(exc, context="consent")

    rows = response.data or []
    if not rows:
        raise BadRequestError("Consent could not be recorded.")

    created = rows[0]
    audit_service.record_event(
        actor_id=user.user_id,
        action="consent.granted",
        entity_type="consent",
        entity_id=UUID(str(created["id"])),
        metadata={
            "consent_type": payload.consent_type,
            "policy_version": payload.policy_version,
        },
    )
    return created


def withdraw_consent(
    user_client: Client,
    audit_service: AuditService,
    *,
    user: AuthenticatedUser,
    consent_id: UUID,
    reason: str | None = None,
) -> dict[str, Any]:
    """Record an immutable withdrawal event referencing an existing granted consent."""
    try:
        existing_resp = (
            user_client.table("consents")
            .select("*")
            .eq("id", str(consent_id))
            .limit(1)
            .execute()
        )
    except Exception as exc:
        raise_mapped_db_error(exc, context="consent")

    rows = existing_resp.data or []
    if not rows:
        raise ResourceNotFoundError("Consent record not found.")

    parent = rows[0]
    if str(parent.get("user_id")) != str(user.user_id):
        audit_service.record_event(
            actor_id=user.user_id,
            action="consent.access_denied",
            entity_type="consent",
            entity_id=consent_id,
            outcome="denied",
        )
        raise AuthorizationError("You do not have permission to withdraw this consent.")

    if parent.get("status") != "granted":
        raise BadRequestError("Only an active granted consent can be withdrawn.")

    # Ensure the same granted consent is not withdrawn twice.
    try:
        child_resp = (
            user_client.table("consents")
            .select("id")
            .eq("parent_consent_id", str(consent_id))
            .eq("status", "withdrawn")
            .limit(1)
            .execute()
        )
    except Exception as exc:
        raise_mapped_db_error(exc, context="consent")

    if child_resp.data:
        raise ConflictError("Consent has already been withdrawn.")

    withdrawal_data: dict[str, Any] = {
        "user_id": str(user.user_id),
        "business_id": parent.get("business_id"),
        "consent_type": parent["consent_type"],
        "purpose": parent["purpose"],
        "policy_version": parent["policy_version"],
        "status": "withdrawn",
        "parent_consent_id": str(consent_id),
    }

    try:
        insert_resp = user_client.table("consents").insert(withdrawal_data).execute()
    except Exception as exc:
        raise_mapped_db_error(exc, context="consent")

    inserted_rows = insert_resp.data or []
    if not inserted_rows:
        raise BadRequestError("Consent withdrawal could not be recorded.")

    withdrawn = inserted_rows[0]
    audit_meta: dict[str, Any] = {
        "consent_type": parent["consent_type"],
        "parent_consent_id": str(consent_id),
    }
    if reason and reason.strip():
        audit_meta["reason"] = reason.strip()

    audit_service.record_event(
        actor_id=user.user_id,
        action="consent.withdrawn",
        entity_type="consent",
        entity_id=UUID(str(withdrawn["id"])),
        metadata=audit_meta,
    )
    return withdrawn


def list_consent_history(
    user_client: Client,
    *,
    user: AuthenticatedUser,
    consent_type: str | None = None,
    limit: int = 50,
    offset: int = 0,
) -> list[dict[str, Any]]:
    """List full chronological consent history for the authenticated user."""
    try:
        query = (
            user_client.table("consents")
            .select("*")
            .eq("user_id", str(user.user_id))
        )
        if consent_type:
            query = query.eq("consent_type", consent_type)
        response = (
            query.order("recorded_at", desc=True)
            .range(offset, offset + limit - 1)
            .execute()
        )
        return list(response.data or [])
    except Exception as exc:
        raise_mapped_db_error(exc, context="consent")


def list_current_consents(
    user_client: Client,
    *,
    user: AuthenticatedUser,
) -> list[dict[str, Any]]:
    """Return the latest consent event per (consent_type, business_id) for the user."""
    history = list_consent_history(user_client, user=user, limit=100, offset=0)
    latest_by_scope: dict[tuple[str, str | None], dict[str, Any]] = {}
    for row in history:
        key = (str(row["consent_type"]), row.get("business_id"))
        if key not in latest_by_scope:
            latest_by_scope[key] = row
    return list(latest_by_scope.values())
