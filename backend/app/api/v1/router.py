"""Aggregated router for API v1."""

from fastapi import APIRouter

from app.api.v1.audit_logs import router as audit_logs_router
from app.api.v1.auth import router as auth_router
from app.api.v1.businesses import router as businesses_router
from app.api.v1.consents import router as consents_router
from app.api.v1.financial_intelligence import router as financial_intelligence_router
from app.api.v1.financial_records import router as financial_records_router
from app.api.v1.health import router as health_router

api_router = APIRouter()
api_router.include_router(health_router)
api_router.include_router(auth_router)
api_router.include_router(businesses_router)
api_router.include_router(financial_records_router)
api_router.include_router(financial_intelligence_router)
api_router.include_router(consents_router)
api_router.include_router(audit_logs_router)
