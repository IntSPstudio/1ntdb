"""Conservative exact matching against the local Finland extract."""

import sqlite3

from pydantic import ValidationError

from pyintapi.models.portal_map import AddressQuery
from pyintdb.core.address_keys import address_key, normalized
from pyintdb.repositories.finland_addresses import address_candidates, address_index
from pyintdb.repositories.map_repository import MapRepository


def find_coordinates(query: AddressQuery) -> dict:
    with address_index() as db:
        return _matches(db, query)


def _matches(db: sqlite3.Connection, query: AddressQuery) -> dict:
    city = normalized(query.city)
    matches = []
    for row in address_candidates(db, address_key(query.address1)):
        if query.postcode and row["postcode"] and query.postcode != row["postcode"]:
            continue
        if city and row["city"] and city != normalized(row["city"]):
            continue
        verified = bool(query.postcode or city) and (not city or bool(row["city"])) and (
            not query.postcode or bool(row["postcode"])
        )
        matches.append({**row, "verified": verified})
    matches.sort(key=lambda item: (not item["verified"], item["city"], item["postcode"], item["lat"], item["lon"]))
    return {"matches": matches[:25], "total": len(matches)}


def missing_coordinate_matches() -> tuple[int, list[tuple[dict, float, float]]]:
    rows = MapRepository().missing_coordinates()
    updates = []
    with address_index() as db:
        for row in rows:
            try:
                query = AddressQuery(address1=row["address1"] or "", postcode=row["postcode"] or "",
                                     city=row["city"] or "", country=row["country_code"] or row["country"] or "")
            except ValidationError:
                continue
            if not (query.city or query.postcode):
                continue
            result = _matches(db, query)
            if result["total"] != 1:
                continue
            match = result["matches"][0]
            if match["verified"] and -90 <= match["lat"] <= 90 and -180 <= match["lon"] <= 180:
                updates.append((row, match["lat"], match["lon"]))
    return len(rows), updates
