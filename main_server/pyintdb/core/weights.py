"""Mass units and catalog net weight used for price comparisons."""

from decimal import Decimal, InvalidOperation

GRAMS_PER_UNIT = {symbol: Decimal(factor) for symbol, factor in {
    "mg": "0.001", "g": "1", "kg": "1000", "lb": "453.59237", "oz": "28.349523125",
}.items()}


def net_weight(quantity, unit, extra):
    """Return a positive net weight and its unit, preserving catalog precision."""
    try:
        if unit in GRAMS_PER_UNIT and quantity is not None and Decimal(str(quantity)) > 0:
            return Decimal(str(quantity)), unit
        unit = extra.get("gross_weight_unit")
        if unit in GRAMS_PER_UNIT and extra.get("tare_weight") is not None:
            gross = Decimal(str(extra.get("gross_weight")))
            tare = Decimal(str(extra["tare_weight"]))
            if gross.is_finite() and 0 <= tare < gross:
                return gross - tare, unit
    except InvalidOperation:
        pass
    return None, None


def kilograms(value, unit):
    if unit in GRAMS_PER_UNIT and value is not None and value > 0:
        return Decimal(str(value)) * GRAMS_PER_UNIT[unit] / 1000
    return None


def litres(value, unit):
    factors = {"l": Decimal("1"), "dl": Decimal("0.1"), "cl": Decimal("0.01"), "ml": Decimal("0.001")}
    factor = factors.get((unit or "").lower())
    if factor and value is not None and value > 0:
        return Decimal(str(value)) * factor
    return None
