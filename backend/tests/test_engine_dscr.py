"""Unit tests for deterministic DSCR calculation, adjustment completeness, and proxies."""

from decimal import Decimal

from app.engines.dscr import calculate_dscr
from app.schemas.financial_intelligence import CADSAdjustmentsInput


def test_explicit_cads_is_classified_explicit_not_verified() -> None:
    res = calculate_dscr(
        existing_monthly_debt_service="10000.00",
        proposed_monthly_emi="10000.00",
        explicit_cads="30000.00",
    )
    assert res.status == "computed"
    assert res.basis_used == "explicit_cads"
    assert res.basis_classification == "explicit"
    assert res.is_verified is False
    assert res.is_proxy is False
    assert res.indicative_only is False
    assert res.cads == Decimal("30000.00")
    assert res.dscr_ratio == Decimal("1.5000")
    assert res.current_dscr_ratio == Decimal("3.0000")
    assert res.indicative_dscr_ratio is None


def test_complete_structured_adjustments_distinguishes_confirmed_zeros() -> None:
    adj = CADSAdjustmentsInput(
        base_net_profit=Decimal("25000.00"),
        depreciation_amortization=Decimal("5000.00"),
        interest_expense=Decimal("2000.00"),
        taxes=Decimal("3000.00"),
        capex=Decimal("0.00"),  # confirmed zero
        working_capital_change=Decimal("-1000.00"),  # inflow added
        owner_drawings=Decimal("0.00"),  # confirmed zero
    )
    res = calculate_dscr(
        existing_monthly_debt_service="10000.00",
        proposed_monthly_emi="10000.00",
        cads_adjustments=adj,
    )
    # 25000 + 5000 + 2000 - 3000 - 0 - (-1000) - 0 = 30000
    assert res.status == "computed"
    assert res.basis_classification == "adjusted"
    assert res.adjustment_completeness == "complete"
    assert res.indicative_only is False
    assert res.cads == Decimal("30000.00")
    assert res.dscr_ratio == Decimal("1.5000")
    assert res.indicative_dscr_ratio is None
    assert res.adjustment_breakdown is not None
    assert res.adjustment_breakdown.missing_adjustment_fields == []
    assert len(res.adjustment_breakdown.provided_adjustment_fields) == 6
    assert res.adjustment_breakdown.capex == Decimal("0.00")


def test_incomplete_structured_adjustments_are_marked_incomplete_and_indicative() -> None:
    adj = CADSAdjustmentsInput(
        base_net_profit=Decimal("30000.00"),
        depreciation_amortization=Decimal("2000.00"),
        capex=Decimal("0.00"),  # confirmed zero; taxes/interest/wc/drawings omitted (None)
    )
    res = calculate_dscr(
        existing_monthly_debt_service="10000.00",
        proposed_monthly_emi="10000.00",
        cads_adjustments=adj,
    )
    assert res.status == "computed"
    assert res.basis_classification == "adjusted"
    assert res.adjustment_completeness == "incomplete"
    assert res.indicative_only is True
    assert res.cads is None
    assert res.dscr_ratio is None
    assert res.indicative_cads == Decimal("32000.00")
    assert res.indicative_dscr_ratio == Decimal("1.6000")
    assert res.adjustment_breakdown is not None
    assert res.adjustment_breakdown.taxes is None
    assert res.adjustment_breakdown.capex == Decimal("0.00")
    assert set(res.adjustment_breakdown.missing_adjustment_fields) == {
        "interest_expense",
        "taxes",
        "working_capital_change",
        "owner_drawings",
    }
    assert any("incomplete" in w.lower() for w in res.warnings)


def test_default_without_explicit_or_adjustments_returns_insufficient_data() -> None:
    res = calculate_dscr(
        existing_monthly_debt_service="10000.00",
        stored_monthly_net_profit="30000.00",
        stored_all_have_net_profit=True,
        debt_source="latest_stored_record",
    )
    assert res.status == "insufficient_data"
    assert res.basis_classification == "unavailable"
    assert res.dscr_ratio is None
    assert res.indicative_dscr_ratio is None


def test_opt_in_proxy_dscr_populates_only_indicative_fields() -> None:
    res = calculate_dscr(
        existing_monthly_debt_service="10000.00",
        proposed_monthly_emi="10000.00",
        stored_monthly_net_profit="25000.00",
        stored_all_have_net_profit=True,
        allow_indicative_proxy=True,
        debt_source="latest_stored_record",
    )
    assert res.status == "computed"
    assert res.basis_used == "reported_net_profit_proxy"
    assert res.basis_classification == "proxy"
    assert res.is_proxy is True
    assert res.indicative_only is True
    assert res.cads is None
    assert res.dscr_ratio is None
    assert res.indicative_cads == Decimal("25000.00")
    assert res.indicative_dscr_ratio == Decimal("1.2500")


def test_negative_cads_produces_negative_dscr_with_warning() -> None:
    res = calculate_dscr(
        existing_monthly_debt_service="10000.00",
        explicit_cads="-4500.00",
    )
    assert res.status == "computed"
    assert res.cads == Decimal("-4500.00")
    assert res.dscr_ratio == Decimal("-0.4500")
    assert any("negative" in w.lower() for w in res.warnings)


def test_zero_debt_service_returns_not_applicable() -> None:
    res = calculate_dscr(
        existing_monthly_debt_service="0.00",
        explicit_cads="30000.00",
    )
    assert res.status == "not_applicable"
    assert res.dscr_ratio is None


def test_annual_period_basis_scales_consistently() -> None:
    monthly = calculate_dscr(
        existing_monthly_debt_service="10000.00",
        proposed_monthly_emi="5000.00",
        explicit_cads="22500.00",
        period_basis="monthly",
    )
    annual = calculate_dscr(
        existing_monthly_debt_service="10000.00",
        proposed_monthly_emi="5000.00",
        explicit_cads="22500.00",
        period_basis="annual",
    )
    assert annual.cads == Decimal("270000.00")
    assert annual.total_debt_service == Decimal("180000.00")
    assert annual.dscr_ratio == monthly.dscr_ratio == Decimal("1.5000")
