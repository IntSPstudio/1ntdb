import re
import unicodedata
from hashlib import sha256


def make_system_name(display_name: str, fallback: str) -> str:
    folded = unicodedata.normalize("NFKD", display_name).casefold()
    plain = "".join(char for char in folded if not unicodedata.combining(char))
    name = re.sub(r"[^a-z0-9]+", "_", plain).strip("_")[:50].rstrip("_")
    return name or fallback + "_" + sha256(display_name.encode("utf-8")).hexdigest()[:16]


def compact_system_name(value: str) -> str:
    return "".join(char for char in value.lower() if char.isalnum())


def compact_name_sql(backend: str) -> str:
    if backend.lower() == "sqlite":
        return "compact_system_name(?)"
    return "REGEXP_REPLACE(LOWER(?), '[^[:alnum:]]', '')"
