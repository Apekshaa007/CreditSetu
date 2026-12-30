"""Tests for Phase 2 Consent Management, Audit Logging, and RLS/Security boundaries."""

from uuid import uuid4

from fastapi.testclient import TestClient
import pytest

from app.api.deps import get_audit_service, get_user_supabase
from app.core.exceptions import AuditLoggingError
from app.main import create_app
from app.services.audit_service import AuditService, sanitize_audit_metadata
from tests.fakes import (
    FakePostgrestError,
    FakeSupabaseClient,
    InMemoryDatabase,
    make_bearer_token,
    make_test_settings,
)


def _setup_client() -> tuple[TestClient, InMemoryDatabase]:
    db = InMemoryDatabase()
    settings = make_test_settings()
    app = create_app(settings)
    user_client = FakeSupabaseClient(db, is_service=False)
    service_client = FakeSupabaseClient(db, is_service=True)
    app.dependency_overrides[get_user_supabase] = lambda: user_client
    app.dependency_overrides[get_audit_service] = lambda: AuditService(
        settings, service_client=service_client  # type: ignore[arg-type]
    )
    return TestClient(app), db


def test_grant_withdraw_and_preserve_consent_history() -> None:
    client, db = _setup_client()
    user_id = str(uuid4())
    headers = {"Authorization": f"Bearer {make_bearer_token(user_id)}"}

    grant_resp = client.post(
        "/api/v1/consents",
        json={
            "consent_type": "credit_dossier_sharing",
            "purpose": "Share verified credit readiness dossier with partner bank.",
            "policy_version": "v1.0",
        },
        headers=headers,
    )
    assert grant_resp.status_code == 201
    granted = grant_resp.json()
    assert granted["status"] == "granted"
    consent_id = granted["id"]

    withdraw_resp = client.post(
        f"/api/v1/consents/{consent_id}/withdraw",
        json={"reason": "No longer applying for loan"},
        headers=headers,
    )
    assert withdraw_resp.status_code == 201
    withdrawn = withdraw_resp.json()
    assert withdrawn["status"] == "withdrawn"
    assert withdrawn["parent_consent_id"] == consent_id

    # Second withdrawal of the same granted consent must return 409 Conflict.
    dup_withdraw = client.post(
        f"/api/v1/consents/{consent_id}/withdraw",
        headers=headers,
    )
    assert dup_withdraw.status_code == 409

    # History preserves both events; current reflects latest withdrawn status.
    history_resp = client.get("/api/v1/consents/history", headers=headers)
    assert history_resp.status_code == 200
    assert history_resp.json()["count"] == 2

    current_resp = client.get("/api/v1/consents", headers=headers)
    assert current_resp.status_code == 200
    assert current_resp.json()["count"] == 1
    assert current_resp.json()["items"][0]["status"] == "withdrawn"

    # Audit logs endpoint returns the user's audit trail.
    audit_resp = client.get("/api/v1/audit-logs", headers=headers)
    assert audit_resp.status_code == 200
    assert audit_resp.json()["count"] == 2
    assert {item["action"] for item in audit_resp.json()["items"]} == {
        "consent.granted",
        "consent.withdrawn",
    }
    assert len(db.tables["consents"]) == 2


def test_cross_user_consent_withdrawal_is_forbidden() -> None:
    client, _ = _setup_client()
    user_a = str(uuid4())
    user_b = str(uuid4())
    headers_a = {"Authorization": f"Bearer {make_bearer_token(user_a)}"}
    headers_b = {"Authorization": f"Bearer {make_bearer_token(user_b)}"}

    grant_resp = client.post(
        "/api/v1/consents",
        json={
            "consent_type": "data_processing",
            "purpose": "Process MSME operational data for readiness report.",
            "policy_version": "v1.0",
        },
        headers=headers_a,
    )
    assert grant_resp.status_code == 201
    consent_id = grant_resp.json()["id"]

    forbidden = client.post(f"/api/v1/consents/{consent_id}/withdraw", headers=headers_b)
    assert forbidden.status_code == 403


def test_audit_metadata_sanitizer_strips_secrets_and_financials() -> None:
    cleaned = sanitize_audit_metadata(
        {
            "business_type": "retail",
            "jwt": "secret.jwt.token",
            "api_key": "sk-123",
            "password": "pw",
            "revenue": "100000.00",
            "nested": {"access_token": "abc", "state": "MP"},
        }
    )
    assert cleaned == {"business_type": "retail", "nested": {"state": "MP"}}


def test_ordinary_user_cannot_insert_or_update_audit_logs_under_simulated_rls() -> None:
    db = InMemoryDatabase()
    user_client = FakeSupabaseClient(db, is_service=False)

    with pytest.raises(FakePostgrestError) as exc_info:
        user_client.table("audit_logs").insert({"action": "tamper"}).execute()
    assert exc_info.value.code == "42501"

    with pytest.raises(FakePostgrestError) as update_exc:
        user_client.table("audit_logs").update({"action": "tamper"}).execute()
    assert update_exc.value.code == "42501"


def test_failed_audit_logging_aborts_mutating_operation() -> None:
    db = InMemoryDatabase()
    settings = make_test_settings()
    app = create_app(settings)
    user_client = FakeSupabaseClient(db, is_service=False)

    class _FailingAuditService(AuditService):
        def record_event(self, **kwargs: object) -> dict[str, object]:
            raise AuditLoggingError()

    app.dependency_overrides[get_user_supabase] = lambda: user_client
    app.dependency_overrides[get_audit_service] = lambda: _FailingAuditService(settings)
    client = TestClient(app)

    headers = {"Authorization": f"Bearer {make_bearer_token(str(uuid4()))}"}
    resp = client.post(
        "/api/v1/consents",
        json={
            "consent_type": "voice_transcription",
            "purpose": "Transcribe BHASHINI voice input.",
            "policy_version": "v1.0",
        },
        headers=headers,
    )
    assert resp.status_code == 500
    assert resp.json()["error"] == "audit_logging_error"
