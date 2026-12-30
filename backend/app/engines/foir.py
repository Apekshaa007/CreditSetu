"""Deterministic Fixed Obligation to Income Ratio (FOIR) calculator.

Strict basis-classification rules:
- ``explicit_monthly_income`` -> ``basis_classification="explicit"`` (NOT verified).
- ``reported_net_profit`` -> ``basis_classification="proxy"``, ``indicative_only=True``.
- ``derived_operating_surplus`` -> explicit opt-in ONLY, ``basis_classification="proxy"``.
- Operating surplus (``revenue - expenses``) is NEVER silently treated as borrower income.
- Negative or zero monthly income returns ``status="not_applicable"`` (ratios ``None``).
"""

from decimal import Decimal
from uuid import UUID

from app.engines.decimal_utils import (
    ENGINE_VERSION,
    HUNDRED,
    ROUNDING_POLICY,
    WORKING_PRECISION,
    ZERO_MONEY,
    canonical_decimal_str,
    compute_input_fingerprint,
    engine_decimal_context,
    quantize_money,
    quantize_percent,
    quantize_ratio,
    require_decimal,
)
from app.schemas.financial_intelligence import (
    BasisClassification,
    DebtSource,
    FOIRCalculationResponse,
    IncomeBasis,
    ReproducibilityMeta,
)

FOIR_FORMULA = (
    "FOIR = (existing_monthly_obligations + other_fixed_monthly_obligations "
    "+ proposed_monthly_emi) / monthly_income"
)


def calculate_foir(
    *,
    existing_monthly_obligations: Decimal | int | str | None,
    debt_source: DebtSource = "explicit_override",
    debt_source_record_id: UUID | None = None,
    proposed_monthly_emi: Decimal | int | str | None = None,
    other_fixed_monthly_obligations: Decimal | int | str = ZERO_MONEY,
    explicit_monthly_income: Decimal | int | str | None = None,
    stored_monthly_net_profit: Decimal | int | str | None = None,
    stored_all_have_net_profit: bool = False,
    stored_monthly_operating_surplus: Decimal | int | str | None = None,
    stored_aggregation_conflict: bool = False,
    income_basis: IncomeBasis | None = None,
    stored_has_unverified: bool = False,
) -> FOIRCalculationResponse:
    """Calculate FOIR with strict separation of explicit vs proxy values."""
    other_dec = quantize_money(
        require_decimal(
            other_fixed_monthly_obligations,
            field_name="other_fixed_monthly_obligations",
            allow_negative=False,
        )
    )
    proposed_dec = (
        quantize_money(
            require_decimal(
                proposed_monthly_emi,
                field_name="proposed_monthly_emi",
                allow_negative=False,
            )
        )
        if proposed_monthly_emi is not None
        else None
    )
    existing_dec = (
        quantize_money(
            require_decimal(
                existing_monthly_obligations,
                field_name="existing_monthly_obligations",
                allow_negative=False,
            )
        )
        if existing_monthly_obligations is not None
        else None
    )
    explicit_income_dec = (
        quantize_money(
            require_decimal(
                explicit_monthly_income,
                field_name="explicit_monthly_income",
                allow_negative=True,
            )
        )
        if explicit_monthly_income is not None
        else None
    )
    stored_np_dec = (
        quantize_money(
            require_decimal(
                stored_monthly_net_profit,
                field_name="stored_monthly_net_profit",
                allow_negative=True,
            )
        )
        if stored_monthly_net_profit is not None
        else None
    )
    stored_surplus_dec = (
        quantize_money(
            require_decimal(
                stored_monthly_operating_surplus,
                field_name="stored_monthly_operating_surplus",
                allow_negative=True,
            )
        )
        if stored_monthly_operating_surplus is not None
        else None
    )

    warnings: list[str] = []
    assumptions: list[str] = [
        "FOIR uses no hardcoded lender eligibility cutoff.",
        "Operating surplus (revenue - expenses) is never silently substituted for borrower income.",
        "Caller-provided explicit income is classified as 'explicit' and is not treated as independently verified.",
    ]

    fingerprint = compute_input_fingerprint(
        {
            "module": "foir",
            "engine_version": ENGINE_VERSION,
            "existing_monthly_obligations": canonical_decimal_str(existing_dec),
            "debt_source": debt_source,
            "debt_source_record_id": str(debt_source_record_id) if debt_source_record_id else None,
            "other_fixed_monthly_obligations": canonical_decimal_str(other_dec),
            "proposed_monthly_emi": canonical_decimal_str(proposed_dec),
            "explicit_monthly_income": canonical_decimal_str(explicit_income_dec),
            "stored_monthly_net_profit": canonical_decimal_str(stored_np_dec),
            "stored_all_have_net_profit": stored_all_have_net_profit,
            "stored_monthly_operating_surplus": canonical_decimal_str(stored_surplus_dec),
            "stored_has_unverified": stored_has_unverified,
            "income_basis": income_basis,
            "stored_aggregation_conflict": stored_aggregation_conflict,
        }
    )
    repro = ReproducibilityMeta(
        engine_version=ENGINE_VERSION,
        rounding_policy=ROUNDING_POLICY,
        working_precision=WORKING_PRECISION,
        input_fingerprint=fingerprint,
    )

    def _empty_result(
        *,
        status: str,
        reason: str,
        basis_used: IncomeBasis | None = None,
        basis_classification: BasisClassification = "unavailable",
        is_proxy: bool = False,
        indicative_only: bool = False,
        monthly_income: Decimal | None = None,
        total_fixed: Decimal | None = None,
    ) -> FOIRCalculationResponse:
        return FOIRCalculationResponse(
            status=status,  # type: ignore[arg-type]
            basis_used=basis_used,
            basis_classification=basis_classification,
            is_proxy=is_proxy,
            is_verified=False,
            indicative_only=indicative_only,
            monthly_income=monthly_income,
            debt_source=debt_source,
            debt_source_record_id=debt_source_record_id,
            existing_monthly_obligations=existing_dec,
            other_fixed_monthly_obligations=other_dec,
            proposed_monthly_emi=proposed_dec,
            total_fixed_obligations=total_fixed,
            formula=FOIR_FORMULA,
            reason=reason,
            warnings=warnings,
            assumptions=assumptions,
            reproducibility=repro,
        )

    # Resolve income basis strictly (no silent fallback to operating surplus).
    basis_used: IncomeBasis | None = None
    basis_classification: BasisClassification = "unavailable"
    monthly_income: Decimal | None = None

    if income_basis == "explicit_monthly_income":
        if explicit_income_dec is None:
            return _empty_result(
                status="invalid_input",
                reason="income_basis='explicit_monthly_income' requires explicit_monthly_income.",
            )
        basis_used = "explicit_monthly_income"
        basis_classification = "explicit"
        monthly_income = explicit_income_dec
    elif income_basis == "reported_net_profit":
        if stored_aggregation_conflict:
            return _empty_result(
                status="invalid_input",
                reason="Cannot derive reported_net_profit while stored records have overlapping period conflicts.",
            )
        if not stored_all_have_net_profit or stored_np_dec is None:
            return _empty_result(
                status="insufficient_data",
                reason="Complete reported net_profit across valid stored records is required for income_basis='reported_net_profit'.",
            )
        basis_used = "reported_net_profit"
        basis_classification = "proxy"
        monthly_income = stored_np_dec
    elif income_basis == "derived_operating_surplus":
        if stored_aggregation_conflict:
            return _empty_result(
                status="invalid_input",
                reason="Cannot derive operating surplus while stored records have overlapping period conflicts.",
            )
        if stored_surplus_dec is None:
            return _empty_result(
                status="insufficient_data",
                reason="Stored financial records are required for income_basis='derived_operating_surplus'.",
            )
        basis_used = "derived_operating_surplus"
        basis_classification = "proxy"
        monthly_income = stored_surplus_dec
    else:
        # Automatic precedence: explicit -> complete reported_net_profit (proxy) -> insufficient_data.
        if explicit_income_dec is not None:
            basis_used = "explicit_monthly_income"
            basis_classification = "explicit"
            monthly_income = explicit_income_dec
        elif stored_aggregation_conflict:
            return _empty_result(
                status="invalid_input",
                reason="Stored records have overlapping period conflicts and no explicit_monthly_income was provided.",
            )
        elif stored_all_have_net_profit and stored_np_dec is not None:
            basis_used = "reported_net_profit"
            basis_classification = "proxy"
            monthly_income = stored_np_dec
        else:
            return _empty_result(
                status="insufficient_data",
                reason=(
                    "No explicit monthly income or complete reported net_profit available. "
                    "Operating surplus (revenue - expenses) is never silently treated as borrower income."
                ),
            )

    is_proxy = basis_classification == "proxy"
    indicative_only = is_proxy

    if basis_classification == "explicit":
        warnings.append(
            "FOIR uses caller-provided explicit monthly income; value is not independently verified."
        )
    elif basis_used == "reported_net_profit":
        warnings.append(
            "FOIR uses unadjusted reported net_profit as a proxy (indicative only); "
            "it does not confirm borrower disposable income."
        )
    elif basis_used == "derived_operating_surplus":
        warnings.append(
            "FOIR uses derived operating surplus (revenue - expenses) as an opted-in proxy "
            "(indicative only); it does not represent verified borrower income."
        )

    if is_proxy and stored_has_unverified:
        warnings.append("Underlying stored financial records include unverified entries.")

    # Resolve obligations denominator check (existing debt precedence applied upstream).
    if existing_dec is None:
        if debt_source == "conflict_overlapping_periods":
            return _empty_result(
                status="invalid_input",
                reason="Existing monthly debt is unavailable due to overlapping stored period conflicts; provide explicit_existing_monthly_debt.",
                basis_used=basis_used,
                basis_classification=basis_classification,
                is_proxy=is_proxy,
                indicative_only=indicative_only,
                monthly_income=monthly_income,
            )
        return _empty_result(
            status="insufficient_data",
            reason="Existing monthly debt is unavailable; provide explicit_existing_monthly_debt or store a valid financial record.",
            basis_used=basis_used,
            basis_classification=basis_classification,
            is_proxy=is_proxy,
            indicative_only=indicative_only,
            monthly_income=monthly_income,
        )

    with engine_decimal_context():
        current_obligations = quantize_money(existing_dec + other_dec)
        total_obligations = quantize_money(
            current_obligations + (proposed_dec if proposed_dec is not None else ZERO_MONEY)
        )

        # Locked decision 8: zero or negative income -> FOIR not_applicable.
        if monthly_income == ZERO_MONEY:
            return _empty_result(
                status="not_applicable",
                reason="Zero monthly income; FOIR denominator is zero.",
                basis_used=basis_used,
                basis_classification=basis_classification,
                is_proxy=is_proxy,
                indicative_only=indicative_only,
                monthly_income=monthly_income,
                total_fixed=total_obligations,
            )
        if monthly_income < ZERO_MONEY:
            warnings.append(
                "Monthly income is negative; FOIR ratio is not meaningful and marked not_applicable."
            )
            return _empty_result(
                status="not_applicable",
                reason="Negative monthly income; FOIR ratio is not meaningful.",
                basis_used=basis_used,
                basis_classification=basis_classification,
                is_proxy=is_proxy,
                indicative_only=indicative_only,
                monthly_income=monthly_income,
                total_fixed=total_obligations,
            )

        ratio = quantize_ratio(total_obligations / monthly_income)
        percent = quantize_percent((total_obligations / monthly_income) * HUNDRED)
        current_ratio = quantize_ratio(current_obligations / monthly_income)
        current_percent = quantize_percent((current_obligations / monthly_income) * HUNDRED)

    return FOIRCalculationResponse(
        status="computed",
        basis_used=basis_used,
        basis_classification=basis_classification,
        is_proxy=is_proxy,
        is_verified=False,
        indicative_only=indicative_only,
        monthly_income=monthly_income,
        debt_source=debt_source,
        debt_source_record_id=debt_source_record_id,
        existing_monthly_obligations=existing_dec,
        other_fixed_monthly_obligations=other_dec,
        proposed_monthly_emi=proposed_dec,
        total_fixed_obligations=total_obligations,
        foir_ratio=None if is_proxy else ratio,
        foir_percent=None if is_proxy else percent,
        current_foir_ratio=None if is_proxy else current_ratio,
        current_foir_percent=None if is_proxy else current_percent,
        indicative_foir_ratio=ratio if is_proxy else None,
        indicative_foir_percent=percent if is_proxy else None,
        current_indicative_foir_ratio=current_ratio if is_proxy else None,
        current_indicative_foir_percent=current_percent if is_proxy else None,
        formula=FOIR_FORMULA,
        warnings=warnings,
        assumptions=assumptions,
        reproducibility=repro,
    )
