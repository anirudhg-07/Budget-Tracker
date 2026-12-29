from decimal import Decimal
from typing import Any


def jsonable_money(value: Any) -> Any:
    """Send exact decimals to the browser as plain numbers."""
    if isinstance(value, Decimal):
        return float(value)
    if isinstance(value, dict):
        return {k: jsonable_money(v) for k, v in value.items()}
    if isinstance(value, list):
        return [jsonable_money(v) for v in value]
    return value
