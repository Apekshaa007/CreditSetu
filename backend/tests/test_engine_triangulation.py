"""Unit tests for strict cross-source cash-flow triangulation and comparability rules."""

from datetime import date
from decimal import Decimal

from app.engines.period_utils import normalize_stored_record
from app.engines.triangulation import run_triangulation
from app.schemas.financial_intelligence import ExternalFinancialObservationInput


def _stored(
    rec_id: str,
    *,
    start: str,
    end: str,
    period_type: str = "monthly",
    source: str = "bank_statement",
    revenue: str = "100000.00",
    expenses: str = "60000.00",
    net_profit: str | None = "40000.00",
    currency: str = "INR",
    verification_status: str = "verified",
):
    rec, _ = normalize_stored_record(
        {
            "id": rec_id,
            "business_id": "biz-1",
            "period_start": start,
            "period_end": end,
            "period_type": period_type,
            "currency": currency,
            "revenue": revenue,
            "expenses": expenses,
            "net_profit": net_profit,
            "existing_monthly_debt": "5000.00",
            "source_type": source,
            "verification_status": verification_status,
        }
    )
    return rec


def test_exact_period_match_computes_variance_and_keeps_flag_null_without_threshold() -> None:
    stored = [_stored("r1", start="2026-04-01", end="2026-04-30", source="bank_statement", revenue="100000.00")]
    external = [
        ExternalFinancialObservationInput(
            source_type="self_declared",
            period_start=date(2026, 4, 1),
            period_end=date(2026, 4, 30),
            period_type="monthly",
            currency="INR",
            revenue=Decimal("80000.00"),
            expenses=Decimal("50000.00"),
        )
    ]
    res = run_triangulation(stored, external)
    assert res.status == "computed"
    assert res.comparable_group_count == 1
    assert res.independent_source_count == 2
    assert res.discrepancy_flag is None
    assert res.threshold_applied_percent is None

    pc = res.period_comparisons[0]
    assert pc.comparability_mode == "exact_period"
    assert pc.revenue_comparison is not None
    assert pc.revenue_comparison.min_value == Decimal("80000.00")
    assert pc.revenue_comparison.max_value == Decimal("100000.00")
    assert pc.revenue_comparison.absolute_spread == Decimal("20000.00")
    assert pc.revenue_comparison.variance_percent == Decimal("20.00")
    assert pc.revenue_comparison.reference_source == "bank_statement"

    ext_summary = next(
        o for o in pc.revenue_comparison.observations if o.origin == "external_observation"
    )
    assert ext_summary.verification_status == "unverified"
    assert ext_summary.is_verified_stored_record is False


def test_caller_threshold_controls_discrepancy_flag() -> None:
    stored = [_stored("r1", start="2026-04-01", end="2026-04-30", source="bank_statement", revenue="100000.00")]
    external = [
        ExternalFinancialObservationInput(
            source_type="upi_ledger",
            period_start=date(2026, 4, 1),
            period_end=date(2026, 4, 30),
            period_type="monthly",
            revenue=Decimal("85000.00"),
        )
    ]
    flagged = run_triangulation(stored, external, max_variance_percent=Decimal("10.00"))
    assert flagged.discrepancy_flag is True
    assert flagged.threshold_applied_percent == Decimal("10.00")

    ok = run_triangulation(stored, external, max_variance_percent=Decimal("20.00"))
    assert ok.discrepancy_flag is False


def test_contiguous_monthly_records_compose_to_match_quarterly_source() -> None:
    stored = [
        _stored("m1", start="2026-01-01", end="2026-01-31", source="upi_ledger", revenue="30000.00"),
        _stored("m2", start="2026-02-01", end="2026-02-28", source="upi_ledger", revenue="35000.00"),
        _stored("m3", start="2026-03-01", end="2026-03-31", source="upi_ledger", revenue="35000.00"),
    ]
    external = [
        ExternalFinancialObservationInput(
            source_type="gst_return",
            period_start=date(2026, 1, 1),
            period_end=date(2026, 3, 31),
            period_type="quarterly",
            revenue=Decimal("100000.00"),
        )
    ]
    res = run_triangulation(stored, external)
    assert res.status == "computed"
    assert res.comparable_group_count == 1
    pc = res.period_comparisons[0]
    assert pc.comparability_mode == "composite_contiguous_period"
    assert pc.revenue_comparison is not None
    assert pc.revenue_comparison.variance_percent == Decimal("0.00")
    assert res.non_comparable_observations == []


def test_non_comparable_periods_and_currency_mismatch_are_tracked_not_mixed() -> None:
    stored = [
        _stored("m-apr", start="2026-04-01", end="2026-04-30", period_type="monthly", source="bank_statement", revenue="50000.00"),
    ]
    external = [
        ExternalFinancialObservationInput(
            source_type="gst_return",
            period_start=date(2025, 4, 1),
            period_end=date(2026, 3, 31),
            period_type="annual",
            revenue=Decimal("600000.00"),
        ),
        ExternalFinancialObservationInput(
            source_type="upi_ledger",
            period_start=date(2026, 4, 1),
            period_end=date(2026, 4, 30),
            period_type="monthly",
            currency="USD",
            revenue=Decimal("600.00"),
        ),
    ]
    res = run_triangulation(stored, external, expected_currency="INR")
    assert res.status == "insufficient_data"
    assert res.comparable_group_count == 0
    reasons = {nc.reason for nc in res.non_comparable_observations}
    assert "currency_mismatch" in reasons
    assert "no_matching_cross_source_period" in reasons


def test_partial_overlap_is_marked_period_coverage_mismatch() -> None:
    stored = [
        _stored("m-apr", start="2026-04-01", end="2026-04-30", period_type="monthly", source="bank_statement", revenue="50000.00"),
    ]
    external = [
        ExternalFinancialObservationInput(
            source_type="gst_return",
            period_start=date(2026, 4, 15),
            period_end=date(2026, 5, 15),
            period_type="custom",
            revenue=Decimal("52000.00"),
        )
    ]
    res = run_triangulation(stored, external)
    assert res.status == "insufficient_data"
    assert all(nc.reason == "period_coverage_mismatch" for nc in res.non_comparable_observations)


def test_all_zero_revenue_does_not_divide_by_zero() -> None:
    stored = [_stored("r1", start="2026-04-01", end="2026-04-30", source="bank_statement", revenue="0.00")]
    external = [
        ExternalFinancialObservationInput(
            source_type="self_declared",
            period_start=date(2026, 4, 1),
            period_end=date(2026, 4, 30),
            period_type="monthly",
            revenue=Decimal("0.00"),
        )
    ]
    res = run_triangulation(stored, external)
    assert res.status == "computed"
    assert res.period_comparisons[0].revenue_comparison is not None
    assert res.period_comparisons[0].revenue_comparison.variance_percent == Decimal("0.00")


def test_same_source_duplicates_do_not_triangulate() -> None:
    stored = [_stored("r1", start="2026-04-01", end="2026-04-30", source="self_declared", revenue="50000.00")]
    external = [
        ExternalFinancialObservationInput(
            source_type="self_declared",
            period_start=date(2026, 4, 1),
            period_end=date(2026, 4, 30),
            period_type="monthly",
            revenue=Decimal("55000.00"),
        )
    ]
    res = run_triangulation(stored, external)
    assert res.status == "insufficient_data"
    assert res.independent_source_count == 0
    assert all(nc.reason == "same_source_only" for nc in res.non_comparable_observations)


def test_duplicate_subperiod_prevents_composite_double_counting() -> None:
    stored = [
        _stored("m1a", start="2026-01-01", end="2026-01-31", source="upi_ledger", revenue="30000.00"),
        _stored("m1b", start="2026-01-01", end="2026-01-31", source="upi_ledger", revenue="30000.00"),
        _stored("m2", start="2026-02-01", end="2026-02-28", source="upi_ledger", revenue="35000.00"),
        _stored("m3", start="2026-03-01", end="2026-03-31", source="upi_ledger", revenue="35000.00"),
    ]
    external = [
        ExternalFinancialObservationInput(
            source_type="gst_return",
            period_start=date(2026, 1, 1),
            period_end=date(2026, 3, 31),
            period_type="quarterly",
            revenue=Decimal("100000.00"),
        )
    ]
    res = run_triangulation(stored, external)
    assert res.status == "insufficient_data"
    assert res.comparable_group_count == 0


def test_triangulation_fingerprint_reflects_verification_status() -> None:
    unverified = [_stored("r1", start="2026-04-01", end="2026-04-30", verification_status="unverified")]
    verified = [_stored("r1", start="2026-04-01", end="2026-04-30", verification_status="verified")]
    r1 = run_triangulation(unverified)
    r2 = run_triangulation(verified)
    assert r1.reproducibility.input_fingerprint != r2.reproducibility.input_fingerprint
