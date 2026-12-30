"""Tests for Phase 2 Financial Records APIs, decimal validation, and ownership."""

from uuid import uuid4

from fastapi.testclient import TestClient

from app.api.deps import get_audit_service, get_user_supabase
from app.main import create_app
from app.services.audit_service import AuditService
from tests.fakes import (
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


def _create_business(client: TestClient, headers: dict[str, str]) -> str:
    resp = client.post(
        "/api/v1/businesses",
        json={
            "business_name": "Narmada Agro Traders",
            "business_type": "trading",
            "state": "Madhya Pradesh",
            "district": "Jabalpur",
        },
        headers=headers,
    )
    assert resp.status_code == 201
    return resp.json()["id"]


def test_create_list_get_and_update_financial_record_with_decimals() -> None:
    client, db = _setup_client()
    owner = str(uuid4())
    headers = {"Authorization": f"Bearer {make_bearer_token(owner)}"}
    business_id = _create_business(client, headers)

    create_resp = client.post(
        "/api/v1/financial-records",
        json={
            "business_id": business_id,
            "period_start": "2026-01-01",
            "period_end": "2026-03-31",
            "period_type": "quarterly",
            "revenue": "450000.75",
            "expenses": "310000.25",
            "net_profit": "140000.50",
            "existing_monthly_debt": "12500.00",
            "source_type": "upi_ledger",
        },
        headers=headers,
    )
    assert create_resp.status_code == 201
    record = create_resp.json()
    assert record["revenue"] == "450000.75"
    assert record["expenses"] == "310000.25"
    assert record["verification_status"] == "unverified"
    record_id = record["id"]

    list_resp = client.get(
        f"/api/v1/financial-records?business_id={business_id}",
        headers=headers,
    )
    assert list_resp.status_code == 200
    assert list_resp.json()["count"] == 1

    get_resp = client.get(f"/api/v1/financial-records/{record_id}", headers=headers)
    assert get_resp.status_code == 200

    patch_resp = client.patch(
        f"/api/v1/financial-records/{record_id}",
        json={"revenue": "460000.00", "notes": "Updated Q1 UPI ledger"},
        headers=headers,
    )
    assert patch_resp.status_code == 200
    assert patch_resp.json()["revenue"] == "460000.00"

    # Audit logs must never duplicate raw financial figures.
    fin_audit = [
        a for a in db.tables["audit_logs"] if a["entity_type"] == "financial_record"
    ]
    assert len(fin_audit) == 2
    assert "450000.75" not in str(fin_audit)


def test_rejects_invalid_financial_values_and_cross_user_access() -> None:
    client, _ = _setup_client()
    owner_a = str(uuid4())
    owner_b = str(uuid4())
    headers_a = {"Authorization": f"Bearer {make_bearer_token(owner_a)}"}
    headers_b = {"Authorization": f"Bearer {make_bearer_token(owner_b)}"}
    business_id = _create_business(client, headers_a)

    # Negative revenue rejected
    neg_resp = client.post(
        "/api/v1/financial-records",
        json={
            "business_id": business_id,
            "period_start": "2026-04-01",
            "period_end": "2026-04-30",
            "period_type": "monthly",
            "revenue": "-100.00",
            "expenses": "50.00",
        },
        headers=headers_a,
    )
    assert neg_resp.status_code == 422

    # period_end < period_start rejected
    bad_dates = client.post(
        "/api/v1/financial-records",
        json={
            "business_id": business_id,
            "period_start": "2026-05-10",
            "period_end": "2026-05-01",
            "period_type": "custom",
            "revenue": "1000.00",
            "expenses": "500.00",
        },
        headers=headers_a,
    )
    assert bad_dates.status_code == 422

    # Create valid record as owner A
    ok_resp = client.post(
        "/api/v1/financial-records",
        json={
            "business_id": business_id,
            "period_start": "2026-04-01",
            "period_end": "2026-04-30",
            "period_type": "monthly",
            "revenue": "120000.00",
            "expenses": "80000.00",
        },
        headers=headers_a,
    )
    assert ok_resp.status_code == 201
    record_id = ok_resp.json()["id"]

    # Owner B cannot create for Owner A's business, read, or update Owner A's record
    assert (
        client.post(
            "/api/v1/financial-records",
            json={
                "business_id": business_id,
                "period_start": "2026-05-01",
                "period_end": "2026-05-31",
                "period_type": "monthly",
                "revenue": "1000.00",
                "expenses": "500.00",
            },
            headers=headers_b,
        ).status_code
        == 403
    )
    assert client.get(f"/api/v1/financial-records/{record_id}", headers=headers_b).status_code == 403
    assert (
        client.patch(
            f"/api/v1/financial-records/{record_id}",
            json={"revenue": "999.00"},
            headers=headers_b,
        ).status_code
        == 403
    )
