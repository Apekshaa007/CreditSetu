"""Deterministic Debt Service Coverage Ratio (DSCR) calculator.

Strict classification & completeness rules:
- ``explicit_cads`` -> ``basis_classification="explicit"`` (NOT verified).
- ``structured_adjustments`` -> ``basis_classification="adjusted"``; tracks
  ``None`` (not provided) vs explicit ``0.00`` (confirmed zero). If ANY adjustment
  field is missing, ``adjustment_completeness="incomplete"``, ``indicative_only=True``,
  and the ratio is emitted ONLY in ``indicative_dscr_ratio`` (never ``dscr_ratio``).
- Proxy bases are strictly opt-in (``allow_indicative_proxy=True`` or explicit
  ``cads_basis``) -> ``basis_classification="proxy"``, ``indicative_only=True``.
- Negative CADS with positive debt service computes a negative DSCR with warning.
- Zero debt service returns ``status="not_applicable"`` (ratios ``None``).
"""

from decimal import Decimal
from uuid import UUID

from app.engines.decimal_utils import (
    ENGINE_VERSION,
    ROUNDING_POLICY,
    TWELVE,
    WORKING_PRECISION,
    ZERO_MONEY,
    canonical_decimal_str,
    compute_input_fingerprint,
    engine_decimal_context,
    quantize_money,
    quantize_ratio,
    require_decimal,
)
from app.schemas.financial_intelligence import (
    AdjustmentCompleteness,
    BasisClassification,
    CADSAdjustmentBreakdown,
    CADSAdjustmentsInput,
    CadsBasis,
    DSCRCalculationResponse,
    DebtSource,
    PeriodBasis,
    ReproducibilityMeta,
)

DSCR_FORMULA = "DSCR = cash_available_for_debt_service (CADS) / total_debt_service"
_ADJUSTMENT_FIELD_NAMES = (
    "depreciation_amortization",
    "interest_expense",
    "taxes",
    "capex",
    "working_capital_change",
    "owner_drawings",
)


def _compute_structured_cads(
    adjustments: CADSAdjustmentsInput,
    *,
    stored_monthly_net_profit: Decimal | None,
    stored_all_have_net_profit: bool,
    stored_aggregation_conflict: bool,
) -> tuple[CADSAdjustmentBreakdown | None, str | None, str | None]:
    """Build monthly adjusted CADS, preserving None vs confirmed 0.00 distinction."""
    if adjustments.base_net_profit is not None:
        base_np = quantize_money(
            require_decimal(
                adjustments.base_net_profit,
                field_name="cads_adjustments.base_net_profit",
                allow_negative=True,
            )
        )
        base_source = "explicit_override"
    elif stored_aggregation_conflict:
        return (
            None,
            "invalid_input",
            "Cannot use stored net_profit as CADS adjustment base while stored records have overlapping period conflicts.",
        )
    elif stored_all_have_net_profit and stored_monthly_net_profit is not None:
        base_np = quantize_money(stored_monthly_net_profit)
        base_source = "stored_records"
    else:
        return (
            None,
            "insufficient_data",
            "Structured CADS adjustments require base_net_profit or complete reported net_profit across valid stored records.",
        )

    provided: list[str] = []
    missing: list[str] = []
    values: dict[str, Decimal | None] = {}

    for field_name in _ADJUSTMENT_FIELD_NAMES:
        raw_val = getattr(adjustments, field_name)
        if raw_val is None:
            missing.append(field_name)
            values[field_name] = None
        else:
            allow_neg = field_name == "working_capital_change"
            coerced = quantize_money(
                require_decimal(
                    raw_val,
                    field_name=f"cads_adjustments.{field_name}",
                    allow_negative=allow_neg,
                )
            )
            provided.append(field_name)
            values[field_name] = coerced

    with engine_decimal_context():
        computed = base_np
        if values["depreciation_amortization"] is not None:
            computed += values["depreciation_amortization"]
        if values["interest_expense"] is not None:
            computed += values["interest_expense"]
        if values["taxes"] is not None:
            computed -= values["taxes"]
        if values["capex"] is not None:
            computed -= values["capex"]
        if values["working_capital_change"] is not None:
            # Signed convention: positive working_capital_change = cash outflow subtracted.
            computed -= values["working_capital_change"]
        if values["owner_drawings"] is not None:
            computed -= values["owner_drawings"]
        computed = quantize_money(computed)

    completeness: AdjustmentCompleteness = "complete" if not missing else "incomplete"
    breakdown = CADSAdjustmentBreakdown(
        base_net_profit=base_np,
        base_net_profit_source=base_source,  # type: ignore[arg-type]
        depreciation_amortization=values["depreciation_amortization"],
        interest_expense=values["interest_expense"],
        taxes=values["taxes"],
        capex=values["capex"],
        working_capital_change=values["working_capital_change"],
        owner_drawings=values["owner_drawings"],
        provided_adjustment_fields=provided,
        missing_adjustment_fields=missing,
        adjustment_completeness=completeness,
        computed_monthly_cads=computed,
    )
    return breakdown, None, None


def calculate_dscr(
    *,
    existing_monthly_debt_service: Decimal | int | str | None,
    debt_source: DebtSource = "explicit_override",
    debt_source_record_id: UUID | None = None,
    proposed_monthly_emi: Decimal | int | str | None = None,
    explicit_cads: Decimal | int | str | None = None,
    cads_adjustments: CADSAdjustmentsInput | None = None,
    stored_monthly_net_profit: Decimal | int | str | None = None,
    stored_all_have_net_profit: bool = False,
    stored_monthly_operating_surplus: Decimal | int | str | None = None,
    stored_aggregation_conflict: bool = False,
    cads_basis: CadsBasis | None = None,
    allow_indicative_proxy: bool = False,
    period_basis: PeriodBasis = "monthly",
    stored_has_unverified: bool = False,
) -> DSCRCalculationResponse:
    """Calculate DSCR with strict actual/explicit/adjusted/proxy separation."""
    existing_monthly_dec = (
        quantize_money(
            require_decimal(
                existing_monthly_debt_service,
                field_name="existing_monthly_debt_service",
                allow_negative=False,
            )
        )
        if existing_monthly_debt_service is not None
        else None
    )
    proposed_monthly_dec = (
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
    explicit_cads_dec = (
        quantize_money(
            require_decimal(
                explicit_cads,
                field_name="explicit_cads",
                allow_negative=True,
            )
        )
        if explicit_cads is not None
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

    scale = TWELVE if period_basis == "annual" else Decimal("1")
    warnings: list[str] = []
    assumptions: list[str] = [
        "DSCR uses no hardcoded lender eligibility threshold.",
        "Caller-provided explicit CADS is classified as 'explicit' and is not treated as independently verified.",
        "Structured adjustments distinguish None (unprovided) from 0.00 (confirmed zero); unknown outflows are never silently assumed zero.",
        "Existing monthly debt service is treated as combined principal + interest obligation.",
    ]
    if period_basis == "annual":
        assumptions.append(
            "Annual period_basis multiplies both monthly CADS and monthly debt service consistently by 12."
        )

    canonical_adjustments = (
        {
            field: canonical_decimal_str(getattr(cads_adjustments, field))
            for field in ("base_net_profit", *_ADJUSTMENT_FIELD_NAMES)
        }
        if cads_adjustments is not None
        else None
    )
    fingerprint = compute_input_fingerprint(
        {
            "module": "dscr",
            "engine_version": ENGINE_VERSION,
            "period_basis": period_basis,
            "existing_monthly_debt_service": canonical_decimal_str(existing_monthly_dec),
            "debt_source": debt_source,
            "debt_source_record_id": str(debt_source_record_id) if debt_source_record_id else None,
            "proposed_monthly_emi": canonical_decimal_str(proposed_monthly_dec),
            "explicit_cads": canonical_decimal_str(explicit_cads_dec),
            "cads_adjustments": canonical_adjustments,
            "stored_monthly_net_profit": canonical_decimal_str(stored_np_dec),
            "stored_all_have_net_profit": stored_all_have_net_profit,
            "stored_monthly_operating_surplus": canonical_decimal_str(stored_surplus_dec),
            "stored_has_unverified": stored_has_unverified,
            "cads_basis": cads_basis,
            "allow_indicative_proxy": allow_indicative_proxy,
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
        basis_used: CadsBasis | None = None,
        basis_classification: BasisClassification = "unavailable",
        adjustment_completeness: AdjustmentCompleteness = "not_applicable",
        is_proxy: bool = False,
        indicative_only: bool = False,
        scaled_existing: Decimal | None = None,
        scaled_proposed: Decimal | None = None,
        scaled_total: Decimal | None = None,
        breakdown: CADSAdjustmentBreakdown | None = None,
    ) -> DSCRCalculationResponse:
        return DSCRCalculationResponse(
            status=status,  # type: ignore[arg-type]
            period_basis=period_basis,
            basis_used=basis_used,
            basis_classification=basis_classification,
            adjustment_completeness=adjustment_completeness,
            is_proxy=is_proxy,
            is_verified=False,
            indicative_only=indicative_only,
            debt_source=debt_source,
            debt_source_record_id=debt_source_record_id,
            existing_debt_service=scaled_existing,
            proposed_debt_service=scaled_proposed,
            total_debt_service=scaled_total,
            adjustment_breakdown=breakdown,
            formula=DSCR_FORMULA,
            reason=reason,
            warnings=warnings,
            assumptions=assumptions,
            reproducibility=repro,
        )

    # Step 1: Select CADS basis strictly.
    basis_used: CadsBasis | None = None
    basis_classification: BasisClassification = "unavailable"
    adjustment_completeness: AdjustmentCompleteness = "not_applicable"
    is_proxy = False
    indicative_only = False
    monthly_cads: Decimal | None = None
    breakdown: CADSAdjustmentBreakdown | None = None

    if cads_basis == "explicit_cads":
        if explicit_cads_dec is None:
            return _empty_result(
                status="invalid_input",
                reason="cads_basis='explicit_cads' requires explicit_cads.",
            )
        basis_used = "explicit_cads"
        basis_classification = "explicit"
        monthly_cads = explicit_cads_dec
    elif cads_basis == "structured_adjustments":
        if cads_adjustments is None:
            return _empty_result(
                status="invalid_input",
                reason="cads_basis='structured_adjustments' requires cads_adjustments.",
            )
        breakdown, err_status, err_reason = _compute_structured_cads(
            cads_adjustments,
            stored_monthly_net_profit=stored_np_dec,
            stored_all_have_net_profit=stored_all_have_net_profit,
            stored_aggregation_conflict=stored_aggregation_conflict,
        )
        if breakdown is None:
            return _empty_result(status=err_status or "insufficient_data", reason=err_reason or "")
        basis_used = "structured_adjustments"
        basis_classification = "adjusted"
        adjustment_completeness = breakdown.adjustment_completeness
        indicative_only = adjustment_completeness == "incomplete"
        monthly_cads = breakdown.computed_monthly_cads
    elif cads_basis == "reported_net_profit_proxy":
        if stored_aggregation_conflict:
            return _empty_result(
                status="invalid_input",
                reason="Cannot derive reported_net_profit_proxy while stored records have overlapping period conflicts.",
            )
        if not stored_all_have_net_profit or stored_np_dec is None:
            return _empty_result(
                status="insufficient_data",
                reason="Complete reported net_profit across valid stored records is required for reported_net_profit_proxy.",
            )
        basis_used = "reported_net_profit_proxy"
        basis_classification = "proxy"
        is_proxy = True
        indicative_only = True
        monthly_cads = stored_np_dec
    elif cads_basis == "derived_operating_surplus_proxy":
        if stored_aggregation_conflict:
            return _empty_result(
                status="invalid_input",
                reason="Cannot derive derived_operating_surplus_proxy while stored records have overlapping period conflicts.",
            )
        if stored_surplus_dec is None:
            return _empty_result(
                status="insufficient_data",
                reason="Stored financial records are required for derived_operating_surplus_proxy.",
            )
        basis_used = "derived_operating_surplus_proxy"
        basis_classification = "proxy"
        is_proxy = True
        indicative_only = True
        monthly_cads = stored_surplus_dec
    else:
        # Automatic precedence: explicit -> structured_adjustments -> opt-in proxy -> insufficient_data.
        if explicit_cads_dec is not None:
            basis_used = "explicit_cads"
            basis_classification = "explicit"
            monthly_cads = explicit_cads_dec
        elif cads_adjustments is not None:
            breakdown, err_status, err_reason = _compute_structured_cads(
                cads_adjustments,
                stored_monthly_net_profit=stored_np_dec,
                stored_all_have_net_profit=stored_all_have_net_profit,
                stored_aggregation_conflict=stored_aggregation_conflict,
            )
            if breakdown is None:
                return _empty_result(
                    status=err_status or "insufficient_data",
                    reason=err_reason or "",
                )
            basis_used = "structured_adjustments"
            basis_classification = "adjusted"
            adjustment_completeness = breakdown.adjustment_completeness
            indicative_only = adjustment_completeness == "incomplete"
            monthly_cads = breakdown.computed_monthly_cads
        elif allow_indicative_proxy:
            if stored_aggregation_conflict:
                return _empty_result(
                    status="invalid_input",
                    reason="Cannot compute indicative proxy DSCR while stored records have overlapping period conflicts.",
                )
            if stored_all_have_net_profit and stored_np_dec is not None:
                basis_used = "reported_net_profit_proxy"
                basis_classification = "proxy"
                is_proxy = True
                indicative_only = True
                monthly_cads = stored_np_dec
            elif stored_surplus_dec is not None:
                basis_used = "derived_operating_surplus_proxy"
                basis_classification = "proxy"
                is_proxy = True
                indicative_only = True
                monthly_cads = stored_surplus_dec
            else:
                return _empty_result(
                    status="insufficient_data",
                    reason="No stored financial records available for indicative proxy DSCR.",
                )
        elif stored_aggregation_conflict:
            return _empty_result(
                status="invalid_input",
                reason=(
                    "Stored records have aggregation conflicts (overlapping periods or mixed currencies) "
                    "and no explicit CADS or standalone adjustments were provided."
                ),
            )
        else:
            return _empty_result(
                status="insufficient_data",
                reason=(
                    "No explicit CADS or structured adjustments provided. "
                    "Provide explicit_cads / cads_adjustments, or opt in via "
                    "allow_indicative_proxy=true for an indicative proxy calculation."
                ),
            )

    # Basis-specific transparency warnings.
    if basis_classification == "explicit":
        warnings.append(
            "DSCR uses caller-provided explicit CADS; value is not independently verified."
        )
    elif basis_classification == "adjusted" and breakdown is not None:
        if breakdown.base_net_profit_source == "stored_records" and stored_has_unverified:
            warnings.append(
                "Structured CADS adjustments use unverified stored financial records as base_net_profit."
            )
        if breakdown.missing_adjustment_fields:
            missing_list = ", ".join(breakdown.missing_adjustment_fields)
            warnings.append(
                f"Incomplete CADS adjustments: missing fields [{missing_list}] were not provided "
                "and were not assumed to be zero. Result is marked indicative_only."
            )
    elif basis_used == "reported_net_profit_proxy":
        warnings.append(
            "Indicative proxy DSCR: unadjusted net_profit excludes D&A, taxes, interest add-backs, "
            "working capital, capex, and owner drawings. Not actual CADS."
        )
        if stored_has_unverified:
            warnings.append("Underlying stored financial records include unverified entries.")
    elif basis_used == "derived_operating_surplus_proxy":
        warnings.append(
            "Indicative proxy DSCR: operating surplus (revenue - expenses) does not confirm cash "
            "realization or debt-servicing adjustments. Not actual CADS."
        )
        if stored_has_unverified:
            warnings.append("Underlying stored financial records include unverified entries.")

    # Step 2: Check debt service denominator (same precedence as FOIR).
    scaled_existing = (
        quantize_money(existing_monthly_dec * scale) if existing_monthly_dec is not None else None
    )
    scaled_proposed = (
        quantize_money(proposed_monthly_dec * scale) if proposed_monthly_dec is not None else None
    )

    if scaled_existing is None:
        if debt_source == "conflict_overlapping_periods":
            return _empty_result(
                status="invalid_input",
                reason="Existing monthly debt is unavailable due to overlapping stored period conflicts; provide explicit_existing_monthly_debt.",
                basis_used=basis_used,
                basis_classification=basis_classification,
                adjustment_completeness=adjustment_completeness,
                is_proxy=is_proxy,
                indicative_only=indicative_only,
                scaled_proposed=scaled_proposed,
                breakdown=breakdown,
            )
        return _empty_result(
            status="insufficient_data",
            reason="Existing monthly debt is unavailable; provide explicit_existing_monthly_debt or store a valid financial record.",
            basis_used=basis_used,
            basis_classification=basis_classification,
            adjustment_completeness=adjustment_completeness,
            is_proxy=is_proxy,
            indicative_only=indicative_only,
            scaled_proposed=scaled_proposed,
            breakdown=breakdown,
        )

    with engine_decimal_context():
        scaled_cads = quantize_money(monthly_cads * scale)
        scaled_total = quantize_money(
            scaled_existing + (scaled_proposed if scaled_proposed is not None else ZERO_MONEY)
        )

        if scaled_total == ZERO_MONEY:
            return _empty_result(
                status="not_applicable",
                reason="No debt service obligation (zero denominator); DSCR is not applicable.",
                basis_used=basis_used,
                basis_classification=basis_classification,
                adjustment_completeness=adjustment_completeness,
                is_proxy=is_proxy,
                indicative_only=indicative_only,
                scaled_existing=scaled_existing,
                scaled_proposed=scaled_proposed,
                scaled_total=scaled_total,
                breakdown=breakdown,
            )

        if scaled_cads < ZERO_MONEY:
            warnings.append(
                "Negative cash flow available for debt service produces a negative DSCR, "
                "indicating an operating deficit relative to debt obligations."
            )
        elif scaled_cads == ZERO_MONEY:
            warnings.append("Zero cash flow available for debt service produces DSCR = 0.0000.")

        dscr_ratio = quantize_ratio(scaled_cads / scaled_total)
        current_ratio = (
            quantize_ratio(scaled_cads / scaled_existing) if scaled_existing > ZERO_MONEY else None
        )

    return DSCRCalculationResponse(
        status="computed",
        period_basis=period_basis,
        basis_used=basis_used,
        basis_classification=basis_classification,
        adjustment_completeness=adjustment_completeness,
        is_proxy=is_proxy,
        is_verified=False,
        indicative_only=indicative_only,
        debt_source=debt_source,
        debt_source_record_id=debt_source_record_id,
        existing_debt_service=scaled_existing,
        proposed_debt_service=scaled_proposed,
        total_debt_service=scaled_total,
        cads=None if indicative_only else scaled_cads,
        dscr_ratio=None if indicative_only else dscr_ratio,
        current_dscr_ratio=None if indicative_only else current_ratio,
        indicative_cads=scaled_cads if indicative_only else None,
        indicative_dscr_ratio=dscr_ratio if indicative_only else None,
        current_indicative_dscr_ratio=current_ratio if indicative_only else None,
        adjustment_breakdown=breakdown,
        formula=DSCR_FORMULA,
        warnings=warnings,
        assumptions=assumptions,
        reproducibility=repro,
    )
