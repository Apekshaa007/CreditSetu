"""Health check response schema."""

from datetime import datetime, timezone

from pydantic import BaseModel, Field


class HealthResponse(BaseModel):
    """Payload returned by GET /api/v1/health."""

    status: str = Field(default="ok", description="Overall API health status.")
    service: str = Field(..., description="Service name.")
    version: str = Field(..., description="API semantic version.")
    environment: str = Field(..., description="Active deployment environment.")
    timestamp: datetime = Field(
        default_factory=lambda: datetime.now(timezone.utc),
        description="UTC timestamp of the health check response.",
    )
