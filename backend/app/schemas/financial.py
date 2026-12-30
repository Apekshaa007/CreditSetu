"""Pydantic v2 schemas for business financial records."""

from datetime import date, datetime
from decimal import Decimal
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, model_validator

PeriodType = Literal["monthly", "quarterly", "annual", "custom"]
SourceType = Literal[
    "self_declared",
    "bank_statement",
    "gst_return",
    "upi_ledger",
    "bhashini_voice",
]
VerificationStatus = Literal["unverified", "pending_review", "verified", "rejected"]


class FinancialRecordCreate(BaseModel):
    """Request payload for creating a financial record."""

    model_config = ConfigDict(extra="forbid")

    business_id: UUID
    period_start: date
    period_end: date
    period_type: PeriodType
    currency: str = Field(default="INR", pattern=r"^[A-Z]{3}$")
    revenue: Decimal = Field(..., ge=Decimal("0"), max_digits=15, decimal_places=2)
    expenses: Decimal = Field(..., ge=Decimal("0"), max_digits=15, decimal_places=2)
    net_profit: Decimal | None = Field(default=None, max_digits=15, decimal_places=2)
    existing_monthly_debt: Decimal = Field(
        default=Decimal("0.00"),
        ge=Decimal("0"),
        max_digits=15,
        decimal_places=2,
    )
    source_type: SourceType = "self_declared"
    notes: str | None = Field(default=None, max_length=500)

    @model_validator(mode="after")
    def _validate_period_order(self) -> "FinancialRecordCreate":
        if self.period_end < self.period_start:
            raise ValueError("period_end must be greater than or equal to period_start.")
        return self


class FinancialRecordUpdate(BaseModel):
    """Partial update payload for a financial record."""

    model_config = ConfigDict(extra="forbid")

    revenue: Decimal | None = Field(default=None, ge=Decimal("0"), max_digits=15, decimal_places=2)
    expenses: Decimal | None = Field(default=None, ge=Decimal("0"), max_digits=15, decimal_places=2)
    net_profit: Decimal | None = Field(default=None, max_digits=15, decimal_places=2)
    existing_monthly_debt: Decimal | None = Field(
        default=None,
        ge=Decimal("0"),
        max_digits=15,
        decimal_places=2,
    )
    source_type: SourceType | None = None
    notes: str | None = Field(default=None, max_length=500)


class FinancialRecordResponse(BaseModel):
    """Financial record returned by the API."""

    id: UUID
    business_id: UUID
    user_id: UUID
    period_start: date
    period_end: date
    period_type: PeriodType
    currency: str
    revenue: Decimal
    expenses: Decimal
    net_profit: Decimal | None = None
    existing_monthly_debt: Decimal
    source_type: SourceType
    verification_status: VerificationStatus
    notes: str | None = None
    created_at: datetime
    updated_at: datetime


class FinancialRecordListResponse(BaseModel):
    """Paginated list of financial records."""

    items: list[FinancialRecordResponse]
    count: int
