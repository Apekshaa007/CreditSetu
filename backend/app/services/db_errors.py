"""Shared PostgREST / Supabase error mapping helpers."""

import logging
from typing import NoReturn

from app.core.exceptions import (
    AppBaseError,
    AuthorizationError,
    BadRequestError,
    ConflictError,
    DatabaseConnectionError,
)

logger = logging.getLogger(__name__)


def raise_mapped_db_error(exc: Exception, *, context: str) -> NoReturn:
    """Map Supabase/PostgREST errors to safe AppBaseError subclasses without leaking SQL."""
    if isinstance(exc, AppBaseError):
        raise exc

    code = str(getattr(exc, "code", "") or "")
    message = str(getattr(exc, "message", "") or "").lower()

    logger.error("Database operation failed (%s): %s [%s]", context, type(exc).__name__, code)

    if code == "23505" or "duplicate key" in message or "already exists" in message:
        raise ConflictError(f"A conflicting {context} record already exists.") from exc
    if code == "42501" or "row-level security" in message or "permission denied" in message:
        raise AuthorizationError("You are not authorized to access or modify this resource.") from exc
    if code in {"23503", "23514", "22P02"}:
        raise BadRequestError(f"Invalid {context} data or reference.") from exc

    raise DatabaseConnectionError(f"Unable to complete {context} operation.") from exc
