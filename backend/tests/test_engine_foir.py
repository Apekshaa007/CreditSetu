"""Unit tests for deterministic FOIR calculation and strict basis separation."""

from decimal import Decimal

from app.engines.foir import calculate_foir


def test_explicit_income_is_classified_explicit_not_verified() -> None:
    res = calculate_foir(
        existing_monthly_obligations="5000.00",
        proposed_monthly_emi="10000.00",
        other_fixed_monthly_obligations="2500.00",
        explicit_monthly_income="50000.00",
    )
    assert res.status == "computed"
    assert res.basis_used == "explicit_monthly_income"
    assert res.basis_classification == "explicit"
    assert res.is_proxy is False
    assert res.is_verified is False
    assert res.indicative_only is False
    assert res.total_fixed_obligations == Decimal("17500.00")
    assert res.foir_ratio == Decimal("0.3500")
    assert res.foir_percent == Decimal("35.00")
    assert res.current_foir_ratio == Decimal("0.1500")
    assert res.current_foir_percent == Decimal("15.00")
    assert res.indicative_foir_ratio is None
    assert res.indicative_foir_percent is None


def test_reported_net_profit_is_proxy_and_isolated_to_indicative_fields() -> None:
    res = calculate_foir(
        existing_monthly_obligations="6000.00",
        proposed_monthly_emi="4000.00",
        stored_monthly_net_profit="40000.00",
        stored_all_have_net_profit=True,
        stored_monthly_operating_surplus="45000.00",
        debt_source="latest_stored_record",
    )
    assert res.status == "computed"
    assert res.basis_used == "reported_net_profit"
    assert res.basis_classification == "proxy"
    assert res.is_proxy is True
    assert res.indicative_only is True
    assert res.foir_ratio is None
    assert res.foir_percent is None
    assert res.indicative_foir_ratio == Decimal("0.2500")
    assert res.indicative_foir_percent == Decimal("25.00")
    assert any("proxy" in w.lower() for w in res.warnings)


def test_operating_surplus_is_never_silently_used_as_income() -> None:
    res = calculate_foir(
        existing_monthly_obligations="5000.00",
        stored_monthly_net_profit=None,
        stored_all_have_net_profit=False,
        stored_monthly_operating_surplus="45000.00",
        debt_source="latest_stored_record",
    )
    assert res.status == "insufficient_data"
    assert res.basis_used is None
    assert res.basis_classification == "unavailable"
    assert res.foir_ratio is None
    assert res.indicative_foir_ratio is None


def test_opt_in_operating_surplus_is_clearly_labeled_proxy() -> None:
    res = calculate_foir(
        existing_monthly_obligations="9000.00",
        stored_monthly_operating_surplus="30000.00",
        income_basis="derived_operating_surplus",
        debt_source="latest_stored_record",
    )
    assert res.status == "computed"
    assert res.basis_used == "derived_operating_surplus"
    assert res.basis_classification == "proxy"
    assert res.is_proxy is True
    assert res.indicative_only is True
    assert res.foir_ratio is None
    assert res.indicative_foir_ratio == Decimal("0.3000")
    assert res.indicative_foir_percent == Decimal("30.00")


def test_zero_and_negative_income_return_not_applicable() -> None:
    zero = calculate_foir(
        existing_monthly_obligations="5000.00",
        explicit_monthly_income="0.00",
    )
    assert zero.status == "not_applicable"
    assert zero.foir_ratio is None
    assert zero.indicative_foir_ratio is None

    neg = calculate_foir(
        existing_monthly_obligations="5000.00",
        explicit_monthly_income="-12000.00",
    )
    assert neg.status == "not_applicable"
    assert neg.foir_ratio is None
    assert neg.monthly_income == Decimal("-12000.00")
    assert neg.total_fixed_obligations == Decimal("5000.00")


def test_explicit_basis_without_value_returns_invalid_input() -> None:
    res = calculate_foir(
        existing_monthly_obligations="5000.00",
        income_basis="explicit_monthly_income",
    )
    assert res.status == "invalid_input"
    assert res.basis_classification == "unavailable"


def test_zero_debt_yields_zero_foir() -> None:
    res = calculate_foir(
        existing_monthly_obligations="0.00",
        explicit_monthly_income="50000.00",
    )
    assert res.status == "computed"
    assert res.foir_ratio == Decimal("0.0000")
    assert res.foir_percent == Decimal("0.00")
