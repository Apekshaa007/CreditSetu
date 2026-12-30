"""Financial Intelligence Engine REST endpoints for API v1.

NOTE: Existing database constraint ``uq_financial_records_business_period``
prevents storing two DB rows with identical (business_id, period_start,
period_end, period_type) and different source_type values. Same-period
cross-source observations for triangulation may be passed via
``external_observations`` (always treated as unverified and excluded from
aggregation and debt calculations).
"""

from fastapi import APIRouter, Depends
from supabase import Client

from app.api.deps import get_audit_service, get_current_user, get_user_supabase
from app.schemas.auth import AuthenticatedUser
from app.schemas.financial_intelligence import (
    EMICalculationRequest,
    EMICalculationResponse,
    FinancialAssessmentRequest,
    FinancialAssessmentResponse,
)
from app.services import financial_intelligence_service
from app.services.audit_service import AuditService

router = APIRouter(prefix="/financial-intelligence", tags=["financial-intelligence"])


@router.post(
    "/emi",
    response_model=EMICalculationResponse,
    summary="Calculate schedule-reconciled reducing-balance EMI",
)
async def calculate_emi_endpoint(
    payload: EMICalculationRequest,
    _current_user: AuthenticatedUser = Depends(get_current_user),
) -> EMICalculationResponse:
    """Compute EMI and internally reconcile the full amortization schedule."""
    return financial_intelligence_service.compute_emi(payload)


@router.post(
    "/assessments",
    response_model=FinancialAssessmentResponse,
    summary="Run deterministic financial intelligence assessment",
)
async def run_financial_assessment_endpoint(
    payload: FinancialAssessmentRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
    user_client: Client = Depends(get_user_supabase),
    audit_service: AuditService = Depends(get_audit_service),
) -> FinancialAssessmentResponse:
    """Compute EMI, FOIR, DSCR, and cross-source triangulation for an owned business."""
    return financial_intelligence_service.compute_financial_assessment(
        user_client,
        audit_service,
        user=current_user,
        payload=payload,
    )
