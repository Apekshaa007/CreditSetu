"""Consent management REST endpoints for API v1."""

from uuid import UUID

from fastapi import APIRouter, Body, Depends, Query, status
from supabase import Client

from app.api.deps import get_audit_service, get_current_user, get_user_supabase
from app.schemas.auth import AuthenticatedUser
from app.schemas.consent import (
    ConsentCreate,
    ConsentListResponse,
    ConsentResponse,
    ConsentType,
    ConsentWithdrawRequest,
)
from app.services import consent_service
from app.services.audit_service import AuditService

router = APIRouter(prefix="/consents", tags=["consents"])


@router.post(
    "",
    response_model=ConsentResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Grant a new consent",
)
async def grant_consent_endpoint(
    payload: ConsentCreate,
    current_user: AuthenticatedUser = Depends(get_current_user),
    user_client: Client = Depends(get_user_supabase),
    audit_service: AuditService = Depends(get_audit_service),
) -> ConsentResponse:
    """Record a new granted consent for the authenticated user."""
    created = consent_service.grant_consent(
        user_client,
        audit_service,
        user=current_user,
        payload=payload,
    )
    return ConsentResponse.model_validate(created)


@router.get(
    "",
    response_model=ConsentListResponse,
    summary="Get latest consent status per type and business",
)
async def list_current_consents_endpoint(
    current_user: AuthenticatedUser = Depends(get_current_user),
    user_client: Client = Depends(get_user_supabase),
) -> ConsentListResponse:
    """Return the latest consent state per (consent_type, business_id)."""
    rows = consent_service.list_current_consents(user_client, user=current_user)
    items = [ConsentResponse.model_validate(row) for row in rows]
    return ConsentListResponse(items=items, count=len(items))


@router.get(
    "/history",
    response_model=ConsentListResponse,
    summary="Retrieve full traceable consent history",
)
async def list_consent_history_endpoint(
    consent_type: ConsentType | None = Query(default=None),
    limit: int = Query(default=50, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    current_user: AuthenticatedUser = Depends(get_current_user),
    user_client: Client = Depends(get_user_supabase),
) -> ConsentListResponse:
    """Retrieve the authenticated user's chronological consent history."""
    rows = consent_service.list_consent_history(
        user_client,
        user=current_user,
        consent_type=consent_type,
        limit=limit,
        offset=offset,
    )
    items = [ConsentResponse.model_validate(row) for row in rows]
    return ConsentListResponse(items=items, count=len(items))


@router.post(
    "/{consent_id}/withdraw",
    response_model=ConsentResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Withdraw an active consent",
)
async def withdraw_consent_endpoint(
    consent_id: UUID,
    payload: ConsentWithdrawRequest | None = Body(default=None),
    current_user: AuthenticatedUser = Depends(get_current_user),
    user_client: Client = Depends(get_user_supabase),
    audit_service: AuditService = Depends(get_audit_service),
) -> ConsentResponse:
    """Record an immutable withdrawal event for a granted consent."""
    row = consent_service.withdraw_consent(
        user_client,
        audit_service,
        user=current_user,
        consent_id=consent_id,
        reason=payload.reason if payload else None,
    )
    return ConsentResponse.model_validate(row)
