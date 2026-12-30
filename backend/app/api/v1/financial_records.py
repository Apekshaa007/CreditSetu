"""Financial records REST endpoints for API v1."""

from uuid import UUID

from fastapi import APIRouter, Depends, Query, status
from supabase import Client

from app.api.deps import get_audit_service, get_current_user, get_user_supabase
from app.schemas.auth import AuthenticatedUser
from app.schemas.financial import (
    FinancialRecordCreate,
    FinancialRecordListResponse,
    FinancialRecordResponse,
    FinancialRecordUpdate,
)
from app.services import financial_service
from app.services.audit_service import AuditService

router = APIRouter(prefix="/financial-records", tags=["financial-records"])


@router.post(
    "",
    response_model=FinancialRecordResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a financial record for an owned business",
)
async def create_financial_record_endpoint(
    payload: FinancialRecordCreate,
    current_user: AuthenticatedUser = Depends(get_current_user),
    user_client: Client = Depends(get_user_supabase),
    audit_service: AuditService = Depends(get_audit_service),
) -> FinancialRecordResponse:
    """Persist a new financial record for an authorized business."""
    created = financial_service.create_financial_record(
        user_client,
        audit_service,
        user=current_user,
        payload=payload,
    )
    return FinancialRecordResponse.model_validate(created)


@router.get(
    "",
    response_model=FinancialRecordListResponse,
    summary="List financial records for the authenticated user",
)
async def list_financial_records_endpoint(
    business_id: UUID | None = Query(default=None),
    limit: int = Query(default=50, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    current_user: AuthenticatedUser = Depends(get_current_user),
    user_client: Client = Depends(get_user_supabase),
    audit_service: AuditService = Depends(get_audit_service),
) -> FinancialRecordListResponse:
    """List financial records owned by the caller, optionally filtered by business_id."""
    rows = financial_service.list_financial_records(
        user_client,
        audit_service,
        user=current_user,
        business_id=business_id,
        limit=limit,
        offset=offset,
    )
    items = [FinancialRecordResponse.model_validate(row) for row in rows]
    return FinancialRecordListResponse(items=items, count=len(items))


@router.get(
    "/{record_id}",
    response_model=FinancialRecordResponse,
    summary="Retrieve a financial record by ID",
)
async def get_financial_record_endpoint(
    record_id: UUID,
    current_user: AuthenticatedUser = Depends(get_current_user),
    user_client: Client = Depends(get_user_supabase),
    audit_service: AuditService = Depends(get_audit_service),
) -> FinancialRecordResponse:
    """Retrieve a single owned financial record by UUID."""
    row = financial_service.get_financial_record_by_id(
        user_client,
        audit_service,
        user=current_user,
        record_id=record_id,
    )
    return FinancialRecordResponse.model_validate(row)


@router.patch(
    "/{record_id}",
    response_model=FinancialRecordResponse,
    summary="Update a financial record",
)
async def update_financial_record_endpoint(
    record_id: UUID,
    payload: FinancialRecordUpdate,
    current_user: AuthenticatedUser = Depends(get_current_user),
    user_client: Client = Depends(get_user_supabase),
    audit_service: AuditService = Depends(get_audit_service),
) -> FinancialRecordResponse:
    """Update an owned unverified financial record."""
    row = financial_service.update_financial_record(
        user_client,
        audit_service,
        user=current_user,
        record_id=record_id,
        payload=payload,
    )
    return FinancialRecordResponse.model_validate(row)
