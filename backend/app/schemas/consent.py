"""Pydantic v2 schemas for traceable user consent management."""

from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator

ConsentType = Literal[
    "data_processing",
    "credit_dossier_sharing",
    "voice_transcription",
    "bank_appraisal_sharing",
]
ConsentStatus = Literal["granted", "withdrawn"]


class ConsentCreate(BaseModel):
    """Request payload for granting a user consent."""

    model_config = ConfigDict(extra="forbid")

    business_id: UUID | None = None
    consent_type: ConsentType
    purpose: str = Field(..., min_length=5, max_length=500)
    policy_version: str = Field(..., min_length=1, max_length=50)

    @field_validator("purpose", "policy_version")
    @classmethod
    def _strip_text(cls, value: str) -> str:
        stripped = value.strip()
        if not stripped:
            raise ValueError("Field cannot be blank.")
        return stripped


class ConsentWithdrawRequest(BaseModel):
    """Optional metadata when withdrawing a previously granted consent."""

    model_config = ConfigDict(extra="forbid")

    reason: str | None = Field(default=None, max_length=300)


class ConsentResponse(BaseModel):
    """Immutable consent event record returned by the API."""

    id: UUID
    user_id: UUID
    business_id: UUID | None = None
    consent_type: ConsentType
    purpose: str
    policy_version: str
    status: ConsentStatus
    parent_consent_id: UUID | None = None
    recorded_at: datetime
    created_at: datetime


class ConsentListResponse(BaseModel):
    """List of consent records."""

    items: list[ConsentResponse]
    count: int
