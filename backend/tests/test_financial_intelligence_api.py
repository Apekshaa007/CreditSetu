"""API integration tests for Phase 5 Financial Intelligence endpoints."""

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


def _create_business_and_record(client: TestClient, headers: dict[str, str]) -> str:
    biz_resp = client.post(
        "/api/v1/businesses",
        json={
            "business_name": "Kaveri Tailoring Studio",
            "business_type": "sole_proprietorship",
            "state": "Madhya Pradesh",
            "district": "Gwalior",
        },
        headers=headers,
    )
    assert biz_resp.status_code == 201
    business_id = biz_resp.json()["id"]

    rec_resp = client.post(
        "/api/v1/financial-records",
        json={
            "business_id": business_id,
            "period_start": "2026-04-01",
            "period_end": "2026-04-30",
            "period_type": "monthly",
            "revenue": "123456.78",
            "expenses": "73456.78",
            "net_profit": "50000.00",
            "existing_monthly_debt": "5000.00",
            "source_type": "bank_statement",
        },
        headers=headers,
    )
    assert rec_resp.status_code == 201
    return business_id


def test_emi_endpoint_requires_auth_and_returns_reconciled_result() -> None:
    client, _ = _setup_client()
    assert (
        client.post(
            "/api/v1/financial-intelligence/emi",
            json={"principal": "100000.00", "annual_interest_rate_percent": "12", "tenure_months": 12},
        ).status_code
        == 401
    )

    headers = {"Authorization": f"Bearer {make_bearer_token(str(uuid4()))}"}
    resp = client.post(
        "/api/v1/financial-intelligence/emi",
        json={
            "principal": "100000.00",
            "annual_interest_rate_percent": "12",
            "tenure_months": 12,
            "include_schedule": False,
        },
        headers=headers,
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["scheduled_monthly_emi"] == "8884.88"
    assert body["final_installment_amount"] == "8884.85"
    assert body["final_rounding_adjustment"] == "-0.03"
    assert body["ending_balance"] == "0.00"
    assert body["schedule_reconciled"] is True
    assert body["schedule"] is None


def test_assessment_endpoint_computes_audits_without_leaking_financial_amounts() -> None:
    client, db = _setup_client()
    owner = str(uuid4())
    headers = {"Authorization": f"Bearer {make_bearer_token(owner)}"}
    business_id = _create_business_and_record(client, headers)

    resp = client.post(
        "/api/v1/financial-intelligence/assessments",
        json={
            "business_id": business_id,
            "proposed_loan": {
                "principal": "100000.00",
                "annual_interest_rate_percent": "12",
                "tenure_months": 12,
            },
            "explicit_monthly_income": "60000.00",
            "cads_adjustments": {
                "depreciation_amortization": "2000.00",
                "taxes": "5000.00",
                "capex": "0.00",
            },
            "external_observations": [
                {
                    "source_type": "self_declared",
                    "source_reference": "Owner notebook Apr",
                    "period_start": "2026-04-01",
                    "period_end": "2026-04-30",
                    "period_type": "monthly",
                    "currency": "INR",
                    "revenue": "110000.00",
                }
            ],
        },
        headers=headers,
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["foir"]["basis_classification"] == "explicit"
    assert data["foir"]["is_verified"] is False
    assert data["dscr"]["basis_classification"] == "adjusted"
    assert data["dscr"]["adjustment_completeness"] == "incomplete"
    assert data["dscr"]["indicative_only"] is True
    assert data["dscr"]["dscr_ratio"] is None
    assert data["dscr"]["indicative_dscr_ratio"] is not None
    assert data["triangulation"]["status"] == "computed"
    assert data["triangulation"]["independent_source_count"] == 2

    # Audit log must exist and must NEVER contain financial amounts.
    assessment_audits = [
        a for a in db.tables["audit_logs"] if a["action"] == "financial_assessment.computed"
    ]
    assert len(assessment_audits) == 1
    audit_str = str(assessment_audits[0])
    for secret_num in ("123456.78", "73456.78", "50000.00", "60000.00", "8884.88", "110000.00"):
        assert secret_num not in audit_str


def test_assessment_rejects_external_verification_status_and_cross_user_access() -> None:
    client, _ = _setup_client()
    owner_a = str(uuid4())
    owner_b = str(uuid4())
    headers_a = {"Authorization": f"Bearer {make_bearer_token(owner_a)}"}
    headers_b = {"Authorization": f"Bearer {make_bearer_token(owner_b)}"}
    business_id = _create_business_and_record(client, headers_a)

    # Attempt to smuggle verification_status="verified" inside external_observations -> 422
    bad_ext = client.post(
        "/api/v1/financial-intelligence/assessments",
        json={
            "business_id": business_id,
            "external_observations": [
                {
                    "source_type": "gst_return",
                    "period_start": "2026-04-01",
                    "period_end": "2026-04-30",
                    "period_type": "monthly",
                    "revenue": "120000.00",
                    "verification_status": "verified",
                }
            ],
        },
        headers=headers_a,
    )
    assert bad_ext.status_code == 422

    # Attempt to smuggle existing_monthly_debt inside external_observations -> 422
    bad_debt_ext = client.post(
        "/api/v1/financial-intelligence/assessments",
        json={
            "business_id": business_id,
            "external_observations": [
                {
                    "source_type": "gst_return",
                    "period_start": "2026-04-01",
                    "period_end": "2026-04-30",
                    "period_type": "monthly",
                    "revenue": "120000.00",
                    "existing_monthly_debt": "1000.00",
                }
            ],
        },
        headers=headers_a,
    )
    assert bad_debt_ext.status_code == 422

    # Cross-user access -> 403; unknown business -> 404
    assert (
        client.post(
            "/api/v1/financial-intelligence/assessments",
            json={"business_id": business_id},
            headers=headers_b,
        ).status_code
        == 403
    )
    assert (
        client.post(
            "/api/v1/financial-intelligence/assessments",
            json={"business_id": str(uuid4())},
            headers=headers_a,
        ).status_code
        == 404
    )


def test_api_serializes_decimals_as_strings() -> None:
    client, _ = _setup_client()
    owner = str(uuid4())
    headers = {"Authorization": f"Bearer {make_bearer_token(owner)}"}
    business_id = _create_business_and_record(client, headers)

    resp = client.post(
        "/api/v1/financial-intelligence/assessments",
        json={
            "business_id": business_id,
            "proposed_loan": {
                "principal": "100000.00",
                "annual_interest_rate_percent": "12",
                "tenure_months": 12,
                "include_schedule": True,
            },
            "explicit_monthly_income": "60000.00",
            "explicit_cads": "30000.00",
        },
        headers=headers,
    )
    assert resp.status_code == 200
    body = resp.json()
    for field in (
        "principal",
        "monthly_interest_rate",
        "scheduled_monthly_emi",
        "final_installment_amount",
        "final_rounding_adjustment",
        "total_principal",
        "total_interest",
        "total_payment",
        "ending_balance",
    ):
        assert isinstance(body["emi"][field], str), f"emi.{field} must serialize as string"
    assert isinstance(body["emi"]["schedule"][0]["principal_component"], str)
    assert isinstance(body["foir"]["foir_ratio"], str)
    assert isinstance(body["foir"]["foir_percent"], str)
    assert isinstance(body["dscr"]["cads"], str)
    assert isinstance(body["dscr"]["dscr_ratio"], str)


def test_assessment_flags_truncated_records_and_logs_in_audit(monkeypatch) -> None:
    from app.services import financial_intelligence_service as fi_service

    monkeypatch.setattr(fi_service, "_FETCH_PAGE_SIZE", 2)
    monkeypatch.setattr(fi_service, "_MAX_FETCH_RECORDS", 4)

    client, db = _setup_client()
    owner = str(uuid4())
    headers = {"Authorization": f"Bearer {make_bearer_token(owner)}"}
    biz_resp = client.post(
        "/api/v1/businesses",
        json={
            "business_name": "Pagination Test Unit",
            "business_type": "sole_proprietorship",
            "state": "Madhya Pradesh",
            "district": "Indore",
        },
        headers=headers,
    )
    assert biz_resp.status_code == 201
    business_id = biz_resp.json()["id"]

    # Create 5 non-overlapping monthly records (> _MAX_FETCH_RECORDS=4).
    months = [
        ("2026-01-01", "2026-01-31"),
        ("2026-02-01", "2026-02-28"),
        ("2026-03-01", "2026-03-31"),
        ("2026-04-01", "2026-04-30"),
        ("2026-05-01", "2026-05-31"),
    ]
    for start, end in months:
        r = client.post(
            "/api/v1/financial-records",
            json={
                "business_id": business_id,
                "period_start": start,
                "period_end": end,
                "period_type": "monthly",
                "revenue": "10000.00",
                "expenses": "5000.00",
                "net_profit": "5000.00",
            },
            headers=headers,
        )
        assert r.status_code == 201

    resp = client.post(
        "/api/v1/financial-intelligence/assessments",
        json={"business_id": business_id},
        headers=headers,
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["data_summary"]["stored_record_count"] == 4
    assert body["data_summary"]["records_truncated"] is True
    assert body["data_summary"]["record_fetch_limit"] == 4
    assert "stored_records_truncated" in body["data_quality_flags"]
    assert any("truncated" in w.lower() for w in body["warnings"])

    audit_entry = [
        a for a in db.tables["audit_logs"] if a["action"] == "financial_assessment.computed"
    ][-1]
    assert audit_entry["metadata"]["records_truncated"] is True


def test_assessment_fails_closed_when_audit_logging_fails() -> None:
    db = InMemoryDatabase()
    settings = make_test_settings()
    app = create_app(settings)
    user_client = FakeSupabaseClient(db, is_service=False)
    # Use a non-service client so audit_logs INSERT fails under simulated RLS.
    app.dependency_overrides[get_user_supabase] = lambda: user_client
    app.dependency_overrides[get_audit_service] = lambda: AuditService(
        settings, service_client=user_client  # type: ignore[arg-type]
    )
    client = TestClient(app)

    owner = str(uuid4())
    headers = {"Authorization": f"Bearer {make_bearer_token(owner)}"}
    biz_id = str(uuid4())
    db.tables["businesses"].append(
        {
            "id": biz_id,
            "user_id": owner,
            "business_name": "Fail Closed Unit",
            "business_type": "trading",
            "state": "Madhya Pradesh",
            "district": "Bhopal",
        }
    )

    resp = client.post(
        "/api/v1/financial-intelligence/assessments",
        json={"business_id": biz_id},
        headers=headers,
    )
    assert resp.status_code == 500
    assert resp.json()["error"] == "audit_logging_error"
