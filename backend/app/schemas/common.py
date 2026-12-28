"""Shared Pydantic v2 schemas for API responses."""

from typing import Any

from pydantic import BaseModel, Field


class ErrorResponse(BaseModel):
    """Consistent error envelope returned by exception handlers."""

    error: str = Field(..., description="Machine-readable error category.")
    message: str = Field(..., description="Human-readable error summary.")
    status_code: int = Field(..., description="HTTP status code.")
    path: str = Field(..., description="Request path that triggered the error.")
    details: Any | None = Field(
        default=None,
        description="Optional structured validation or diagnostic details.",
    )
