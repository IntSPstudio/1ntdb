"""Canonical storage and human-readable grouping for retail barcodes."""


def compact_barcode(value: str) -> str:
    digits = "".join(value.split())
    if digits.isascii() and digits.isdigit() and len(digits) in (8, 12, 13, 14):
        return digits
    return value


def display_barcode(value: str | None, kind: str | None) -> str | None:
    if not value:
        return value
    digits = compact_barcode(value)
    if not digits.isascii() or not digits.isdigit():
        return value
    groups = {8: (4, 4), 12: (1, 5, 5, 1), 13: (1, 6, 6), 14: (1, 1, 6, 6)}
    widths = groups.get(len(digits))
    if len(digits) == 8 and (kind or "").lower().replace("-", "").replace("_", "") == "upce":
        widths = (1, 6, 1)
    if not widths:
        return value
    start = 0
    parts = []
    for width in widths:
        parts.append(digits[start:start + width])
        start += width
    return " ".join(parts)
