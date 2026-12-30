"""Period normalization, filtering, overlap detection, and debt selection helpers.

Locked Phase 5 rules:
- Custom period normalization uses ``days / 30.4375`` with an explicit
  approximation warning.
- Overlapping stored records are REJECTED for aggregation (never auto-selected).
- ``existing_monthly_debt`` is taken from the single most recent valid record
  ordered by ``(period_end DESC, updated_at DESC, id DESC)`` and NEVER summed.
- ``rejected`` records are always excluded by default.
"""

from dataclasses import dataclass, field
from datetime import date, datetime
from decimal import Decimal
from typing import Any
from uuid import UUID

from app.engines.decimal_utils import (
    ZERO,
    engine_decimal_context,
    quantize_money,
    require_decimal,
)
from app.schemas.financial_intelligence import (
    AggregationStatus,
    DebtSource,
    PeriodOverlapConflict,
)

CUSTOM_DAYS_PER_MONTH = Decimal("30.4375")


@dataclass(frozen=True)
class NormalizedStoredRecord:
    """Typed, immutable representation of a stored ``financial_records`` row."""

    id: str
    business_id: str
    period_start: date
    period_end: date
    period_type: str
    currency: str
    revenue: Decimal
    expenses: Decimal
    net_profit: Decimal | None
    existing_monthly_debt: Decimal
    source_type: str
    verification_status: str
    updated_at: datetime | None
    months_factor: Decimal
    is_custom_approx: bool


@dataclass
class PreparedAggregationData:
    """Result of validating and normalizing stored financial records for aggregation."""

    status: AggregationStatus
    currency: str | None = None
    stored_record_count: int = 0
    included_records: list[NormalizedStoredRecord] = field(default_factory=list)
    excluded_record_count: int = 0
    triangulation_candidates: list[NormalizedStoredRecord] = field(default_factory=list)
    conflicts: list[PeriodOverlapConflict] = field(default_factory=list)
    covered_months_total: Decimal | None = None
    monthly_revenue: Decimal | None = None
    monthly_expenses: Decimal | None = None
    monthly_operating_surplus: Decimal | None = None
    monthly_net_profit: Decimal | None = None
    all_have_net_profit: bool = False
    missing_net_profit_count: int = 0
    has_unverified_records: bool = False
    has_custom_period: bool = False
    debt_source: DebtSource = "unavailable"
    debt_source_record_id: UUID | None = None
    latest_existing_monthly_debt: Decimal | None = None
    debt_values_differ_across_history: bool = False
    source_counts: dict[str, int] = field(default_factory=dict)
    verification_status_counts: dict[str, int] = field(default_factory=dict)
    warnings: list[str] = field(default_factory=list)
    flags: list[str] = field(default_factory=list)


def _parse_date(value: Any, field_name: str) -> date:
    if isinstance(value, date) and not isinstance(value, datetime):
        return value
    if isinstance(value, str):
        return date.fromisoformat(value.strip())
    raise ValueError(f"{field_name} must be a date or ISO date string.")


def _parse_datetime(value: Any) -> datetime | None:
    if value is None:
        return None
    if isinstance(value, datetime):
        return value
    if isinstance(value, str):
        raw = value.strip()
        if raw.endswith("Z"):
            raw = raw[:-1] + "+00:00"
        return datetime.fromisoformat(raw)
    return None


def compute_months_factor(
    period_start: date,
    period_end: date,
    period_type: str,
) -> tuple[Decimal, bool, str | None]:
    """Compute month-equivalent divisor for a record's inclusive date span."""
    days = (period_end - period_start).days + 1
    if days <= 0:
        raise ValueError("period_end must be greater than or equal to period_start.")

    if period_type == "monthly":
        warning = (
            f"Monthly record ({period_start}..{period_end}) spans {days} days (expected 28-31)."
            if days < 28 or days > 31
            else None
        )
        return Decimal("1"), False, warning

    if period_type == "quarterly":
        warning = (
            f"Quarterly record ({period_start}..{period_end}) spans {days} days (expected 89-92)."
            if days < 89 or days > 92
            else None
        )
        return Decimal("3"), False, warning

    if period_type == "annual":
        warning = (
            f"Annual record ({period_start}..{period_end}) spans {days} days (expected 365-366)."
            if days < 365 or days > 366
            else None
        )
        return Decimal("12"), False, warning

    # Locked decision 1: custom periods use days / 30.4375 with explicit warning.
    with engine_decimal_context():
        factor = Decimal(days) / CUSTOM_DAYS_PER_MONTH
    warning = (
        f"Custom period ({period_start}..{period_end}, {days} days) normalized using "
        "days / 30.4375 approximation."
    )
    return factor, True, warning


def normalize_stored_record(raw: dict[str, Any]) -> tuple[NormalizedStoredRecord, str | None]:
    """Parse and validate a raw ``financial_records`` dict into a normalized record."""
    period_start = _parse_date(raw["period_start"], "period_start")
    period_end = _parse_date(raw["period_end"], "period_end")
    period_type = str(raw["period_type"])
    months_factor, is_custom_approx, period_warning = compute_months_factor(
        period_start, period_end, period_type
    )
    revenue = require_decimal(raw["revenue"], field_name="revenue", allow_negative=False)
    expenses = require_decimal(raw["expenses"], field_name="expenses", allow_negative=False)
    raw_np = raw.get("net_profit")
    net_profit = (
        require_decimal(raw_np, field_name="net_profit", allow_negative=True)
        if raw_np is not None
        else None
    )
    debt = require_decimal(
        raw.get("existing_monthly_debt", Decimal("0.00")),
        field_name="existing_monthly_debt",
        allow_negative=False,
    )
    record = NormalizedStoredRecord(
        id=str(raw["id"]),
        business_id=str(raw["business_id"]),
        period_start=period_start,
        period_end=period_end,
        period_type=period_type,
        currency=str(raw.get("currency") or "INR").upper(),
        revenue=revenue,
        expenses=expenses,
        net_profit=net_profit,
        existing_monthly_debt=debt,
        source_type=str(raw.get("source_type") or "self_declared"),
        verification_status=str(raw.get("verification_status") or "unverified"),
        updated_at=_parse_datetime(raw.get("updated_at") or raw.get("created_at")),
        months_factor=months_factor,
        is_custom_approx=is_custom_approx,
    )
    return record, period_warning


def detect_period_overlaps(
    records: list[NormalizedStoredRecord],
) -> list[PeriodOverlapConflict]:
    """Detect all pairwise date overlaps in stored records (inclusive boundaries)."""
    ordered = sorted(
        records,
        key=lambda r: (r.period_start, r.period_end, r.period_type, r.source_type, r.id),
    )
    conflicts: list[PeriodOverlapConflict] = []
    for i in range(len(ordered)):
        a = ordered[i]
        for j in range(i + 1, len(ordered)):
            b = ordered[j]
            if b.period_start > a.period_end:
                break
            overlap_start = max(a.period_start, b.period_start)
            overlap_end = min(a.period_end, b.period_end)
            overlap_days = (overlap_end - overlap_start).days + 1
            if overlap_days > 0:
                conflicts.append(
                    PeriodOverlapConflict(
                        record_id_a=a.id,
                        record_id_b=b.id,
                        period_a_start=a.period_start,
                        period_a_end=a.period_end,
                        period_a_type=a.period_type,  # type: ignore[arg-type]
                        source_a=a.source_type,  # type: ignore[arg-type]
                        period_b_start=b.period_start,
                        period_b_end=b.period_end,
                        period_b_type=b.period_type,  # type: ignore[arg-type]
                        source_b=b.source_type,  # type: ignore[arg-type]
                        overlap_start=overlap_start,
                        overlap_end=overlap_end,
                        overlap_days=overlap_days,
                    )
                )
    return conflicts


def prepare_aggregation_data(
    raw_records: list[dict[str, Any]],
    *,
    period_start: date | None = None,
    period_end: date | None = None,
    include_unverified: bool = True,
) -> PreparedAggregationData:
    """Filter, validate, detect overlaps, and aggregate stored financial records."""
    result = PreparedAggregationData(
        status="no_records",
        stored_record_count=len(raw_records),
    )
    if not raw_records:
        return result

    normalized_all: list[NormalizedStoredRecord] = []
    period_warnings_by_id: dict[str, str] = {}
    for raw in raw_records:
        rec, p_warn = normalize_stored_record(raw)
        normalized_all.append(rec)
        if p_warn:
            period_warnings_by_id[rec.id] = p_warn
        result.verification_status_counts[rec.verification_status] = (
            result.verification_status_counts.get(rec.verification_status, 0) + 1
        )
        result.source_counts[rec.source_type] = result.source_counts.get(rec.source_type, 0) + 1

    included: list[NormalizedStoredRecord] = []
    for rec in normalized_all:
        if rec.verification_status == "rejected":
            result.excluded_record_count += 1
            result.warnings.append(f"Excluded rejected record {rec.id}.")
            continue
        if not include_unverified and rec.verification_status != "verified":
            result.excluded_record_count += 1
            continue
        if period_start is not None or period_end is not None:
            starts_ok = period_start is None or rec.period_start >= period_start
            ends_ok = period_end is None or rec.period_end <= period_end
            if not (starts_ok and ends_ok):
                # Check partial intersection to warn explicitly.
                intersects_start = period_start is None or rec.period_end >= period_start
                intersects_end = period_end is None or rec.period_start <= period_end
                if intersects_start and intersects_end:
                    result.warnings.append(
                        f"Record {rec.id} ({rec.period_start}..{rec.period_end}) partially intersects "
                        "the requested date filter and was excluded under strict containment."
                    )
                result.excluded_record_count += 1
                continue
        included.append(rec)

    # All eligible non-rejected records remain available for cross-source triangulation.
    result.triangulation_candidates = list(included)

    if not included:
        result.status = "no_records"
        return result

    currencies = sorted({r.currency for r in included})
    if len(currencies) > 1:
        result.status = "mixed_currency"
        result.included_records = included
        result.warnings.append(
            f"Mixed currencies detected ({', '.join(currencies)}); aggregation is blocked without FX conversion."
        )
        result.flags.append("mixed_currency")
        return result

    result.currency = currencies[0]
    result.included_records = included

    for rec in included:
        if rec.verification_status != "verified":
            result.has_unverified_records = True
        if rec.is_custom_approx:
            result.has_custom_period = True
        if rec.id in period_warnings_by_id:
            result.warnings.append(period_warnings_by_id[rec.id])
        if rec.net_profit is None:
            result.missing_net_profit_count += 1

    if result.has_unverified_records:
        result.flags.append("contains_unverified_records")
    if result.has_custom_period:
        result.flags.append("custom_period_approximation")
    if result.missing_net_profit_count > 0:
        result.flags.append("missing_net_profit")

    conflicts = detect_period_overlaps(included)
    if conflicts:
        result.status = "conflict_overlapping_periods"
        result.conflicts = conflicts
        result.debt_source = "conflict_overlapping_periods"
        result.flags.append("overlapping_period_conflict")
        result.warnings.append(
            f"Detected {len(conflicts)} overlapping stored period conflict(s). "
            "Aggregation is rejected without auto-selecting a subset; independent cross-source "
            "triangulation can still run."
        )
        return result

    result.status = "ok"

    # Weighted monthly averages across non-overlapping stored periods.
    with engine_decimal_context():
        total_months = sum((r.months_factor for r in included), ZERO)
        total_revenue = sum((r.revenue for r in included), ZERO)
        total_expenses = sum((r.expenses for r in included), ZERO)
        result.covered_months_total = quantize_money(total_months)
        result.monthly_revenue = quantize_money(total_revenue / total_months)
        result.monthly_expenses = quantize_money(total_expenses / total_months)
        result.monthly_operating_surplus = quantize_money(
            (total_revenue - total_expenses) / total_months
        )

        result.all_have_net_profit = result.missing_net_profit_count == 0
        if result.all_have_net_profit:
            total_np = sum((r.net_profit for r in included if r.net_profit is not None), ZERO)
            result.monthly_net_profit = quantize_money(total_np / total_months)
        elif result.missing_net_profit_count < len(included):
            result.warnings.append(
                f"net_profit is missing on {result.missing_net_profit_count} of {len(included)} "
                "records; partial net_profit values are not mixed or extrapolated."
            )

    # Locked decision 2: existing_monthly_debt from single most recent valid record.
    # Deterministic ordering: (period_end DESC, updated_at DESC, id DESC).
    def _latest_sort_key(rec: NormalizedStoredRecord) -> tuple[date, float, str]:
        ts = rec.updated_at.timestamp() if rec.updated_at is not None else float("-inf")
        return (rec.period_end, ts, rec.id)

    latest_record = max(included, key=_latest_sort_key)
    result.latest_existing_monthly_debt = quantize_money(latest_record.existing_monthly_debt)
    result.debt_source = "latest_stored_record"
    try:
        result.debt_source_record_id = UUID(latest_record.id)
    except ValueError:
        result.debt_source_record_id = None

    distinct_debts = {quantize_money(r.existing_monthly_debt) for r in included}
    if len(distinct_debts) > 1:
        result.debt_values_differ_across_history = True
        result.warnings.append(
            "existing_monthly_debt differs across historical records; using the most recent valid "
            f"record ({latest_record.id}, period_end={latest_record.period_end}) without summing."
        )

    return result
