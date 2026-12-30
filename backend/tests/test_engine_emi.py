"""Unit tests for deterministic EMI and month-by-month amortization reconciliation."""

from decimal import Decimal

import pytest

from app.engines.emi import calculate_emi


def test_standard_loan_reconciles_final_installment_with_schedule_hidden() -> None:
    res = calculate_emi(
        principal="100000.00",
        annual_interest_rate_percent="12",
        tenure_months=12,
        include_schedule=False,
    )
    assert res.status == "computed"
    assert res.scheduled_monthly_emi == Decimal("8884.88")
    assert res.final_installment_amount == Decimal("8884.85")
    assert res.final_rounding_adjustment == Decimal("-0.03")
    assert res.total_principal == Decimal("100000.00")
    assert res.total_interest == Decimal("6618.53")
    assert res.total_payment == Decimal("106618.53")
    assert res.ending_balance == Decimal("0.00")
    assert res.schedule_reconciled is True
    assert res.schedule is None


def test_full_amortization_schedule_invariants() -> None:
    res = calculate_emi(
        principal=Decimal("100000.00"),
        annual_interest_rate_percent=Decimal("12.00"),
        tenure_months=12,
        include_schedule=True,
    )
    assert res.schedule is not None
    assert len(res.schedule) == 12
    assert res.schedule[0].month == 1
    assert res.schedule[0].opening_balance == Decimal("100000.00")
    assert res.schedule[0].interest_component == Decimal("1000.00")
    assert res.schedule[0].principal_component == Decimal("7884.88")
    assert res.schedule[-1].closing_balance == Decimal("0.00")
    assert sum(e.principal_component for e in res.schedule) == res.principal
    assert sum(e.interest_component for e in res.schedule) == res.total_interest
    assert sum(e.installment_amount for e in res.schedule) == res.total_payment
    for i in range(len(res.schedule) - 1):
        assert res.schedule[i].closing_balance == res.schedule[i + 1].opening_balance


def test_zero_interest_loan_reconciles_remainder() -> None:
    res = calculate_emi(
        principal="100000.00",
        annual_interest_rate_percent="0",
        tenure_months=12,
        include_schedule=True,
    )
    assert res.scheduled_monthly_emi == Decimal("8333.33")
    assert res.final_installment_amount == Decimal("8333.37")
    assert res.final_rounding_adjustment == Decimal("0.04")
    assert res.total_interest == Decimal("0.00")
    assert res.total_principal == Decimal("100000.00")
    assert res.total_payment == Decimal("100000.00")
    assert res.ending_balance == Decimal("0.00")
    assert res.schedule_reconciled is True


def test_single_month_and_long_tenure_fractional_rate() -> None:
    one_month = calculate_emi(
        principal="50000.00",
        annual_interest_rate_percent="18",
        tenure_months=1,
    )
    assert one_month.scheduled_monthly_emi == Decimal("50750.00")
    assert one_month.final_installment_amount == Decimal("50750.00")
    assert one_month.final_rounding_adjustment == Decimal("0.00")
    assert one_month.ending_balance == Decimal("0.00")
    assert one_month.schedule_reconciled is True

    long_loan = calculate_emi(
        principal="2500000.00",
        annual_interest_rate_percent="10.7525",
        tenure_months=240,
    )
    assert long_loan.total_principal == Decimal("2500000.00")
    assert long_loan.ending_balance == Decimal("0.00")
    assert long_loan.schedule_reconciled is True


@pytest.mark.parametrize(
    ("principal", "rate", "tenure"),
    [
        ("0.00", "12", 12),
        ("-1000.00", "12", 12),
        ("10000.00", "-1", 12),
        ("10000.00", "101", 12),
        ("10000.00", "12", 0),
        ("10000.00", "12", 601),
        (10000.5, "12", 12),  # float rejected
        ("10000.00", 12.0, 12),  # float rejected
        (True, "12", 12),  # bool rejected
        ("10000.00", "12", True),  # bool rejected
        ("NaN", "12", 12),
        ("Infinity", "12", 12),
    ],
)
def test_rejects_invalid_loan_parameters(principal, rate, tenure) -> None:
    with pytest.raises(ValueError):
        calculate_emi(
            principal=principal,
            annual_interest_rate_percent=rate,
            tenure_months=tenure,
        )


def test_emi_reproducibility_fingerprint_is_deterministic() -> None:
    r1 = calculate_emi(principal="100000.00", annual_interest_rate_percent="12", tenure_months=12)
    r2 = calculate_emi(principal="100000.00", annual_interest_rate_percent="12.00", tenure_months=12)
    assert r1.reproducibility.input_fingerprint == r2.reproducibility.input_fingerprint
    r_sched = calculate_emi(
        principal="100000.00",
        annual_interest_rate_percent="12",
        tenure_months=12,
        include_schedule=True,
    )
    assert r1.reproducibility.input_fingerprint != r_sched.reproducibility.input_fingerprint
