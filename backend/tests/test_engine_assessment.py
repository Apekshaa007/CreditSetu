"""Unit tests for the Financial Intelligence assessment orchestrator."""

from datetime import date
from decimal import Decimal
from uuid import uuid4

from app.engines.assessment import run_financial_assessment
from app.schemas.financial_intelligence import (
    EMICalculationRequest,
    ExternalFinancialObservationInput,
    FinancialAssessmentRequest,
)


def _rec(
    *,
    start: str,
    end: str,
    period_type: str = "monthly",
    revenue: str = "100000.00",
    expenses: str = "60000.00",
    net_profit: str | None = "40000.00",
    debt: str = "5000.00",
    source: str = "bank_statement",
    status: str = "verified",
    currency: str = "INR",
    updated_at: str = "2026-05-01T10:00:00+00:00",
    rec_id: str | None = None,
) -> dict:
    return {
        "id": rec_id or str(uuid4()),
        "business_id": str(uuid4()),
        "period_start": start,
        "period_end": end,
        "period_type": period_type,
        "currency": currency,
        "revenue": revenue,
        "expenses": expenses,
        "net_profit": net_profit,
        "existing_monthly_debt": debt,
        "source_type": source,
        "verification_status": status,
        "updated_at": updated_at,
    }


def test_latest_monthly_debt_is_selected_never_summed() -> None:
    biz_id = uuid4()
    records = [
        _rec(start="2026-01-01", end="2026-01-31", debt="4000.00"),
        _rec(start="2026-02-01", end="2026-02-28", debt="6000.00"),
        _rec(start="2026-03-01", end="2026-03-31", debt="7500.00"),
    ]
    req = FinancialAssessmentRequest(
        business_id=biz_id,
        explicit_monthly_income=Decimal("50000.00"),
        explicit_cads=Decimal("22500.00"),
    )
    res = run_financial_assessment(req, records)
    assert res.data_summary.debt_source == "latest_stored_record"
    assert res.data_summary.debt_values_differ_across_history is True
    assert res.foir.existing_monthly_obligations == Decimal("7500.00")
    assert res.dscr.existing_debt_service == Decimal("7500.00")
    assert res.foir.foir_ratio == Decimal("0.1500")
    assert res.dscr.dscr_ratio == Decimal("3.0000")


def test_explicit_debt_override_takes_precedence_even_with_overlapping_records() -> None:
    biz_id = uuid4()
    records = [
        _rec(start="2026-01-01", end="2026-03-31", period_type="quarterly", source="gst_return", revenue="300000.00"),
        _rec(start="2026-02-01", end="2026-02-28", period_type="monthly", source="bank_statement", revenue="100000.00"),
    ]
    req = FinancialAssessmentRequest(
        business_id=biz_id,
        explicit_existing_monthly_debt=Decimal("8000.00"),
        explicit_monthly_income=Decimal("40000.00"),
        explicit_cads=Decimal("24000.00"),
        proposed_loan=EMICalculationRequest(
            principal=Decimal("100000.00"),
            annual_interest_rate_percent=Decimal("12"),
            tenure_months=12,
        ),
    )
    res = run_financial_assessment(req, records)
    assert res.data_summary.aggregation_status == "conflict_overlapping_periods"
    assert len(res.data_summary.overlapping_period_conflicts) == 1
    assert res.data_summary.debt_source == "explicit_override"
    assert res.emi is not None and res.emi.status == "computed"
    assert res.foir.status == "computed"
    assert res.foir.basis_classification == "explicit"
    assert res.dscr.status == "computed"
    assert res.dscr.basis_classification == "explicit"


def test_overlapping_stored_records_reject_aggregation_but_allow_cross_source_triangulation() -> None:
    biz_id = uuid4()
    records = [
        _rec(start="2026-04-01", end="2026-04-30", period_type="monthly", source="bank_statement", revenue="100000.00"),
        _rec(start="2026-04-01", end="2026-06-30", period_type="quarterly", source="gst_return", revenue="300000.00"),
    ]
    ext = [
        ExternalFinancialObservationInput(
            source_type="self_declared",
            period_start=date(2026, 4, 1),
            period_end=date(2026, 4, 30),
            period_type="monthly",
            revenue=Decimal("95000.00"),
        )
    ]
    req = FinancialAssessmentRequest(
        business_id=biz_id,
        external_observations=ext,
    )
    res = run_financial_assessment(req, records)
    assert res.data_summary.aggregation_status == "conflict_overlapping_periods"
    assert res.data_summary.stored_record_count == 2
    assert res.data_summary.external_observation_count == 1
    assert res.foir.status == "invalid_input"
    assert res.dscr.status == "invalid_input"
    assert res.triangulation.status == "computed"
    assert res.triangulation.comparable_group_count == 1
    assert "contains_unverified_external_observations" in res.data_quality_flags


def test_custom_period_uses_30_4375_approximation_with_warning() -> None:
    biz_id = uuid4()
    records = [
        _rec(
            start="2026-04-01",
            end="2026-04-20",
            period_type="custom",
            revenue="20000.00",
            expenses="10000.00",
            net_profit="10000.00",
            debt="1000.00",
        )
    ]
    res = run_financial_assessment(FinancialAssessmentRequest(business_id=biz_id), records)
    assert res.data_summary.has_custom_period is True
    assert "custom_period_approximation" in res.data_quality_flags
    assert any("30.4375" in w for w in res.warnings)


def test_zero_records_returns_insufficient_data_while_still_computing_emi() -> None:
    biz_id = uuid4()
    req = FinancialAssessmentRequest(
        business_id=biz_id,
        proposed_loan=EMICalculationRequest(
            principal=Decimal("100000.00"),
            annual_interest_rate_percent=Decimal("12"),
            tenure_months=12,
        ),
    )
    res = run_financial_assessment(req, [])
    assert res.data_summary.aggregation_status == "no_records"
    assert res.emi is not None and res.emi.status == "computed"
    assert res.foir.status == "insufficient_data"
    assert res.dscr.status == "insufficient_data"
    assert res.triangulation.status == "insufficient_data"


def test_mixed_currency_blocks_aggregation() -> None:
    biz_id = uuid4()
    records = [
        _rec(start="2026-01-01", end="2026-01-31", currency="INR"),
        _rec(start="2026-02-01", end="2026-02-28", currency="USD"),
    ]
    res = run_financial_assessment(FinancialAssessmentRequest(business_id=biz_id), records)
    assert res.data_summary.aggregation_status == "mixed_currency"
    assert "mixed_currency" in res.data_quality_flags
    assert res.foir.status == "invalid_input"
    assert res.dscr.status == "invalid_input"


def test_partial_net_profit_does_not_silently_use_operating_surplus() -> None:
    biz_id = uuid4()
    records = [
        _rec(start="2026-01-01", end="2026-01-31", net_profit="20000.00"),
        _rec(start="2026-02-01", end="2026-02-28", net_profit=None),
    ]
    res = run_financial_assessment(FinancialAssessmentRequest(business_id=biz_id), records)
    assert res.data_summary.missing_net_profit_count == 1
    assert res.foir.status == "insufficient_data"
    assert res.dscr.status == "insufficient_data"


def test_assessment_fingerprint_is_deterministic_regardless_of_record_order() -> None:
    biz_id = uuid4()
    r1 = _rec(start="2026-01-01", end="2026-01-31", rec_id=str(uuid4()))
    r2 = _rec(start="2026-02-01", end="2026-02-28", rec_id=str(uuid4()))
    req = FinancialAssessmentRequest(
        business_id=biz_id,
        explicit_monthly_income=Decimal("50000.00"),
    )
    a = run_financial_assessment(req, [r1, r2])
    b = run_financial_assessment(req, [r2, r1])
    assert a.reproducibility.input_fingerprint == b.reproducibility.input_fingerprint
