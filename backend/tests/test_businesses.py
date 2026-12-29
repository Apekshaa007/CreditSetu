"""Tests for Phase 2 Business Profile APIs, validation, and ownership."""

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


def _valid_business_payload(**overrides: object) -> dict[str, object]:
    data: dict[str, object] = {
        "business_name": "Asha Kirana & General Store",
        "business_type": "retail",
        "industry_sector": "FMCG Retail",
        "udyam_registration_number": "UDYAM-MP-01-0012345",
        "state": "Madhya Pradesh",
        "district": "Gwalior",
        "pincode": "474001",
        "contact_phone": "+919876543210",
        "contact_email": "asha@kirana.in",
        "years_in_operation": "4.5",
    }
    data.update(overrides)
    return data


def test_create_retrieve_list_and_update_business() -> None:
    client, db = _setup_client()
    user_id = str(uuid4())
    headers = {"Authorization": f"Bearer {make_bearer_token(user_id)}"}

    create_resp = client.post(
        "/api/v1/businesses",
        json=_valid_business_payload(),
        headers=headers,
    )
    assert create_resp.status_code == 201
    created = create_resp.json()
    assert created["user_id"] == user_id
    assert created["business_name"] == "Asha Kirana & General Store"
    business_id = created["id"]

    me_resp = client.get("/api/v1/businesses/me", headers=headers)
    assert me_resp.status_code == 200
    assert me_resp.json()["id"] == business_id

    list_resp = client.get("/api/v1/businesses", headers=headers)
    assert list_resp.status_code == 200
    assert list_resp.json()["count"] == 1

    get_resp = client.get(f"/api/v1/businesses/{business_id}", headers=headers)
    assert get_resp.status_code == 200

    patch_resp = client.patch(
        f"/api/v1/businesses/{business_id}",
        json={"district": "Indore", "pincode": "452001"},
        headers=headers,
    )
    assert patch_resp.status_code == 200
    assert patch_resp.json()["district"] == "Indore"
    assert [a["action"] for a in db.tables["audit_logs"]] == [
        "business.created",
        "business.updated",
    ]


def test_rejects_invalid_business_payloads_and_extra_user_id() -> None:
    client, _ = _setup_client()
    headers = {"Authorization": f"Bearer {make_bearer_token(str(uuid4()))}"}

    # Extra user_id in request body must be rejected (extra="forbid").
    spoof_resp = client.post(
        "/api/v1/businesses",
        json=_valid_business_payload(user_id=str(uuid4())),
        headers=headers,
    )
    assert spoof_resp.status_code == 422

    bad_udyam = client.post(
        "/api/v1/businesses",
        json=_valid_business_payload(udyam_registration_number="INVALID-123"),
        headers=headers,
    )
    assert bad_udyam.status_code == 422

    bad_pin = client.post(
        "/api/v1/businesses",
        json=_valid_business_payload(pincode="012345"),
        headers=headers,
    )
    assert bad_pin.status_code == 422


def test_duplicate_business_name_returns_409_and_cross_user_returns_403() -> None:
    client, db = _setup_client()
    owner_a = str(uuid4())
    owner_b = str(uuid4())
    headers_a = {"Authorization": f"Bearer {make_bearer_token(owner_a)}"}
    headers_b = {"Authorization": f"Bearer {make_bearer_token(owner_b)}"}

    first = client.post("/api/v1/businesses", json=_valid_business_payload(), headers=headers_a)
    assert first.status_code == 201
    business_id = first.json()["id"]

    dup = client.post("/api/v1/businesses", json=_valid_business_payload(), headers=headers_a)
    assert dup.status_code == 409
    assert dup.json()["error"] == "conflict"

    forbidden_get = client.get(f"/api/v1/businesses/{business_id}", headers=headers_b)
    assert forbidden_get.status_code == 403
    assert forbidden_get.json()["error"] == "authorization_error"

    forbidden_patch = client.patch(
        f"/api/v1/businesses/{business_id}",
        json={"district": "Bhopal"},
        headers=headers_b,
    )
    assert forbidden_patch.status_code == 403
    assert any(a["action"] == "business.access_denied" for a in db.tables["audit_logs"])
