"""Business profile REST endpoints for API v1."""

from uuid import UUID

from fastapi import APIRouter, Depends, Query, status
from supabase import Client

from app.api.deps import get_audit_service, get_current_user, get_user_supabase
from app.schemas.auth import AuthenticatedUser
from app.schemas.business import (
    BusinessCreate,
    BusinessListResponse,
    BusinessResponse,
    BusinessUpdate,
)
from app.services import business_service
from app.services.audit_service import AuditService

router = APIRouter(prefix="/businesses", tags=["businesses"])


@router.post(
    "",
    response_model=BusinessResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a business profile",
)
async def create_business_endpoint(
    payload: BusinessCreate,
    current_user: AuthenticatedUser = Depends(get_current_user),
    user_client: Client = Depends(get_user_supabase),
    audit_service: AuditService = Depends(get_audit_service),
) -> BusinessResponse:
    """Create a new business profile owned by the authenticated user."""
    created = business_service.create_business(
        user_client,
        audit_service,
        user=current_user,
        payload=payload,
    )
    return BusinessResponse.model_validate(created)


@router.get(
    "",
    response_model=BusinessListResponse,
    summary="List businesses owned by the authenticated user",
)
async def list_businesses_endpoint(
    limit: int = Query(default=50, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    current_user: AuthenticatedUser = Depends(get_current_user),
    user_client: Client = Depends(get_user_supabase),
) -> BusinessListResponse:
    """List business profiles accessible to the authenticated user."""
    rows = business_service.list_businesses(
        user_client,
        user=current_user,
        limit=limit,
        offset=offset,
    )
    items = [BusinessResponse.model_validate(row) for row in rows]
    return BusinessListResponse(items=items, count=len(items))


@router.get(
    "/me",
    response_model=BusinessResponse,
    summary="Retrieve the authenticated user's primary business profile",
)
async def get_my_business_endpoint(
    current_user: AuthenticatedUser = Depends(get_current_user),
    user_client: Client = Depends(get_user_supabase),
) -> BusinessResponse:
    """Retrieve the authenticated user's primary business profile."""
    row = business_service.get_my_business(user_client, user=current_user)
    return BusinessResponse.model_validate(row)


@router.get(
    "/{business_id}",
    response_model=BusinessResponse,
    summary="Retrieve a business profile by ID",
)
async def get_business_endpoint(
    business_id: UUID,
    current_user: AuthenticatedUser = Depends(get_current_user),
    user_client: Client = Depends(get_user_supabase),
    audit_service: AuditService = Depends(get_audit_service),
) -> BusinessResponse:
    """Retrieve an owned business profile by its UUID."""
    row = business_service.get_business_by_id(
        user_client,
        audit_service,
        user=current_user,
        business_id=business_id,
    )
    return BusinessResponse.model_validate(row)


@router.patch(
    "/{business_id}",
    response_model=BusinessResponse,
    summary="Update a business profile",
)
async def update_business_endpoint(
    business_id: UUID,
    payload: BusinessUpdate,
    current_user: AuthenticatedUser = Depends(get_current_user),
    user_client: Client = Depends(get_user_supabase),
    audit_service: AuditService = Depends(get_audit_service),
) -> BusinessResponse:
    """Update an owned business profile."""
    row = business_service.update_business(
        user_client,
        audit_service,
        user=current_user,
        business_id=business_id,
        payload=payload,
    )
    return BusinessResponse.model_validate(row)
