"""In-memory fake Supabase PostgREST client for isolated Phase 2 unit/API tests.

NOTE: These fakes simulate PostgREST query behavior and ownership checks in memory.
They do NOT replace live PostgreSQL RLS verification against Supabase.
"""

from copy import deepcopy
from datetime import datetime, timezone
from types import SimpleNamespace
from typing import Any
from uuid import uuid4

import jwt

from app.core.config import Settings

TEST_JWT_SECRET = "test-phase2-jwt-secret-key-at-least-32-bytes"
TEST_SUPABASE_URL = "https://phase2-test.supabase.co"
TEST_ISSUER = f"{TEST_SUPABASE_URL}/auth/v1"
TEST_AUDIENCE = "authenticated"


def make_test_settings() -> Settings:
    return Settings(
        app_env="test",
        supabase_url=TEST_SUPABASE_URL,
        supabase_anon_key="test-anon-key",
        supabase_service_role_key="test-service-role-key",
        supabase_jwt_secret=TEST_JWT_SECRET,
        supabase_jwt_audience=TEST_AUDIENCE,
    )


def make_bearer_token(user_id: str, *, role: str = "authenticated") -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "sub": user_id,
        "exp": int(now.timestamp()) + 600,
        "iat": int(now.timestamp()),
        "iss": TEST_ISSUER,
        "aud": TEST_AUDIENCE,
        "role": role,
        "email": f"user-{user_id[:8]}@creditsetu.test",
    }
    return jwt.encode(payload, TEST_JWT_SECRET, algorithm="HS256")


class FakePostgrestError(Exception):
    def __init__(self, code: str, message: str) -> None:
        super().__init__(message)
        self.code = code
        self.message = message


class InMemoryDatabase:
    def __init__(self) -> None:
        self.tables: dict[str, list[dict[str, Any]]] = {
            "businesses": [],
            "financial_records": [],
            "consents": [],
            "audit_logs": [],
        }


class _FakeQuery:
    def __init__(
        self,
        db: InMemoryDatabase,
        table_name: str,
        *,
        is_service: bool,
    ) -> None:
        self._db = db
        self._table_name = table_name
        self._is_service = is_service
        self._op: str = "select"
        self._filters: list[tuple[str, Any]] = []
        self._payload: Any = None
        self._order_col: str | None = None
        self._order_desc: bool = False
        self._limit: int | None = None
        self._range: tuple[int, int] | None = None

    def select(self, *_cols: str) -> "_FakeQuery":
        self._op = "select"
        return self

    def insert(self, payload: dict[str, Any]) -> "_FakeQuery":
        self._op = "insert"
        self._payload = deepcopy(payload)
        return self

    def update(self, payload: dict[str, Any]) -> "_FakeQuery":
        self._op = "update"
        self._payload = deepcopy(payload)
        return self

    def eq(self, col: str, value: Any) -> "_FakeQuery":
        self._filters.append((col, value))
        return self

    def order(self, col: str, *, desc: bool = False) -> "_FakeQuery":
        self._order_col = col
        self._order_desc = desc
        return self

    def limit(self, count: int) -> "_FakeQuery":
        self._limit = count
        return self

    def range(self, start: int, end: int) -> "_FakeQuery":
        self._range = (start, end)
        return self

    def _matches(self, row: dict[str, Any]) -> bool:
        return all(str(row.get(col)) == str(val) for col, val in self._filters)

    def execute(self) -> SimpleNamespace:
        rows = self._db.tables[self._table_name]
        now_iso = datetime.now(timezone.utc).isoformat()

        if self._op == "insert":
            if self._table_name == "audit_logs" and not self._is_service:
                raise FakePostgrestError("42501", "new row violates row-level security policy")

            new_row = deepcopy(self._payload)
            new_row.setdefault("id", str(uuid4()))
            new_row.setdefault("created_at", now_iso)
            if self._table_name in {"businesses", "financial_records"}:
                new_row.setdefault("updated_at", now_iso)
            if self._table_name == "consents":
                new_row.setdefault("recorded_at", now_iso)

            if self._table_name == "businesses":
                for existing in rows:
                    if (
                        existing["user_id"] == new_row["user_id"]
                        and existing["business_name"].strip().lower()
                        == new_row["business_name"].strip().lower()
                    ):
                        raise FakePostgrestError("23505", "duplicate key value violates unique constraint")
            elif self._table_name == "financial_records":
                for existing in rows:
                    if (
                        existing["business_id"] == new_row["business_id"]
                        and existing["period_start"] == new_row["period_start"]
                        and existing["period_end"] == new_row["period_end"]
                        and existing["period_type"] == new_row["period_type"]
                    ):
                        raise FakePostgrestError("23505", "duplicate key value violates unique constraint")

            rows.append(new_row)
            return SimpleNamespace(data=[deepcopy(new_row)])

        if self._op == "update":
            if self._table_name in {"consents", "audit_logs"} and not self._is_service:
                raise FakePostgrestError("42501", "row-level security policy forbids update")

            updated_rows: list[dict[str, Any]] = []
            for row in rows:
                if self._matches(row):
                    row.update(deepcopy(self._payload))
                    row["updated_at"] = now_iso
                    updated_rows.append(deepcopy(row))
            return SimpleNamespace(data=updated_rows)

        # SELECT
        matched = [deepcopy(row) for row in rows if self._matches(row)]
        if self._order_col:
            matched.sort(
                key=lambda r: str(r.get(self._order_col) or ""),
                reverse=self._order_desc,
            )
        if self._range is not None:
            start, end = self._range
            matched = matched[start : end + 1]
        if self._limit is not None:
            matched = matched[: self._limit]
        return SimpleNamespace(data=matched)


class FakeSupabaseClient:
    def __init__(self, db: InMemoryDatabase, *, is_service: bool = False) -> None:
        self._db = db
        self._is_service = is_service

    def table(self, table_name: str) -> _FakeQuery:
        return _FakeQuery(self._db, table_name, is_service=self._is_service)
