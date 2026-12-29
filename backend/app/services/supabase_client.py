"""Supabase client factories preserving RLS user context."""

import logging

from supabase import Client, ClientOptions, create_client

from app.core.config import Settings
from app.core.exceptions import ConfigurationError, DatabaseConnectionError

logger = logging.getLogger(__name__)


def create_user_supabase_client(settings: Settings, access_token: str) -> Client:
    """Create a Supabase client scoped to the authenticated user's JWT for RLS."""
    supabase_url = settings.supabase_url.strip()
    anon_key = settings.supabase_anon_key.strip()
    if not supabase_url or not anon_key:
        raise ConfigurationError(
            "SUPABASE_URL and SUPABASE_ANON_KEY must be configured."
        )
    if not access_token or not access_token.strip():
        raise ConfigurationError("User access token is required for RLS-scoped client.")

    try:
        options = ClientOptions(
            headers={"Authorization": f"Bearer {access_token.strip()}"},
            auto_refresh_token=False,
            persist_session=False,
        )
        client = create_client(supabase_url, anon_key, options=options)
        client.postgrest.auth(access_token.strip())
        return client
    except Exception as exc:
        logger.error("Failed to initialize user-scoped Supabase client: %s", type(exc).__name__)
        raise DatabaseConnectionError("Unable to initialize Supabase client.") from exc


def create_service_supabase_client(settings: Settings) -> Client:
    """Create a server-only Supabase client using the service-role key.

    WARNING: Service-role clients bypass RLS. Use strictly for server-side
    administrative tasks, never as a substitute for user-scoped RLS queries.
    """
    supabase_url = settings.supabase_url.strip()
    service_key = settings.supabase_service_role_key.get_secret_value().strip()
    if not supabase_url or not service_key:
        raise ConfigurationError(
            "SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be configured."
        )

    try:
        options = ClientOptions(
            auto_refresh_token=False,
            persist_session=False,
        )
        return create_client(supabase_url, service_key, options=options)
    except Exception as exc:
        logger.error("Failed to initialize service Supabase client: %s", type(exc).__name__)
        raise DatabaseConnectionError("Unable to initialize Supabase service client.") from exc
