"""Pydantic v2 schemas for MSME business profiles."""

from datetime import datetime
from decimal import Decimal
import re
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator

_UDYAM_RE = re.compile(r"^UDYAM-[A-Z]{2}-[0-9]{2}-[0-9]{7}$")
_GSTIN_RE = re.compile(r"^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$")
_PINCODE_RE = re.compile(r"^[1-9][0-9]{5}$")
_EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def _strip_optional(value: str | None) -> str | None:
    if value is None:
        return None
    stripped = value.strip()
    return stripped or None


class BusinessCreate(BaseModel):
    """Request payload for creating an MSME business profile."""

    model_config = ConfigDict(extra="forbid")

    business_name: str = Field(..., min_length=2, max_length=150)
    business_type: str = Field(..., min_length=2, max_length=80)
    industry_sector: str | None = Field(default=None, min_length=2, max_length=100)
    udyam_registration_number: str | None = Field(default=None, max_length=30)
    gstin: str | None = Field(default=None, max_length=15)
    state: str = Field(..., min_length=2, max_length=80)
    district: str = Field(..., min_length=2, max_length=80)
    pincode: str | None = Field(default=None, max_length=6)
    contact_phone: str | None = Field(default=None, min_length=7, max_length=20)
    contact_email: str | None = Field(default=None, max_length=254)
    description: str | None = Field(default=None, max_length=1000)
    years_in_operation: Decimal | None = Field(
        default=None,
        ge=Decimal("0"),
        le=Decimal("200"),
        max_digits=4,
        decimal_places=1,
    )

    @field_validator("business_name", "business_type", "state", "district")
    @classmethod
    def _strip_required(cls, value: str) -> str:
        stripped = value.strip()
        if len(stripped) < 2:
            raise ValueError("Field must contain at least 2 non-whitespace characters.")
        return stripped

    @field_validator("udyam_registration_number")
    @classmethod
    def _validate_udyam(cls, value: str | None) -> str | None:
        cleaned = _strip_optional(value)
        if cleaned is None:
            return None
        upper = cleaned.upper()
        if not _UDYAM_RE.match(upper):
            raise ValueError("Invalid Udyam registration number format (expected UDYAM-XX-00-0000000).")
        return upper

    @field_validator("gstin")
    @classmethod
    def _validate_gstin(cls, value: str | None) -> str | None:
        cleaned = _strip_optional(value)
        if cleaned is None:
            return None
        upper = cleaned.upper()
        if not _GSTIN_RE.match(upper):
            raise ValueError("Invalid 15-character GSTIN format.")
        return upper

    @field_validator("pincode")
    @classmethod
    def _validate_pincode(cls, value: str | None) -> str | None:
        cleaned = _strip_optional(value)
        if cleaned is None:
            return None
        if not _PINCODE_RE.match(cleaned):
            raise ValueError("Invalid 6-digit Indian pincode.")
        return cleaned

    @field_validator("contact_email")
    @classmethod
    def _validate_email(cls, value: str | None) -> str | None:
        cleaned = _strip_optional(value)
        if cleaned is None:
            return None
        if not _EMAIL_RE.match(cleaned):
            raise ValueError("Invalid contact email address.")
        return cleaned.lower()


class BusinessUpdate(BaseModel):
    """Partial update payload for an MSME business profile."""

    model_config = ConfigDict(extra="forbid")

    business_name: str | None = Field(default=None, min_length=2, max_length=150)
    business_type: str | None = Field(default=None, min_length=2, max_length=80)
    industry_sector: str | None = Field(default=None, min_length=2, max_length=100)
    udyam_registration_number: str | None = Field(default=None, max_length=30)
    gstin: str | None = Field(default=None, max_length=15)
    state: str | None = Field(default=None, min_length=2, max_length=80)
    district: str | None = Field(default=None, min_length=2, max_length=80)
    pincode: str | None = Field(default=None, max_length=6)
    contact_phone: str | None = Field(default=None, min_length=7, max_length=20)
    contact_email: str | None = Field(default=None, max_length=254)
    description: str | None = Field(default=None, max_length=1000)
    years_in_operation: Decimal | None = Field(
        default=None,
        ge=Decimal("0"),
        le=Decimal("200"),
        max_digits=4,
        decimal_places=1,
    )

    @field_validator("udyam_registration_number")
    @classmethod
    def _validate_udyam(cls, value: str | None) -> str | None:
        return BusinessCreate._validate_udyam(value)

    @field_validator("gstin")
    @classmethod
    def _validate_gstin(cls, value: str | None) -> str | None:
        return BusinessCreate._validate_gstin(value)

    @field_validator("pincode")
    @classmethod
    def _validate_pincode(cls, value: str | None) -> str | None:
        return BusinessCreate._validate_pincode(value)

    @field_validator("contact_email")
    @classmethod
    def _validate_email(cls, value: str | None) -> str | None:
        return BusinessCreate._validate_email(value)


class BusinessResponse(BaseModel):
    """Business profile returned by the API."""

    id: UUID
    user_id: UUID
    business_name: str
    business_type: str
    industry_sector: str | None = None
    udyam_registration_number: str | None = None
    gstin: str | None = None
    state: str
    district: str
    pincode: str | None = None
    contact_phone: str | None = None
    contact_email: str | None = None
    description: str | None = None
    years_in_operation: Decimal | None = None
    created_at: datetime
    updated_at: datetime


class BusinessListResponse(BaseModel):
    """Paginated list of businesses accessible to the caller."""

    items: list[BusinessResponse]
    count: int
