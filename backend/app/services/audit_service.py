"""Controlled server-side audit logging service."""

import logging
from typing import Any, Literal
from uuid import UUID

from supabase import Client

from app.core.config import Settings
from app.core.exceptions import AuditLoggingError, DatabaseConnectionError
from app.services.supabase_client import create_service_supabase_client

logger = logging.getLogger(__name__)

_FORBIDDEN_METADATA_KEYS = frozenset(
    {
        "password",
        "token",
        "access_token",
        "refresh_token",
        "jwt",
        "secret",
        "api_key",
        "authorization",
        "service_role_key",
        "database_url",
        "dsn",
        "revenue",
        "expenses",
        "net_profit",
        "existing_monthly_debt",
    }
)


def sanitize_audit_metadata(metadata: dict[str, Any] | None) -> dict[str, Any]:
    """Strip sensitive credential and financial keys from audit metadata."""
    if not metadata:
        return {}

    cleaned: dict[str, Any] = {}
    for key, value in metadata.items():
        normalized = str(key).strip().lower()
        if normalized in _FORBIDDEN_METADATA_KEYS or any(
            forbidden in normalized for forbidden in ("secret", "password", "token", "key")
        ):
            continue
        if isinstance(value, dict):
            cleaned[str(key)] = sanitize_audit_metadata(value)
        elif isinstance(value, UUID):
            cleaned[str(key)] = str(value)
        else:
            cleaned[str(key)] = value
    return cleaned


class AuditService:
    """Writes immutable audit records using a controlled server-side client."""

    def __init__(
        self,
        settings: Settings,
        *,
        service_client: Client | None = None,
    ) -> None:
        self._settings = settings
        self._service_client = service_client

    def _get_client(self) -> Client:
        if self._service_client is not None:
            return self._service_client
        return create_service_supabase_client(self._settings)

    def record_event(
        self,
        *,
        actor_id: UUID | None,
        action: str,
        entity_type: str,
        entity_id: UUID | None = None,
        outcome: Literal["success", "denied", "failure"] = "success",
        metadata: dict[str, Any] | None = None,
    ) -> dict[str, Any]:
        """Persist an audit log entry. Raises AuditLoggingError on any failure."""
        payload = {
            "actor_id": str(actor_id) if actor_id is not None else None,
            "action": action,
            "entity_type": entity_type,
            "entity_id": str(entity_id) if entity_id is not None else None,
            "outcome": outcome,
            "metadata": sanitize_audit_metadata(metadata),
        }
        try:
            client = self._get_client()
            response = client.table("audit_logs").insert(payload).execute()
            rows = response.data or []
            if not rows:
                raise AuditLoggingError()
            return rows[0]
        except AuditLoggingError:
            raise
        except Exception as exc:
            logger.error("Audit log persistence failed: %s", type(exc).__name__)
            raise AuditLoggingError() from exc

    @staticmethod
    def list_user_audit_logs(
        user_client: Client,
        *,
        actor_id: UUID,
        limit: int = 50,
        offset: int = 0,
    ) -> list[dict[str, Any]]:
        """List audit logs visible to the authenticated user under RLS."""
        try:
            response = (
                user_client.table("audit_logs")
                .select("*")
                .eq("actor_id", str(actor_id))
                .order("created_at", desc=True)
                .range(offset, offset + limit - 1)
                .execute()
            )
            return list(response.data or [])
        except Exception as exc:
            logger.error("Audit log query failed: %s", type(exc).__name__)
            raise DatabaseConnectionError("Unable to retrieve audit logs.") from exc
