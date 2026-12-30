"""Service adapter connecting the pure Financial Intelligence Engine to Supabase & audit logs."""

from typing import Any
from uuid import UUID

from supabase import Client

from app.core.exceptions import BadRequestError
from app.engines.assessment import run_financial_assessment
from app.engines.decimal_utils import ENGINE_VERSION
from app.engines.emi import calculate_emi
from app.schemas.auth import AuthenticatedUser
from app.schemas.financial_intelligence import (
    EMICalculationRequest,
    EMICalculationResponse,
    FinancialAssessmentRequest,
    FinancialAssessmentResponse,
)
from app.services import business_service
from app.services.audit_service import AuditService
from app.services.db_errors import raise_mapped_db_error

_FETCH_PAGE_SIZE = 100
_MAX_FETCH_RECORDS = 1000


def _list_all_business_financial_records(
    user_client: Client,
    *,
    user: AuthenticatedUser,
    business_id: UUID,
) -> tuple[list[dict[str, Any]], bool]:
    """Fetch owned financial records with deterministic ordering and truncation detection.

    Orders by ``(period_end DESC, id ASC)`` so page boundaries are stable when
    multiple records share the same ``period_end``. Probes one row past
    ``_MAX_FETCH_RECORDS`` to report truncation explicitly rather than silently.
    """
    records: list[dict[str, Any]] = []
    seen_ids: set[str] = set()
    offset = 0
    truncated = False

    while offset < _MAX_FETCH_RECORDS:
        page_size = min(_FETCH_PAGE_SIZE, _MAX_FETCH_RECORDS - offset)
        try:
            response = (
                user_client.table("financial_records")
                .select("*")
                .eq("user_id", str(user.user_id))
                .eq("business_id", str(business_id))
                .order("period_end", desc=True)
                .order("id", desc=False)
                .range(offset, offset + page_size - 1)
                .execute()
            )
        except Exception as exc:
            raise_mapped_db_error(exc, context="financial record")

        page = list(response.data or [])
        for row in page:
            row_id = str(row.get("id", ""))
            if row_id and row_id in seen_ids:
                continue
            if row_id:
                seen_ids.add(row_id)
            records.append(row)

        if len(page) < page_size:
            break
        offset += page_size

    if len(records) >= _MAX_FETCH_RECORDS:
        try:
            probe = (
                user_client.table("financial_records")
                .select("id")
                .eq("user_id", str(user.user_id))
                .eq("business_id", str(business_id))
                .order("period_end", desc=True)
                .order("id", desc=False)
                .range(_MAX_FETCH_RECORDS, _MAX_FETCH_RECORDS)
                .execute()
            )
        except Exception as exc:
            raise_mapped_db_error(exc, context="financial record")
        if probe.data:
            truncated = True

    return records, truncated


def compute_emi(payload: EMICalculationRequest) -> EMICalculationResponse:
    """Execute deterministic EMI calculation with full amortization reconciliation."""
    try:
        return calculate_emi(
            principal=payload.principal,
            annual_interest_rate_percent=payload.annual_interest_rate_percent,
            tenure_months=payload.tenure_months,
            include_schedule=payload.include_schedule,
        )
    except ValueError as exc:
        raise BadRequestError(str(exc)) from exc


def compute_financial_assessment(
    user_client: Client,
    audit_service: AuditService,
    *,
    user: AuthenticatedUser,
    payload: FinancialAssessmentRequest,
) -> FinancialAssessmentResponse:
    """Verify business ownership, load records under RLS, run engine, and audit safely."""
    # Enforce business ownership using existing service (raises 404/403 as appropriate).
    business_service.get_business_by_id(
        user_client,
        audit_service,
        user=user,
        business_id=payload.business_id,
    )

    stored_records, records_truncated = _list_all_business_financial_records(
        user_client,
        user=user,
        business_id=payload.business_id,
    )

    try:
        result = run_financial_assessment(
            payload,
            stored_records,
            records_truncated=records_truncated,
            record_fetch_limit=_MAX_FETCH_RECORDS,
        )
    except ValueError as exc:
        raise BadRequestError(str(exc)) from exc

    # Locked decision 9: Log sanitized metadata ONLY — never log monetary values or ratios.
    audit_service.record_event(
        actor_id=user.user_id,
        action="financial_assessment.computed",
        entity_type="financial_assessment",
        entity_id=payload.business_id,
        outcome="success",
        metadata={
            "business_id": str(payload.business_id),
            "currency": result.currency,
            "stored_record_count": result.data_summary.stored_record_count,
            "included_aggregation_record_count": result.data_summary.included_aggregation_record_count,
            "excluded_record_count": result.data_summary.excluded_record_count,
            "external_observation_count": result.data_summary.external_observation_count,
            "records_truncated": records_truncated,
            "aggregation_status": result.data_summary.aggregation_status,
            "debt_source": result.data_summary.debt_source,
            "has_proposed_loan": payload.proposed_loan is not None,
            "include_unverified": payload.include_unverified,
            "allow_indicative_proxy": payload.allow_indicative_proxy,
            "engine_version": ENGINE_VERSION,
            "foir_status": result.foir.status,
            "foir_basis_classification": result.foir.basis_classification,
            "dscr_status": result.dscr.status,
            "dscr_basis_classification": result.dscr.basis_classification,
            "dscr_adjustment_completeness": result.dscr.adjustment_completeness,
            "triangulation_status": result.triangulation.status,
            "comparable_group_count": result.triangulation.comparable_group_count,
        },
    )
    return result
