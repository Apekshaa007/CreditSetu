"""Pydantic v2 contracts for Phase 5 Financial Intelligence Engine.

All request schemas enforce ``extra="forbid"``. Monetary and ratio values use
exact ``Decimal`` representations (serialized to strings in JSON responses).
"""

from datetime import date
from decimal import Decimal
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, model_validator

from app.schemas.financial import PeriodType, SourceType, VerificationStatus

CalculationStatus = Literal[
    "computed",
    "not_applicable",
    "insufficient_data",
    "invalid_input",
]
BasisClassification = Literal[
    "explicit",
    "adjusted",
    "proxy",
    "unavailable",
]
AdjustmentCompleteness = Literal[
    "complete",
    "incomplete",
    "not_applicable",
]
DebtSource = Literal[
    "explicit_override",
    "latest_stored_record",
    "unavailable",
    "conflict_overlapping_periods",
]
IncomeBasis = Literal[
    "explicit_monthly_income",
    "reported_net_profit",
    "derived_operating_surplus",
]
CadsBasis = Literal[
    "explicit_cads",
    "structured_adjustments",
    "reported_net_profit_proxy",
    "derived_operating_surplus_proxy",
]
PeriodBasis = Literal["monthly", "annual"]
AggregationStatus = Literal[
    "ok",
    "no_records",
    "conflict_overlapping_periods",
    "mixed_currency",
]
TriangulationComparabilityMode = Literal[
    "exact_period",
    "composite_contiguous_period",
]


class ReproducibilityMeta(BaseModel):
    """Deterministic metadata for reproducing any engine calculation."""

    engine_version: str
    rounding_policy: str
    working_precision: int
    input_fingerprint: str


class AmortizationEntry(BaseModel):
    """Single installment row in a reducing-balance amortization schedule."""

    month: int = Field(..., ge=1)
    opening_balance: Decimal
    installment_amount: Decimal
    principal_component: Decimal
    interest_component: Decimal
    closing_balance: Decimal


class EMICalculationRequest(BaseModel):
    """Proposed loan parameters for deterministic reducing-balance EMI calculation."""

    model_config = ConfigDict(extra="forbid")

    principal: Decimal = Field(
        ...,
        gt=Decimal("0"),
        max_digits=15,
        decimal_places=2,
        description="Loan principal amount in currency units.",
    )
    annual_interest_rate_percent: Decimal = Field(
        ...,
        ge=Decimal("0"),
        le=Decimal("100"),
        max_digits=7,
        decimal_places=4,
        description="Annual nominal interest rate percentage (e.g., 12 or 10.50).",
    )
    tenure_months: int = Field(
        ...,
        ge=1,
        le=600,
        description="Loan repayment tenure in months (1 to 600).",
    )
    include_schedule: bool = Field(
        default=False,
        description="Include full month-by-month amortization schedule in response.",
    )


class EMICalculationResponse(BaseModel):
    """Schedule-reconciled EMI calculation output."""

    status: CalculationStatus
    principal: Decimal
    annual_interest_rate_percent: Decimal
    tenure_months: int
    monthly_interest_rate: Decimal
    scheduled_monthly_emi: Decimal
    final_installment_amount: Decimal
    final_rounding_adjustment: Decimal
    total_principal: Decimal
    total_interest: Decimal
    total_payment: Decimal
    ending_balance: Decimal
    schedule_reconciled: bool
    schedule: list[AmortizationEntry] | None = None
    formula: str
    assumptions: list[str] = Field(default_factory=list)
    warnings: list[str] = Field(default_factory=list)
    reproducibility: ReproducibilityMeta


class CADSAdjustmentsInput(BaseModel):
    """Structured monthly adjustments for Cash Available for Debt Service (CADS).

    Every adjustment defaults to ``None`` (not provided) so callers can
    distinguish an explicitly confirmed ``0.00`` from an unknown/omitted field.
    Unknown outflows are never silently assumed to be zero.
    """

    model_config = ConfigDict(extra="forbid")

    base_net_profit: Decimal | None = Field(
        default=None,
        max_digits=15,
        decimal_places=2,
        description="Optional explicit monthly net profit base; falls back to normalized stored net_profit if complete.",
    )
    depreciation_amortization: Decimal | None = Field(
        default=None,
        ge=Decimal("0"),
        max_digits=15,
        decimal_places=2,
        description="Non-cash D&A add-back (None = not provided; 0 = confirmed zero).",
    )
    interest_expense: Decimal | None = Field(
        default=None,
        ge=Decimal("0"),
        max_digits=15,
        decimal_places=2,
        description="Interest expense add-back if already deducted in net profit (None = not provided; 0 = confirmed zero).",
    )
    taxes: Decimal | None = Field(
        default=None,
        ge=Decimal("0"),
        max_digits=15,
        decimal_places=2,
        description="Cash taxes outflow to subtract (None = not provided; 0 = confirmed zero).",
    )
    capex: Decimal | None = Field(
        default=None,
        ge=Decimal("0"),
        max_digits=15,
        decimal_places=2,
        description="Maintenance/cash capital expenditure outflow to subtract (None = not provided; 0 = confirmed zero).",
    )
    working_capital_change: Decimal | None = Field(
        default=None,
        max_digits=15,
        decimal_places=2,
        description="Signed change in working capital: positive = cash outflow subtracted, negative = cash inflow added.",
    )
    owner_drawings: Decimal | None = Field(
        default=None,
        ge=Decimal("0"),
        max_digits=15,
        decimal_places=2,
        description="Owner drawings / household withdrawals to subtract (None = not provided; 0 = confirmed zero).",
    )


class CADSAdjustmentBreakdown(BaseModel):
    """Transparent breakdown distinguishing confirmed zeros from unprovided fields."""

    base_net_profit: Decimal
    base_net_profit_source: Literal["explicit_override", "stored_records"]
    depreciation_amortization: Decimal | None = None
    interest_expense: Decimal | None = None
    taxes: Decimal | None = None
    capex: Decimal | None = None
    working_capital_change: Decimal | None = None
    owner_drawings: Decimal | None = None
    provided_adjustment_fields: list[str] = Field(default_factory=list)
    missing_adjustment_fields: list[str] = Field(default_factory=list)
    adjustment_completeness: AdjustmentCompleteness
    computed_monthly_cads: Decimal


class FOIRCalculationResponse(BaseModel):
    """Deterministic FOIR result separating explicit vs proxy outputs."""

    status: CalculationStatus
    basis_used: IncomeBasis | None = None
    basis_classification: BasisClassification
    is_proxy: bool = False
    is_verified: bool = False
    indicative_only: bool = False
    monthly_income: Decimal | None = None
    debt_source: DebtSource
    debt_source_record_id: UUID | None = None
    existing_monthly_obligations: Decimal | None = None
    other_fixed_monthly_obligations: Decimal
    proposed_monthly_emi: Decimal | None = None
    total_fixed_obligations: Decimal | None = None
    # Populated ONLY when basis_classification == "explicit" (is_proxy == False)
    foir_ratio: Decimal | None = None
    foir_percent: Decimal | None = None
    current_foir_ratio: Decimal | None = None
    current_foir_percent: Decimal | None = None
    # Populated ONLY when is_proxy == True
    indicative_foir_ratio: Decimal | None = None
    indicative_foir_percent: Decimal | None = None
    current_indicative_foir_ratio: Decimal | None = None
    current_indicative_foir_percent: Decimal | None = None
    formula: str
    reason: str | None = None
    warnings: list[str] = Field(default_factory=list)
    assumptions: list[str] = Field(default_factory=list)
    reproducibility: ReproducibilityMeta


class DSCRCalculationResponse(BaseModel):
    """Deterministic DSCR result separating explicit/complete-adjusted vs indicative outputs."""

    status: CalculationStatus
    period_basis: PeriodBasis
    basis_used: CadsBasis | None = None
    basis_classification: BasisClassification
    adjustment_completeness: AdjustmentCompleteness = "not_applicable"
    is_proxy: bool = False
    is_verified: bool = False
    indicative_only: bool = False
    debt_source: DebtSource
    debt_source_record_id: UUID | None = None
    existing_debt_service: Decimal | None = None
    proposed_debt_service: Decimal | None = None
    total_debt_service: Decimal | None = None
    # Populated ONLY when indicative_only == False (explicit or complete adjusted CADS)
    cads: Decimal | None = None
    dscr_ratio: Decimal | None = None
    current_dscr_ratio: Decimal | None = None
    # Populated ONLY when indicative_only == True (proxy OR incomplete adjusted CADS)
    indicative_cads: Decimal | None = None
    indicative_dscr_ratio: Decimal | None = None
    current_indicative_dscr_ratio: Decimal | None = None
    adjustment_breakdown: CADSAdjustmentBreakdown | None = None
    formula: str
    reason: str | None = None
    warnings: list[str] = Field(default_factory=list)
    assumptions: list[str] = Field(default_factory=list)
    reproducibility: ReproducibilityMeta


class ExternalFinancialObservationInput(BaseModel):
    """Caller-supplied cross-source observation strictly for triangulation.

    Intentionally excludes ``verification_status`` and ``existing_monthly_debt``:
    external observations are ALWAYS treated as unverified, never count as stored
    records, and never contribute debt values or aggregation figures.
    """

    model_config = ConfigDict(extra="forbid")

    source_type: SourceType
    source_reference: str | None = Field(
        default=None,
        max_length=120,
        description="Optional short non-sensitive reference label (e.g., 'Q1 GST summary').",
    )
    period_start: date
    period_end: date
    period_type: PeriodType
    currency: str = Field(default="INR", pattern=r"^[A-Z]{3}$")
    revenue: Decimal = Field(..., ge=Decimal("0"), max_digits=15, decimal_places=2)
    expenses: Decimal | None = Field(
        default=None,
        ge=Decimal("0"),
        max_digits=15,
        decimal_places=2,
    )
    net_profit: Decimal | None = Field(
        default=None,
        max_digits=15,
        decimal_places=2,
    )

    @model_validator(mode="after")
    def _validate_dates(self) -> "ExternalFinancialObservationInput":
        if self.period_end < self.period_start:
            raise ValueError("period_end must be greater than or equal to period_start.")
        return self


class TriangulationObservationSummary(BaseModel):
    """Normalized view of an observation participating in triangulation."""

    source_type: SourceType
    origin: Literal["stored_record", "external_observation", "composite_stored"]
    verification_status: VerificationStatus
    is_verified_stored_record: bool
    record_ids: list[str] = Field(default_factory=list)
    source_reference: str | None = None
    period_start: date
    period_end: date
    period_type: PeriodType
    currency: str
    value: Decimal


class MetricComparison(BaseModel):
    """Descriptive cross-source variance summary for a single metric."""

    metric_name: Literal["revenue", "expenses", "net_profit"]
    min_value: Decimal
    max_value: Decimal
    mean_value: Decimal
    median_value: Decimal
    absolute_spread: Decimal
    variance_ratio: Decimal | None = None
    variance_percent: Decimal | None = None
    reference_source: SourceType | None = None
    discrepancy_flag: bool | None = None
    observations: list[TriangulationObservationSummary] = Field(default_factory=list)


class PeriodTriangulationComparison(BaseModel):
    """Triangulation comparison for one aligned comparable date span."""

    period_start: date
    period_end: date
    currency: str
    comparability_mode: TriangulationComparabilityMode
    independent_source_count: int
    sources_analyzed: list[SourceType] = Field(default_factory=list)
    revenue_comparison: MetricComparison | None = None
    expenses_comparison: MetricComparison | None = None
    net_profit_comparison: MetricComparison | None = None
    discrepancy_flag: bool | None = None
    warnings: list[str] = Field(default_factory=list)


class NonComparableObservation(BaseModel):
    """Observation excluded from variance calculations due to non-alignment."""

    source_type: SourceType
    origin: Literal["stored_record", "external_observation"]
    verification_status: VerificationStatus
    is_verified_stored_record: bool
    record_id: str | None = None
    source_reference: str | None = None
    period_start: date
    period_end: date
    period_type: PeriodType
    currency: str
    reason: Literal[
        "period_coverage_mismatch",
        "currency_mismatch",
        "same_source_only",
        "no_matching_cross_source_period",
    ]
    detail: str


class TriangulationResponse(BaseModel):
    """Cross-source cash-flow triangulation output."""

    status: CalculationStatus
    comparable_group_count: int
    independent_source_count: int
    sources_analyzed: list[SourceType] = Field(default_factory=list)
    period_comparisons: list[PeriodTriangulationComparison] = Field(default_factory=list)
    non_comparable_observations: list[NonComparableObservation] = Field(default_factory=list)
    discrepancy_flag: bool | None = None
    threshold_applied_percent: Decimal | None = None
    warnings: list[str] = Field(default_factory=list)
    assumptions: list[str] = Field(default_factory=list)
    reproducibility: ReproducibilityMeta


class PeriodOverlapConflict(BaseModel):
    """Details of two stored records overlapping for aggregation."""

    record_id_a: str
    record_id_b: str
    period_a_start: date
    period_a_end: date
    period_a_type: PeriodType
    source_a: SourceType
    period_b_start: date
    period_b_end: date
    period_b_type: PeriodType
    source_b: SourceType
    overlap_start: date
    overlap_end: date
    overlap_days: int


class AssessmentDataSummary(BaseModel):
    """Summary of stored vs external inputs used in an assessment."""

    stored_record_count: int
    included_aggregation_record_count: int
    excluded_record_count: int
    external_observation_count: int
    records_truncated: bool = False
    record_fetch_limit: int | None = None
    aggregation_status: AggregationStatus
    currency: str | None = None
    covered_months_total: Decimal | None = None
    missing_net_profit_count: int = 0
    has_unverified_records: bool = False
    has_custom_period: bool = False
    debt_source: DebtSource
    debt_source_record_id: UUID | None = None
    debt_values_differ_across_history: bool = False
    overlapping_period_conflicts: list[PeriodOverlapConflict] = Field(default_factory=list)
    source_counts: dict[str, int] = Field(default_factory=dict)
    verification_status_counts: dict[str, int] = Field(default_factory=dict)


class FinancialAssessmentRequest(BaseModel):
    """Request payload for POST /api/v1/financial-intelligence/assessments."""

    model_config = ConfigDict(extra="forbid")

    business_id: UUID
    proposed_loan: EMICalculationRequest | None = None
    explicit_monthly_income: Decimal | None = Field(
        default=None,
        max_digits=15,
        decimal_places=2,
        description="Caller-provided monthly income (classified as explicit, not verified).",
    )
    explicit_existing_monthly_debt: Decimal | None = Field(
        default=None,
        ge=Decimal("0"),
        max_digits=15,
        decimal_places=2,
        description="Caller-provided existing monthly debt override (precedence over stored debt for both FOIR and DSCR).",
    )
    other_fixed_monthly_obligations: Decimal = Field(
        default=Decimal("0.00"),
        ge=Decimal("0"),
        max_digits=15,
        decimal_places=2,
    )
    income_basis: IncomeBasis | None = None
    explicit_cads: Decimal | None = Field(
        default=None,
        max_digits=15,
        decimal_places=2,
        description="Caller-provided monthly CADS (classified as explicit, not verified).",
    )
    cads_adjustments: CADSAdjustmentsInput | None = None
    cads_basis: CadsBasis | None = None
    allow_indicative_proxy: bool = Field(
        default=False,
        description="Explicitly opt into indicative proxy DSCR when no explicit/adjusted CADS exists.",
    )
    dscr_period_basis: PeriodBasis = "monthly"
    period_start: date | None = None
    period_end: date | None = None
    include_unverified: bool = True
    external_observations: list[ExternalFinancialObservationInput] = Field(
        default_factory=list,
        description="Cross-source observations for triangulation only (always treated as unverified; never used for aggregation or debt).",
    )
    max_variance_percent: Decimal | None = Field(
        default=None,
        ge=Decimal("0"),
        le=Decimal("1000"),
        max_digits=7,
        decimal_places=2,
        description="Optional caller-defined triangulation variance threshold percentage.",
    )

    @model_validator(mode="after")
    def _validate_filter_dates(self) -> "FinancialAssessmentRequest":
        if (
            self.period_start is not None
            and self.period_end is not None
            and self.period_end < self.period_start
        ):
            raise ValueError("period_end must be greater than or equal to period_start.")
        return self


class FinancialAssessmentResponse(BaseModel):
    """Comprehensive deterministic financial intelligence assessment."""

    business_id: UUID
    currency: str | None = None
    data_summary: AssessmentDataSummary
    emi: EMICalculationResponse | None = None
    foir: FOIRCalculationResponse
    dscr: DSCRCalculationResponse
    triangulation: TriangulationResponse
    data_quality_flags: list[str] = Field(default_factory=list)
    warnings: list[str] = Field(default_factory=list)
    assumptions: list[str] = Field(default_factory=list)
    reproducibility: ReproducibilityMeta
