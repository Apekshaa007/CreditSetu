"""Deterministic cross-source cash-flow triangulation module.

Schema note (Phase 5):
The existing database constraint ``uq_financial_records_business_period`` enforces
``UNIQUE (business_id, period_start, period_end, period_type)`` without
``source_type``. Until a future migration adds ``source_type`` to that constraint,
same-period multi-source inputs may be passed via ``external_observations``.

External observations are ALWAYS treated as ``verification_status="unverified"``
with ``is_verified_stored_record=False``.

Period comparability rules (strict, zero fuzzy guessing):
1. Exact period alignment: observations sharing identical ``(currency, period_start, period_end)``.
2. Exact contiguous same-source composition: when multiple non-overlapping records
   from the same ``source_type`` & ``currency`` form a contiguous span with NO gaps
   or overlaps whose exact union equals another source's ``(period_start, period_end)``
   (e.g., Jan + Feb + Mar monthly ``upi_ledger`` vs Q1 ``gst_return``), a composite
   observation is formed for that exact span.
3. Non-comparable observations (period coverage mismatch, currency mismatch,
   same-source only, or unmatched span) are tracked explicitly in
   ``non_comparable_observations`` and excluded from variance math.
"""

from collections import defaultdict
from dataclasses import dataclass
from datetime import date, timedelta
from decimal import Decimal
from typing import Literal

from app.engines.decimal_utils import (
    ENGINE_VERSION,
    HUNDRED,
    ROUNDING_POLICY,
    WORKING_PRECISION,
    ZERO,
    ZERO_PERCENT,
    ZERO_RATIO,
    canonical_decimal_str,
    compute_input_fingerprint,
    engine_decimal_context,
    quantize_money,
    quantize_percent,
    quantize_ratio,
)
from app.engines.period_utils import NormalizedStoredRecord
from app.schemas.financial_intelligence import (
    ExternalFinancialObservationInput,
    MetricComparison,
    NonComparableObservation,
    PeriodTriangulationComparison,
    ReproducibilityMeta,
    TriangulationComparabilityMode,
    TriangulationObservationSummary,
    TriangulationResponse,
)

# Preference order purely for deterministic reference_source display label.
_REFERENCE_SOURCE_ORDER = (
    "bank_statement",
    "gst_return",
    "upi_ledger",
    "bhashini_voice",
    "self_declared",
)


@dataclass(frozen=True)
class _UnifiedObservation:
    source_type: str
    origin: Literal["stored_record", "external_observation", "composite_stored"]
    verification_status: str
    is_verified_stored_record: bool
    record_ids: tuple[str, ...]
    source_reference: str | None
    period_start: date
    period_end: date
    period_type: str
    currency: str
    revenue: Decimal
    expenses: Decimal | None
    net_profit: Decimal | None


def _pick_reference_source(sources: list[str]) -> str | None:
    for preferred in _REFERENCE_SOURCE_ORDER:
        if preferred in sources:
            return preferred
    return sources[0] if sources else None


def _compute_metric_comparison(
    metric_name: Literal["revenue", "expenses", "net_profit"],
    observations: list[_UnifiedObservation],
    *,
    max_variance_percent: Decimal | None,
) -> MetricComparison | None:
    eligible: list[tuple[_UnifiedObservation, Decimal]] = []
    for obs in observations:
        val = getattr(obs, metric_name)
        if val is not None:
            eligible.append((obs, quantize_money(val)))

    # Require at least 2 distinct independent sources for this metric.
    distinct_sources = sorted({obs.source_type for obs, _ in eligible})
    if len(distinct_sources) < 2:
        return None

    values = sorted(val for _, val in eligible)
    with engine_decimal_context():
        min_val = values[0]
        max_val = values[-1]
        spread = quantize_money(max_val - min_val)
        mean_val = quantize_money(sum(values, ZERO) / Decimal(len(values)))
        mid = len(values) // 2
        if len(values) % 2 == 1:
            median_val = values[mid]
        else:
            median_val = quantize_money((values[mid - 1] + values[mid]) / Decimal("2"))

        if max_val > ZERO:
            v_ratio = quantize_ratio(spread / max_val)
            v_pct = quantize_percent((spread / max_val) * HUNDRED)
        elif min_val == ZERO and max_val == ZERO:
            v_ratio = ZERO_RATIO
            v_pct = ZERO_PERCENT
        else:
            # Negative max_val (possible for net_profit): percentage vs max is misleading.
            v_ratio = None
            v_pct = None

    discrepancy_flag: bool | None = None
    if max_variance_percent is not None and v_pct is not None:
        discrepancy_flag = v_pct > max_variance_percent

    summaries = [
        TriangulationObservationSummary(
            source_type=obs.source_type,  # type: ignore[arg-type]
            origin=obs.origin,
            verification_status=obs.verification_status,  # type: ignore[arg-type]
            is_verified_stored_record=obs.is_verified_stored_record,
            record_ids=list(obs.record_ids),
            source_reference=obs.source_reference,
            period_start=obs.period_start,
            period_end=obs.period_end,
            period_type=obs.period_type,  # type: ignore[arg-type]
            currency=obs.currency,
            value=val,
        )
        for obs, val in sorted(eligible, key=lambda item: (item[0].source_type, item[0].origin))
    ]

    return MetricComparison(
        metric_name=metric_name,
        min_value=min_val,
        max_value=max_val,
        mean_value=mean_val,
        median_value=median_val,
        absolute_spread=spread,
        variance_ratio=v_ratio,
        variance_percent=v_pct,
        reference_source=_pick_reference_source(distinct_sources),  # type: ignore[arg-type]
        discrepancy_flag=discrepancy_flag,
        observations=summaries,
    )


def _try_compose_contiguous_span(
    candidates: list[_UnifiedObservation],
    target_start: date,
    target_end: date,
) -> tuple[_UnifiedObservation | None, list[_UnifiedObservation]]:
    """If non-overlapping same-source observations tile [target_start, target_end]
    exactly with zero gaps and zero overlaps, return their summed composite."""
    inside = [
        c
        for c in candidates
        if c.period_start >= target_start and c.period_end <= target_end
    ]
    if len(inside) < 2:
        return None, []

    inside.sort(key=lambda c: (c.period_start, c.period_end))
    if inside[0].period_start != target_start or inside[-1].period_end != target_end:
        return None, []

    for i in range(len(inside) - 1):
        expected_next = inside[i].period_end + timedelta(days=1)
        if inside[i + 1].period_start != expected_next:
            return None, []

    all_expenses = all(c.expenses is not None for c in inside)
    all_np = all(c.net_profit is not None for c in inside)
    all_verified_stored = all(c.is_verified_stored_record for c in inside)
    any_external = any(c.origin == "external_observation" for c in inside)
    status = "verified" if all_verified_stored else "unverified"
    origin: Literal["stored_record", "external_observation", "composite_stored"] = (
        "external_observation" if any_external else "composite_stored"
    )
    record_ids = tuple(rid for c in inside for rid in c.record_ids)

    composite = _UnifiedObservation(
        source_type=inside[0].source_type,
        origin=origin,
        verification_status=status,
        is_verified_stored_record=all_verified_stored,
        record_ids=record_ids,
        source_reference=None,
        period_start=target_start,
        period_end=target_end,
        period_type="custom",
        currency=inside[0].currency,
        revenue=quantize_money(sum((c.revenue for c in inside), ZERO)),
        expenses=(
            quantize_money(sum((c.expenses for c in inside if c.expenses is not None), ZERO))
            if all_expenses
            else None
        ),
        net_profit=(
            quantize_money(sum((c.net_profit for c in inside if c.net_profit is not None), ZERO))
            if all_np
            else None
        ),
    )
    return composite, inside


def run_triangulation(
    stored_records: list[NormalizedStoredRecord],
    external_observations: list[ExternalFinancialObservationInput] | None = None,
    *,
    expected_currency: str | None = None,
    max_variance_percent: Decimal | None = None,
) -> TriangulationResponse:
    """Compare cross-source observations strictly across aligned comparable periods."""
    externals = external_observations or []
    warnings: list[str] = []
    assumptions: list[str] = [
        "Only exact period matches or exact contiguous same-source composites are compared in variance calculations.",
        "External observations are always treated as unverified and never count as stored records or debt obligations.",
        "Database constraint uq_financial_records_business_period currently prevents storing two DB rows with identical (business_id, period_start, period_end, period_type) and different source_type values.",
        "discrepancy_flag remains null unless the caller supplies max_variance_percent.",
    ]

    unified: list[_UnifiedObservation] = []
    for rec in stored_records:
        unified.append(
            _UnifiedObservation(
                source_type=rec.source_type,
                origin="stored_record",
                verification_status=rec.verification_status,
                is_verified_stored_record=rec.verification_status == "verified",
                record_ids=(rec.id,),
                source_reference=None,
                period_start=rec.period_start,
                period_end=rec.period_end,
                period_type=rec.period_type,
                currency=rec.currency,
                revenue=rec.revenue,
                expenses=rec.expenses,
                net_profit=rec.net_profit,
            )
        )

    for ext in externals:
        unified.append(
            _UnifiedObservation(
                source_type=ext.source_type,
                origin="external_observation",
                verification_status="unverified",
                is_verified_stored_record=False,
                record_ids=(),
                source_reference=ext.source_reference,
                period_start=ext.period_start,
                period_end=ext.period_end,
                period_type=ext.period_type,
                currency=ext.currency.upper(),
                revenue=ext.revenue,
                expenses=ext.expenses,
                net_profit=ext.net_profit,
            )
        )

    canonical_obs = sorted(
        [
            {
                "source_type": o.source_type,
                "origin": o.origin,
                "verification_status": o.verification_status,
                "is_verified_stored_record": o.is_verified_stored_record,
                "record_ids": sorted(o.record_ids),
                "source_reference": o.source_reference or "",
                "period_start": o.period_start.isoformat(),
                "period_end": o.period_end.isoformat(),
                "period_type": o.period_type,
                "currency": o.currency,
                "revenue": canonical_decimal_str(o.revenue),
                "expenses": canonical_decimal_str(o.expenses),
                "net_profit": canonical_decimal_str(o.net_profit),
            }
            for o in unified
        ],
        key=lambda item: (
            item["currency"],
            item["period_start"],
            item["period_end"],
            item["period_type"],
            item["source_type"],
            item["origin"],
            item["verification_status"],
            ",".join(item["record_ids"]),
            item["source_reference"],
            item["revenue"] or "",
            item["expenses"] or "",
            item["net_profit"] or "",
        ),
    )
    fingerprint = compute_input_fingerprint(
        {
            "module": "triangulation",
            "engine_version": ENGINE_VERSION,
            "expected_currency": expected_currency,
            "max_variance_percent": canonical_decimal_str(max_variance_percent),
            "observations": canonical_obs,
        }
    )
    repro = ReproducibilityMeta(
        engine_version=ENGINE_VERSION,
        rounding_policy=ROUNDING_POLICY,
        working_precision=WORKING_PRECISION,
        input_fingerprint=fingerprint,
    )

    if not unified:
        return TriangulationResponse(
            status="insufficient_data",
            comparable_group_count=0,
            independent_source_count=0,
            threshold_applied_percent=(
                quantize_percent(max_variance_percent) if max_variance_percent is not None else None
            ),
            warnings=["No financial observations available for cross-source triangulation."],
            assumptions=assumptions,
            reproducibility=repro,
        )

    non_comparable: list[NonComparableObservation] = []
    # Currency filter: isolate mismatched currencies explicitly.
    anchor_currency = expected_currency.upper() if expected_currency else None
    if anchor_currency is None:
        distinct_currencies = sorted({o.currency for o in unified})
        if len(distinct_currencies) == 1:
            anchor_currency = distinct_currencies[0]

    currency_ok: list[_UnifiedObservation] = []
    for obs in unified:
        if anchor_currency is not None and obs.currency != anchor_currency:
            non_comparable.append(
                NonComparableObservation(
                    source_type=obs.source_type,  # type: ignore[arg-type]
                    origin="external_observation" if obs.origin == "external_observation" else "stored_record",
                    verification_status=obs.verification_status,  # type: ignore[arg-type]
                    is_verified_stored_record=obs.is_verified_stored_record,
                    record_id=obs.record_ids[0] if obs.record_ids else None,
                    source_reference=obs.source_reference,
                    period_start=obs.period_start,
                    period_end=obs.period_end,
                    period_type=obs.period_type,  # type: ignore[arg-type]
                    currency=obs.currency,
                    reason="currency_mismatch",
                    detail=f"Observation currency {obs.currency} does not match expected currency {anchor_currency}.",
                )
            )
            warnings.append(
                f"Excluded {obs.source_type} ({obs.period_start}..{obs.period_end}) from triangulation due to currency mismatch ({obs.currency} != {anchor_currency})."
            )
        else:
            currency_ok.append(obs)

    # Group by exact (currency, period_start, period_end).
    exact_groups: dict[tuple[str, date, date], list[_UnifiedObservation]] = defaultdict(list)
    by_currency_source: dict[tuple[str, str], list[_UnifiedObservation]] = defaultdict(list)
    for obs in currency_ok:
        exact_groups[(obs.currency, obs.period_start, obs.period_end)].append(obs)
        by_currency_source[(obs.currency, obs.source_type)].append(obs)

    consumed_ids: set[int] = set()
    period_comparisons: list[PeriodTriangulationComparison] = []
    all_compared_sources: set[str] = set()

    for (curr, p_start, p_end) in sorted(exact_groups.keys()):
        group_obs = list(exact_groups[(curr, p_start, p_end)])
        present_sources = {o.source_type for o in group_obs}
        comparability_mode: TriangulationComparabilityMode = "exact_period"

        # Try exact contiguous same-source composition from other sources covering [p_start, p_end].
        candidate_sources = {s for (c, s) in by_currency_source.keys() if c == curr and s not in present_sources}
        composed_parts: list[_UnifiedObservation] = []
        for other_source in sorted(candidate_sources):
            other_obs = by_currency_source[(curr, other_source)]
            composite, parts = _try_compose_contiguous_span(other_obs, p_start, p_end)
            if composite is not None:
                group_obs.append(composite)
                composed_parts.extend(parts)
                comparability_mode = "composite_contiguous_period"

        distinct_sources = sorted({o.source_type for o in group_obs})
        if len(distinct_sources) < 2:
            continue

        # Mark exact observations and composite constituents as consumed.
        for o in exact_groups[(curr, p_start, p_end)]:
            consumed_ids.add(id(o))
        for p in composed_parts:
            consumed_ids.add(id(p))

        group_warnings: list[str] = []
        if len(exact_groups[(curr, p_start, p_end)]) > len({o.source_type for o in exact_groups[(curr, p_start, p_end)]}):
            group_warnings.append(
                f"Multiple observations from the same source exist for {p_start}..{p_end}; "
                "same-source duplicates do not increase independent_source_count."
            )
        if any(o.origin == "external_observation" for o in group_obs):
            group_warnings.append(
                "Includes unverified external observation(s); not verified stored records."
            )
        if comparability_mode == "composite_contiguous_period":
            group_warnings.append(
                f"Period {p_start}..{p_end} includes contiguous same-source composite total(s)."
            )

        rev_cmp = _compute_metric_comparison(
            "revenue", group_obs, max_variance_percent=max_variance_percent
        )
        exp_cmp = _compute_metric_comparison(
            "expenses", group_obs, max_variance_percent=max_variance_percent
        )
        np_cmp = _compute_metric_comparison(
            "net_profit", group_obs, max_variance_percent=max_variance_percent
        )

        group_flags = [
            f
            for f in (
                rev_cmp.discrepancy_flag if rev_cmp else None,
                exp_cmp.discrepancy_flag if exp_cmp else None,
                np_cmp.discrepancy_flag if np_cmp else None,
            )
            if f is not None
        ]
        group_flag: bool | None = any(group_flags) if group_flags else None
        all_compared_sources.update(distinct_sources)

        period_comparisons.append(
            PeriodTriangulationComparison(
                period_start=p_start,
                period_end=p_end,
                currency=curr,
                comparability_mode=comparability_mode,
                independent_source_count=len(distinct_sources),
                sources_analyzed=distinct_sources,  # type: ignore[arg-type]
                revenue_comparison=rev_cmp,
                expenses_comparison=exp_cmp,
                net_profit_comparison=np_cmp,
                discrepancy_flag=group_flag,
                warnings=group_warnings,
            )
        )

    # Track every remaining observation not part of any comparable group.
    for obs in currency_ok:
        if id(obs) in consumed_ids:
            continue
        same_period_others = [
            o
            for o in exact_groups[(obs.currency, obs.period_start, obs.period_end)]
            if o is not obs
        ]
        if same_period_others and all(o.source_type == obs.source_type for o in same_period_others):
            reason = "same_source_only"
            detail = (
                f"Period {obs.period_start}..{obs.period_end} has multiple observations only from "
                f"'{obs.source_type}'."
            )
        elif any(
            o.source_type != obs.source_type
            and o.period_start <= obs.period_end
            and obs.period_start <= o.period_end
            for o in currency_ok
        ):
            reason = "period_coverage_mismatch"
            detail = (
                f"Overlaps another source but period coverage ({obs.period_start}..{obs.period_end}, "
                f"{obs.period_type}) is not exactly aligned and does not form a contiguous match."
            )
        else:
            reason = "no_matching_cross_source_period"
            detail = (
                f"No independent source covers {obs.period_start}..{obs.period_end}."
            )

        non_comparable.append(
            NonComparableObservation(
                source_type=obs.source_type,  # type: ignore[arg-type]
                origin="external_observation" if obs.origin == "external_observation" else "stored_record",
                verification_status=obs.verification_status,  # type: ignore[arg-type]
                is_verified_stored_record=obs.is_verified_stored_record,
                record_id=obs.record_ids[0] if obs.record_ids else None,
                source_reference=obs.source_reference,
                period_start=obs.period_start,
                period_end=obs.period_end,
                period_type=obs.period_type,  # type: ignore[arg-type]
                currency=obs.currency,
                reason=reason,  # type: ignore[arg-type]
                detail=detail,
            )
        )

    if not period_comparisons:
        warnings.append(
            "Insufficient aligned cross-source observations for triangulation; "
            "at least 2 independent source types must share an exact or contiguously composable period."
        )
        return TriangulationResponse(
            status="insufficient_data",
            comparable_group_count=0,
            independent_source_count=0,
            non_comparable_observations=non_comparable,
            threshold_applied_percent=(
                quantize_percent(max_variance_percent) if max_variance_percent is not None else None
            ),
            warnings=warnings,
            assumptions=assumptions,
            reproducibility=repro,
        )

    if non_comparable:
        warnings.append(
            f"{len(non_comparable)} observation(s) were non-comparable and excluded from variance calculations."
        )

    overall_flags = [
        pc.discrepancy_flag for pc in period_comparisons if pc.discrepancy_flag is not None
    ]
    overall_flag: bool | None = any(overall_flags) if overall_flags else None

    return TriangulationResponse(
        status="computed",
        comparable_group_count=len(period_comparisons),
        independent_source_count=len(all_compared_sources),
        sources_analyzed=sorted(all_compared_sources),  # type: ignore[arg-type]
        period_comparisons=period_comparisons,
        non_comparable_observations=non_comparable,
        discrepancy_flag=overall_flag,
        threshold_applied_percent=(
            quantize_percent(max_variance_percent) if max_variance_percent is not None else None
        ),
        warnings=warnings,
        assumptions=assumptions,
        reproducibility=repro,
    )
