"""Deterministic Decimal arithmetic, rounding, and reproducibility helpers.

All monetary and ratio calculations in CreditSetu execute using Python's
``decimal.Decimal`` inside an isolated ``localcontext`` so the global process
Decimal context is never mutated.
"""

from contextlib import contextmanager
from decimal import Decimal, InvalidOperation, ROUND_HALF_UP, localcontext
import hashlib
import json
from typing import Any, Generator

ENGINE_VERSION = "1.0.0"
WORKING_PRECISION = 28
ROUNDING_POLICY = "ROUND_HALF_UP"

MONEY_QUANT = Decimal("0.01")
RATIO_QUANT = Decimal("0.0001")
PERCENT_QUANT = Decimal("0.01")
RATE_QUANT = Decimal("0.00000001")
ZERO_MONEY = Decimal("0.00")
ZERO_RATIO = Decimal("0.0000")
ZERO_PERCENT = Decimal("0.00")
ZERO = Decimal("0")
ONE = Decimal("1")
TWELVE = Decimal("12")
HUNDRED = Decimal("100")


@contextmanager
def engine_decimal_context() -> Generator[None, None, None]:
    """Activate the isolated high-precision Decimal context for calculations."""
    with localcontext() as ctx:
        ctx.prec = WORKING_PRECISION
        ctx.rounding = ROUND_HALF_UP
        yield


def require_decimal(
    value: Any,
    *,
    field_name: str,
    allow_negative: bool = True,
    allow_zero: bool = True,
) -> Decimal:
    """Validate and coerce an exact numeric input into a finite Decimal.

    Rejects ``bool`` and ``float`` values to prevent silent binary rounding drift.
    """
    if isinstance(value, bool):
        raise ValueError(f"{field_name} must be a numeric value, not bool.")
    if isinstance(value, float):
        raise ValueError(f"{field_name} must not be a float; pass Decimal, int, or str.")
    if isinstance(value, Decimal):
        dec = value
    elif isinstance(value, (int, str)):
        try:
            dec = Decimal(str(value).strip())
        except InvalidOperation as exc:
            raise ValueError(f"{field_name} is not a valid decimal number.") from exc
    else:
        raise ValueError(f"{field_name} must be a Decimal, int, or numeric string.")

    if not dec.is_finite():
        raise ValueError(f"{field_name} must be a finite decimal number.")
    if not allow_negative and dec < ZERO:
        raise ValueError(f"{field_name} cannot be negative.")
    if not allow_zero and dec == ZERO:
        raise ValueError(f"{field_name} cannot be zero.")
    return dec


def quantize_money(value: Decimal) -> Decimal:
    """Round a monetary Decimal to 2 decimal places using ROUND_HALF_UP."""
    with engine_decimal_context():
        result = value.quantize(MONEY_QUANT, rounding=ROUND_HALF_UP)
        return ZERO_MONEY if result == ZERO else result


def quantize_ratio(value: Decimal) -> Decimal:
    """Round a ratio Decimal to 4 decimal places using ROUND_HALF_UP."""
    with engine_decimal_context():
        result = value.quantize(RATIO_QUANT, rounding=ROUND_HALF_UP)
        return ZERO_RATIO if result == ZERO else result


def quantize_percent(value: Decimal) -> Decimal:
    """Round a percentage Decimal to 2 decimal places using ROUND_HALF_UP."""
    with engine_decimal_context():
        result = value.quantize(PERCENT_QUANT, rounding=ROUND_HALF_UP)
        return ZERO_PERCENT if result == ZERO else result


def quantize_rate(value: Decimal) -> Decimal:
    """Round a periodic interest rate Decimal to 8 decimal places."""
    with engine_decimal_context():
        result = value.quantize(RATE_QUANT, rounding=ROUND_HALF_UP)
        return Decimal("0.00000000") if result == ZERO else result


def canonical_decimal_str(value: Decimal | None) -> str | None:
    """Return a canonical fixed-point string with trailing zeros stripped (e.g., 12.00 -> '12')."""
    if value is None:
        return None
    if value == ZERO:
        return "0"
    normalized = value.normalize()
    text = format(normalized, "f")
    if "." in text:
        text = text.rstrip("0").rstrip(".")
    return "0" if text in {"-0", ""} else text


def compute_input_fingerprint(payload: Any) -> str:
    """Compute a deterministic SHA-256 fingerprint for canonicalized inputs."""
    canonical = json.dumps(
        payload,
        sort_keys=True,
        separators=(",", ":"),
        default=str,
    )
    return hashlib.sha256(canonical.encode("utf-8")).hexdigest()
