"""Deterministic orchestrator combining EMI, FOIR, DSCR, and triangulation.

Produces NO credit scores, NO risk grades, and NO loan approval/eligibility verdicts.
"""

from typing import Any
from uuid import UUID

from app.engines.decimal_utils import (
    ENGINE_VERSION,
    ROUNDING_POLICY,
    WORKING_PRECISION,
    canonical_decimal_str,
    compute_input_fingerprint,
    quantize_money,
    require_decimal,
)
from app.engines.dscr import calculate_dscr
from app.engines.emi import calculate_emi
from app.engines.foir import calculate_foir
from app.engines.period_utils import prepare_aggregation_data
from app.engines.triangulation import run_triangulation
from app.schemas.financial_intelligence import (
    AssessmentDataSummary,
    DebtSource,
    EMICalculationResponse,
    FinancialAssessmentRequest,
    FinancialAssessmentResponse,
    ReproducibilityMeta,
)


def run_financial_assessment(
    request: FinancialAssessmentRequest,
    stored_records: list[dict[str, Any]],
    *,
    records_truncated: bool = False,
    record_fetch_limit: int | None = None,
) -> FinancialAssessmentResponse:
    """Execute a full deterministic financial assessment from stored records + request."""
    prep = prepare_aggregation_data(
        stored_records,
        period_start=request.period_start,
        period_end=request.period_end,
        include_unverified=request.include_unverified,
    )

    warnings: list[str] = list(prep.warnings)
    flags: list[str] = list(prep.flags)
    assumptions: list[str] = [
        "No credit scores, risk tiers, or loan eligibility decisions are produced by the Financial Intelligence Engine.",
        "Stored financial_records are isolated from external_observations; external observations never contribute debt or aggregation values.",
        "Debt-service precedence is identical for FOIR and DSCR: explicit_existing_monthly_debt -> latest valid stored record -> unavailable/conflict.",
    ]

    # Step 1: EMI (stateless; unaffected by stored-record overlaps).
    emi_result: EMICalculationResponse | None = None
    proposed_emi_amount = None
    if request.proposed_loan is not None:
        emi_result = calculate_emi(
            principal=request.proposed_loan.principal,
            annual_interest_rate_percent=request.proposed_loan.annual_interest_rate_percent,
            tenure_months=request.proposed_loan.tenure_months,
            include_schedule=request.proposed_loan.include_schedule,
        )
        proposed_emi_amount = emi_result.scheduled_monthly_emi

    # Step 2: Consistent debt-service precedence for FOIR and DSCR.
    debt_source: DebtSource
    debt_record_id: UUID | None = None
    existing_debt = None
    if request.explicit_existing_monthly_debt is not None:
        debt_source = "explicit_override"
        existing_debt = quantize_money(
            require_decimal(
                request.explicit_existing_monthly_debt,
                field_name="explicit_existing_monthly_debt",
                allow_negative=False,
            )
        )
        warnings.append(
            "Existing monthly debt uses caller-provided explicit override; value is not independently verified."
        )
    elif prep.status == "conflict_overlapping_periods":
        debt_source = "conflict_overlapping_periods"
    elif prep.debt_source == "latest_stored_record" and prep.latest_existing_monthly_debt is not None:
        debt_source = "latest_stored_record"
        debt_record_id = prep.debt_source_record_id
        existing_debt = prep.latest_existing_monthly_debt
    else:
        debt_source = "unavailable"

    stored_conflict = prep.status in {"conflict_overlapping_periods", "mixed_currency"}

    # Step 3: FOIR.
    foir_result = calculate_foir(
        existing_monthly_obligations=existing_debt,
        debt_source=debt_source,
        debt_source_record_id=debt_record_id,
        proposed_monthly_emi=proposed_emi_amount,
        other_fixed_monthly_obligations=request.other_fixed_monthly_obligations,
        explicit_monthly_income=request.explicit_monthly_income,
        stored_monthly_net_profit=prep.monthly_net_profit,
        stored_all_have_net_profit=prep.all_have_net_profit,
        stored_monthly_operating_surplus=prep.monthly_operating_surplus,
        stored_aggregation_conflict=stored_conflict,
        income_basis=request.income_basis,
        stored_has_unverified=prep.has_unverified_records,
    )

    # Step 4: DSCR.
    dscr_result = calculate_dscr(
        existing_monthly_debt_service=existing_debt,
        debt_source=debt_source,
        debt_source_record_id=debt_record_id,
        proposed_monthly_emi=proposed_emi_amount,
        explicit_cads=request.explicit_cads,
        cads_adjustments=request.cads_adjustments,
        stored_monthly_net_profit=prep.monthly_net_profit,
        stored_all_have_net_profit=prep.all_have_net_profit,
        stored_monthly_operating_surplus=prep.monthly_operating_surplus,
        stored_aggregation_conflict=stored_conflict,
        cads_basis=request.cads_basis,
        allow_indicative_proxy=request.allow_indicative_proxy,
        period_basis=request.dscr_period_basis,
        stored_has_unverified=prep.has_unverified_records,
    )

    # Step 5: Triangulation (cross-source overlaps are ALLOWED even when aggregation conflicts).
    triangulation_result = run_triangulation(
        stored_records=prep.triangulation_candidates,
        external_observations=request.external_observations,
        expected_currency=prep.currency,
        max_variance_percent=request.max_variance_percent,
    )

    if foir_result.is_proxy:
        flags.append("foir_proxy_basis")
    if dscr_result.is_proxy:
        flags.append("dscr_proxy_basis")
    if dscr_result.adjustment_completeness == "incomplete":
        flags.append("dscr_incomplete_adjustments")
    if triangulation_result.status != "computed":
        flags.append("triangulation_unavailable")
    if records_truncated:
        flags.append("stored_records_truncated")
        warnings.append(
            f"Stored financial records exceeded the assessment fetch limit ({record_fetch_limit}); "
            "results are computed on a truncated subset and may be incomplete."
        )
    if request.external_observations:
        flags.append("contains_unverified_external_observations")

    # Deduplicate flags while preserving deterministic order.
    dedup_flags = list(dict.fromkeys(flags))

    data_summary = AssessmentDataSummary(
        stored_record_count=prep.stored_record_count,
        included_aggregation_record_count=len(prep.included_records),
        excluded_record_count=prep.excluded_record_count,
        external_observation_count=len(request.external_observations),
        records_truncated=records_truncated,
        record_fetch_limit=record_fetch_limit if records_truncated else None,
        aggregation_status=prep.status,
        currency=prep.currency,
        covered_months_total=prep.covered_months_total,
        missing_net_profit_count=prep.missing_net_profit_count,
        has_unverified_records=prep.has_unverified_records,
        has_custom_period=prep.has_custom_period,
        debt_source=debt_source,
        debt_source_record_id=debt_record_id,
        debt_values_differ_across_history=prep.debt_values_differ_across_history,
        overlapping_period_conflicts=prep.conflicts,
        source_counts=prep.source_counts,
        verification_status_counts=prep.verification_status_counts,
    )

    canonical_stored = sorted(
        [
            {
                "id": str(r.get("id", "")),
                "period_start": str(r.get("period_start", "")),
                "period_end": str(r.get("period_end", "")),
                "period_type": str(r.get("period_type", "")),
                "currency": str(r.get("currency", "INR")).upper(),
                "source_type": str(r.get("source_type", "")),
                "verification_status": str(r.get("verification_status", "")),
                "updated_at": str(r.get("updated_at", "")),
            }
            for r in stored_records
        ],
        key=lambda item: (item["period_start"], item["period_end"], item["id"]),
    )

    fingerprint = compute_input_fingerprint(
        {
            "module": "assessment",
            "engine_version": ENGINE_VERSION,
            "business_id": str(request.business_id),
            "period_start": request.period_start.isoformat() if request.period_start else None,
            "period_end": request.period_end.isoformat() if request.period_end else None,
            "include_unverified": request.include_unverified,
            "dscr_period_basis": request.dscr_period_basis,
            "allow_indicative_proxy": request.allow_indicative_proxy,
            "explicit_existing_monthly_debt": canonical_decimal_str(
                request.explicit_existing_monthly_debt
            ),
            "other_fixed_monthly_obligations": canonical_decimal_str(
                request.other_fixed_monthly_obligations
            ),
            "max_variance_percent": canonical_decimal_str(request.max_variance_percent),
            "records_truncated": records_truncated,
            "record_fetch_limit": record_fetch_limit if records_truncated else None,
            "stored_records_snapshot": canonical_stored,
            "emi_fp": emi_result.reproducibility.input_fingerprint if emi_result else None,
            "foir_fp": foir_result.reproducibility.input_fingerprint,
            "dscr_fp": dscr_result.reproducibility.input_fingerprint,
            "triangulation_fp": triangulation_result.reproducibility.input_fingerprint,
        }
    )

    return FinancialAssessmentResponse(
        business_id=request.business_id,
        currency=prep.currency,
        data_summary=data_summary,
        emi=emi_result,
        foir=foir_result,
        dscr=dscr_result,
        triangulation=triangulation_result,
        data_quality_flags=dedup_flags,
        warnings=warnings,
        assumptions=assumptions,
        reproducibility=ReproducibilityMeta(
            engine_version=ENGINE_VERSION,
            rounding_policy=ROUNDING_POLICY,
            working_precision=WORKING_PRECISION,
            input_fingerprint=fingerprint,
        ),
    )
