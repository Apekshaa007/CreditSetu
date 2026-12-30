"""Deterministic Financial Intelligence Engine for CreditSetu.

All EMI, FOIR, DSCR, cash-flow triangulation, and financial assessment
calculations execute here using exact ``decimal.Decimal`` arithmetic with
zero external service imports and no hardcoded lender eligibility thresholds.
"""

from app.engines.assessment import run_financial_assessment
from app.engines.decimal_utils import ENGINE_VERSION, ROUNDING_POLICY, WORKING_PRECISION
from app.engines.dscr import calculate_dscr
from app.engines.emi import calculate_emi
from app.engines.foir import calculate_foir
from app.engines.triangulation import run_triangulation

__all__ = [
    "ENGINE_VERSION",
    "ROUNDING_POLICY",
    "WORKING_PRECISION",
    "calculate_emi",
    "calculate_foir",
    "calculate_dscr",
    "run_triangulation",
    "run_financial_assessment",
]
