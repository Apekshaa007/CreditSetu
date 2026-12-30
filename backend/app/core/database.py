"""PostgreSQL connection helpers for Supabase database access."""

from collections.abc import Generator
from contextlib import contextmanager
import logging
import ssl
from typing import Any
from urllib.parse import parse_qs, unquote, urlparse

import pg8000.dbapi

from app.core.config import Settings
from app.core.exceptions import ConfigurationError, DatabaseConnectionError

logger = logging.getLogger(__name__)


def _parse_database_url(settings: Settings) -> dict[str, Any]:
    dsn = settings.database_url.get_secret_value().strip()
    if not dsn:
        raise ConfigurationError("DATABASE_URL is not configured.")

    parsed = urlparse(dsn)
    if parsed.scheme not in {"postgresql", "postgres"} or not parsed.hostname:
        raise ConfigurationError("DATABASE_URL is not a valid PostgreSQL connection URL.")

    query = parse_qs(parsed.query)
    ssl_mode = (query.get("sslmode", [""])[0] or "").lower()
    ssl_context: ssl.SSLContext | None = None
    if ssl_mode in {"require", "verify-ca", "verify-full"}:
        ssl_context = ssl.create_default_context()

    return {
        "user": unquote(parsed.username or "postgres"),
        "password": unquote(parsed.password or ""),
        "host": parsed.hostname,
        "port": parsed.port or 5432,
        "database": unquote(parsed.path.lstrip("/") or "postgres"),
        "timeout": settings.db_connect_timeout_seconds,
        "ssl_context": ssl_context,
    }


@contextmanager
def get_db_connection(settings: Settings) -> Generator[pg8000.dbapi.Connection, None, None]:
    """Open a short-lived PostgreSQL connection and map connection errors safely."""
    conn_kwargs = _parse_database_url(settings)
    conn: pg8000.dbapi.Connection | None = None
    try:
        conn = pg8000.dbapi.connect(**conn_kwargs)
        yield conn
    except pg8000.dbapi.Error as exc:
        # Log exception class only so connection strings/credentials are never exposed.
        logger.error("PostgreSQL connection error: %s", type(exc).__name__)
        raise DatabaseConnectionError() from exc
    finally:
        if conn is not None:
            conn.close()


def check_database_connectivity(settings: Settings) -> bool:
    """Verify PostgreSQL connectivity by executing a lightweight SELECT 1 probe."""
    with get_db_connection(settings) as conn:
        cur = conn.cursor()
        try:
            cur.execute("SELECT 1")
            row = cur.fetchone()
            return bool(row and row[0] == 1)
        finally:
            cur.close()
