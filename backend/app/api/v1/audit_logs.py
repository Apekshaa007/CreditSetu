"""Read-only audit log endpoints for API v1."""

from fastapi import APIRouter, Depends, Query
from supabase import Client

from app.api.deps import get_current_user, get_user_supabase
from app.schemas.audit import AuditLogListResponse, AuditLogResponse
from app.schemas.auth import AuthenticatedUser
from app.services.audit_service import AuditService

router = APIRouter(prefix="/audit-logs", tags=["audit-logs"])


@router.get(
    "",
    response_model=AuditLogListResponse,
    summary="List audit logs for the authenticated user",
)
async def list_audit_logs_endpoint(
    limit: int = Query(default=50, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    current_user: AuthenticatedUser = Depends(get_current_user),
    user_client: Client = Depends(get_user_supabase),
) -> AuditLogListResponse:
    """List audit trail entries belonging to the authenticated user."""
    rows = AuditService.list_user_audit_logs(
        user_client,
        actor_id=current_user.user_id,
        limit=limit,
        offset=offset,
    )
    items = [AuditLogResponse.model_validate(row) for row in rows]
    return AuditLogListResponse(items=items, count=len(items))
