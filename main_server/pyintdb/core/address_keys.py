"""Text normalization shared by the offline index builder and Portal."""

import re
from unicodedata import normalize


def normalized(value: str) -> str:
    return " ".join(normalize("NFC", value).casefold().split())


def address_key(value: str) -> str:
    # Preserve Finnish diacritics, hyphens and numeric street names.
    value = normalized(value).replace("–", "-").replace("−", "-")
    value = re.sub(r"\s*-\s*", "-", value)
    return re.sub(r"(?<=\d) ([a-zåäö])$", r"\1", value)
