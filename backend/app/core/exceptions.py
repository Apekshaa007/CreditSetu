"""Centralized FastAPI exception handlers returning structured JSON errors."""

import logging

from fastapi import FastAPI, Request, status
from fastapi.encoders import jsonable_encoder
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.schemas.common import ErrorResponse

logger = logging.getLogger(__name__)


class AppBaseError(Exception):
    """Base application exception rendered as a structured ErrorResponse."""

    def __init__(
        self,
        message: str,
        *,
        status_code: int = status.HTTP_500_INTERNAL_SERVER_ERROR,
        error: str = "application_error",
        headers: dict[str, str] | None = None,
    ) -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code
        self.error = error
        self.headers = headers


class AuthenticationError(AppBaseError):
    """Raised when request authentication is missing, malformed, or invalid."""

    def __init__(self, message: str = "Authentication credentials are invalid.") -> None:
        super().__init__(
            message=message,
            status_code=status.HTTP_401_UNAUTHORIZED,
            error="authentication_error",
            headers={"WWW-Authenticate": "Bearer"},
        )


class AuthorizationError(AppBaseError):
    """Raised when an authenticated user lacks permission for a resource."""

    def __init__(self, message: str = "You do not have permission to access this resource.") -> None:
        super().__init__(
            message=message,
            status_code=status.HTTP_403_FORBIDDEN,
            error="authorization_error",
        )


class ConfigurationError(AppBaseError):
    """Raised when required server configuration is missing or invalid."""

    def __init__(self, message: str = "Server configuration is incomplete.") -> None:
        super().__init__(
            message=message,
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            error="configuration_error",
        )


class DatabaseConnectionError(AppBaseError):
    """Raised when a PostgreSQL or Supabase connection fails."""

    def __init__(self, message: str = "Database service is currently unavailable.") -> None:
        super().__init__(
            message=message,
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            error="database_unavailable",
        )


class BadRequestError(AppBaseError):
    """Raised when a request is syntactically valid but semantically invalid."""

    def __init__(self, message: str = "Invalid request operation.") -> None:
        super().__init__(
            message=message,
            status_code=status.HTTP_400_BAD_REQUEST,
            error="bad_request",
        )


class ResourceNotFoundError(AppBaseError):
    """Raised when a requested resource does not exist or is not accessible."""

    def __init__(self, message: str = "Requested resource was not found.") -> None:
        super().__init__(
            message=message,
            status_code=status.HTTP_404_NOT_FOUND,
            error="not_found",
        )


class ConflictError(AppBaseError):
    """Raised when a request conflicts with an existing record or state."""

    def __init__(self, message: str = "Resource conflict.") -> None:
        super().__init__(
            message=message,
            status_code=status.HTTP_409_CONFLICT,
            error="conflict",
        )


class AuditLoggingError(AppBaseError):
    """Raised when required server-side audit logging fails."""

    def __init__(
        self, message: str = "Operation aborted because audit logging failed."
    ) -> None:
        super().__init__(
            message=message,
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            error="audit_logging_error",
        )


def register_exception_handlers(app: FastAPI) -> None:
    """Register global exception handlers on the FastAPI application."""

    @app.exception_handler(AppBaseError)
    async def app_base_exception_handler(
        request: Request, exc: AppBaseError
    ) -> JSONResponse:
        payload = ErrorResponse(
            error=exc.error,
            message=exc.message,
            status_code=exc.status_code,
            path=request.url.path,
        )
        return JSONResponse(
            status_code=exc.status_code,
            content=payload.model_dump(),
            headers=exc.headers,
        )

    @app.exception_handler(StarletteHTTPException)
    async def http_exception_handler(
        request: Request, exc: StarletteHTTPException
    ) -> JSONResponse:
        payload = ErrorResponse(
            error="http_error",
            message=str(exc.detail),
            status_code=exc.status_code,
            path=request.url.path,
        )
        return JSONResponse(status_code=exc.status_code, content=payload.model_dump())

    @app.exception_handler(RequestValidationError)
    async def validation_exception_handler(
        request: Request, exc: RequestValidationError
    ) -> JSONResponse:
        payload = ErrorResponse(
            error="validation_error",
            message="Request validation failed.",
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            path=request.url.path,
            details=jsonable_encoder(exc.errors()),
        )
        return JSONResponse(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            content=payload.model_dump(),
        )

    @app.exception_handler(Exception)
    async def unhandled_exception_handler(
        request: Request, exc: Exception
    ) -> JSONResponse:
        logger.exception("Unhandled server error on %s", request.url.path, exc_info=exc)
        payload = ErrorResponse(
            error="internal_server_error",
            message="An unexpected error occurred.",
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            path=request.url.path,
        )
        return JSONResponse(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            content=payload.model_dump(),
        )
