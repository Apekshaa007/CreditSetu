"""Deterministic reducing-balance EMI calculator with full amortization reconciliation.

Locked decision 3: Always runs the month-by-month amortization schedule internally
(even when ``include_schedule=False``) so the final installment reconciles exact
remaining principal to ``0.00`` with zero cumulative rounding drift.
"""

from decimal import Decimal

from app.engines.decimal_utils import (
    ENGINE_VERSION,
    HUNDRED,
    ONE,
    ROUNDING_POLICY,
    TWELVE,
    WORKING_PRECISION,
    ZERO,
    ZERO_MONEY,
    canonical_decimal_str,
    compute_input_fingerprint,
    engine_decimal_context,
    quantize_money,
    quantize_rate,
    require_decimal,
)
from app.schemas.financial_intelligence import (
    AmortizationEntry,
    EMICalculationResponse,
    ReproducibilityMeta,
)


def calculate_emi(
    *,
    principal: Decimal | int | str,
    annual_interest_rate_percent: Decimal | int | str,
    tenure_months: int,
    include_schedule: bool = False,
) -> EMICalculationResponse:
    """Calculate reducing-balance EMI and reconcile the full amortization schedule."""
    principal_dec = quantize_money(
        require_decimal(
            principal,
            field_name="principal",
            allow_negative=False,
            allow_zero=False,
        )
    )
    if principal_dec <= ZERO_MONEY:
        raise ValueError("principal must be greater than 0.00 after rounding.")

    rate_dec = require_decimal(
        annual_interest_rate_percent,
        field_name="annual_interest_rate_percent",
        allow_negative=False,
        allow_zero=True,
    )
    if rate_dec > HUNDRED:
        raise ValueError("annual_interest_rate_percent must be <= 100.")

    if isinstance(tenure_months, bool) or not isinstance(tenure_months, int):
        raise ValueError("tenure_months must be an integer.")
    if tenure_months < 1 or tenure_months > 600:
        raise ValueError("tenure_months must be between 1 and 600.")

    warnings: list[str] = []
    assumptions: list[str] = [
        "Standard monthly reducing-balance compounding (monthly_rate = annual_rate / (12 * 100)).",
        "Intermediate math executes at precision=28; monetary outputs round HALF_UP to 0.01.",
        "Final installment reconciles exact remaining principal to closing_balance = 0.00.",
    ]

    with engine_decimal_context():
        monthly_rate = rate_dec / (TWELVE * HUNDRED)
        n_dec = Decimal(tenure_months)

        if monthly_rate == ZERO:
            scheduled_emi = quantize_money(principal_dec / n_dec)
            formula = "EMI = P / n (zero-interest rate); final installment reconciles remainder"
        else:
            factor = (ONE + monthly_rate) ** tenure_months
            scheduled_emi = quantize_money(
                principal_dec * monthly_rate * factor / (factor - ONE)
            )
            formula = "EMI = P * r * (1 + r)^n / ((1 + r)^n - 1); final installment reconciles remainder"

        balance = principal_dec
        total_principal = ZERO_MONEY
        total_interest = ZERO_MONEY
        total_payment = ZERO_MONEY
        schedule_entries: list[AmortizationEntry] = []
        early_settlement_warned = False

        for month in range(1, tenure_months + 1):
            opening_balance = balance
            interest_k = quantize_money(balance * monthly_rate) if monthly_rate > ZERO else ZERO_MONEY

            if month == tenure_months:
                principal_k = balance
            else:
                principal_k = scheduled_emi - interest_k
                if principal_k < ZERO:
                    raise ValueError(
                        "Scheduled EMI is insufficient to cover first-month interest; check loan parameters."
                    )
                if principal_k > balance:
                    principal_k = balance
                    if not early_settlement_warned:
                        warnings.append(
                            "Principal balance reached 0.00 prior to final month due to rounding."
                        )
                        early_settlement_warned = True

            installment_k = quantize_money(principal_k + interest_k)
            closing_balance = quantize_money(opening_balance - principal_k)

            total_principal = quantize_money(total_principal + principal_k)
            total_interest = quantize_money(total_interest + interest_k)
            total_payment = quantize_money(total_payment + installment_k)
            balance = closing_balance

            schedule_entries.append(
                AmortizationEntry(
                    month=month,
                    opening_balance=opening_balance,
                    installment_amount=installment_k,
                    principal_component=principal_k,
                    interest_component=interest_k,
                    closing_balance=closing_balance,
                )
            )

        final_installment = schedule_entries[-1].installment_amount
        final_adjustment = quantize_money(final_installment - scheduled_emi)
        reconciled = (
            total_principal == principal_dec
            and total_payment == quantize_money(total_principal + total_interest)
            and balance == ZERO_MONEY
        )

    fingerprint = compute_input_fingerprint(
        {
            "module": "emi",
            "engine_version": ENGINE_VERSION,
            "principal": canonical_decimal_str(principal_dec),
            "annual_interest_rate_percent": canonical_decimal_str(rate_dec),
            "tenure_months": tenure_months,
            "include_schedule": include_schedule,
        }
    )

    return EMICalculationResponse(
        status="computed",
        principal=principal_dec,
        annual_interest_rate_percent=rate_dec,
        tenure_months=tenure_months,
        monthly_interest_rate=quantize_rate(monthly_rate),
        scheduled_monthly_emi=scheduled_emi,
        final_installment_amount=final_installment,
        final_rounding_adjustment=final_adjustment,
        total_principal=total_principal,
        total_interest=total_interest,
        total_payment=total_payment,
        ending_balance=balance,
        schedule_reconciled=reconciled,
        schedule=schedule_entries if include_schedule else None,
        formula=formula,
        assumptions=assumptions,
        warnings=warnings,
        reproducibility=ReproducibilityMeta(
            engine_version=ENGINE_VERSION,
            rounding_policy=ROUNDING_POLICY,
            working_precision=WORKING_PRECISION,
            input_fingerprint=fingerprint,
        ),
    )
