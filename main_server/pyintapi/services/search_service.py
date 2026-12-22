import re
from heapq import nsmallest
from typing import Literal

from pyintapi.models.lookup import SearchHit, SearchResponse
from pyintdb.repositories.search_repository import SearchRepository


RESULT_LIMIT = 40
DETAIL_FIELDS = (
    "detail", "brand", "model", "category", "identifiers", "vin", "serial_number",
    "batch_number", "email", "phone", "address1", "address2", "postcode", "city", "country",
)


def _normalize(text: str) -> str:
    return " ".join(re.findall(r"\w+", text.casefold()))


def _rank(query: str, terms: list[str], title: str, detail: str, row: dict) -> int | None:
    name = _normalize(title)
    if query == name or query == _normalize(row["ref"] or ""):
        return 0
    if name.startswith(query):
        return 1
    if query in name:
        return 2
    if all(term in name for term in terms):
        return 3
    context = _normalize(detail)
    if query == context:
        return 4
    if query in context:
        return 5
    remaining = [term for term in terms if term not in name and term not in context]
    if not remaining:
        return 6
    if row.get("body"):
        body = row["body"].casefold()
        if all(term in body for term in remaining):
            return 7 if query in body else 8
    return None


ScanKind = Literal["plate", "vin", "serial"]
SCAN_FIELDS = {
    "plate": ("vehicles", "title"),
    "vin": ("vehicles", "vin"),
    "serial": ("stock_items", "serial_number"),
}


def _scan_key(value: str, kind: ScanKind) -> str:
    if kind == "serial":
        return value.strip().casefold()
    return re.sub(r"[\s‐‑–—-]+", "", value).casefold()


def search_records(query: str, user_id: int, kind: ScanKind | None = None) -> SearchResponse:
    normalized = _normalize(query)
    terms = normalized.split()
    repository = SearchRepository()

    def matches():
        table, field = SCAN_FIELDS[kind] if kind else (None, None)
        key = _scan_key(query, kind) if kind else None
        if not terms or key == "":
            return
        for row in repository.candidates(user_id, table):
            if kind and _scan_key(row.get(field) or "", kind) != key:
                continue
            title = row["title"] or row["ref"] or str(row["id"])
            detail = " · ".join(str(row[key]) for key in DETAIL_FIELDS if row.get(key))
            if kind == "plate" and row.get("country_code"):
                detail = row["country_code"] + (" · " + detail if detail else "")
            rank = 0 if kind else _rank(normalized, terms, title, detail, row)
            if rank is None:
                continue
            hit = SearchHit(
                database=row["database"], table=row["table"], id=row["id"], book_id=row.get("book_id"),
                title=title, ref=row["ref"], detail=detail[:200],
            )
            yield (rank, title.casefold(), row["table"], row["id"]), hit

    best = nsmallest(RESULT_LIMIT + 1, matches(), key=lambda item: item[0])
    return SearchResponse(
        query=query, results=[hit for _, hit in best[:RESULT_LIMIT]], has_more=len(best) > RESULT_LIMIT,
    )
