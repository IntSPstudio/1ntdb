import sqlite3
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException, Response

from pyintapi.core.auth import require_current_user
from pyintapi.models.portal_map import AddressQuery, GeocodingSettings, MapSettings, MapTile
from pyintapi.services.local_geocoding import find_coordinates, missing_coordinate_matches
from pyintapi.services.map_service import mapped_locations
from pyintdb.repositories.finland_addresses import address_count
from pyintdb.repositories.finland_map import finland_max_zoom, read_finland_tile
from pyintdb.repositories.map_repository import MapRepository

router = APIRouter(prefix="/api/map", tags=["map"])
COASTLINE = Path(__file__).resolve().parents[3] / "frontend/vendor/leaflet/land.geojson"


def map_access(response: Response, user: dict = Depends(require_current_user)) -> dict:
    response.headers["Cache-Control"] = "private, no-store"
    access = MapRepository().access(int(user["sub"]))
    if not access:
        raise HTTPException(403, "Active account required.")
    return {"provider": access["provider"], "can_manage": access["role"] == "admin",
            "geocoding_enabled": bool(access["geocoding_enabled"])}


@router.get("/settings")
def map_settings(access: dict = Depends(map_access)) -> dict:
    return {**access, "finland_max_zoom": finland_max_zoom(), "address_count": address_count(),
            "has_coastline": COASTLINE.is_file()}


@router.put("/settings")
def update_map_settings(data: MapSettings, access: dict = Depends(map_access)) -> dict:
    if not access["can_manage"]:
        raise HTTPException(403, "Administrator required.")
    MapRepository().set_provider(data.provider)
    return map_settings({**access, "provider": data.provider})


def require_map(access: dict) -> None:
    if access["provider"] not in ("local", "osm"):
        raise HTTPException(403, "Map disabled.")


@router.get("/locations")
def map_locations(access: dict = Depends(map_access)) -> dict:
    require_map(access)
    return mapped_locations()


@router.post("/tile", response_class=Response)
def map_tile(tile: MapTile, access: dict = Depends(map_access)) -> Response:
    require_map(access)
    try:
        data = read_finland_tile(tile.z, tile.x, tile.y)
    except (OSError, sqlite3.Error) as exc:
        raise HTTPException(503, "Local map unavailable.") from exc
    headers = {"Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff"}
    if not data:
        return Response(status_code=204, headers=headers)
    if data.startswith(b"\x1f\x8b"):
        headers["Content-Encoding"] = "gzip"
    return Response(data, media_type="application/vnd.mapbox-vector-tile", headers=headers)


@router.put("/settings/geocoding")
def update_geocoding(data: GeocodingSettings, access: dict = Depends(map_access)) -> dict:
    if not access["can_manage"]:
        raise HTTPException(403, "Administrator required.")
    MapRepository().set_geocoding(data.enabled)
    return map_settings({**access, "geocoding_enabled": data.enabled})


def require_geocoding(access: dict) -> None:
    require_map(access)
    if not access["geocoding_enabled"]:
        raise HTTPException(403, "Local address lookup disabled.")


@router.post("/geocode")
def geocode(data: AddressQuery, access: dict = Depends(map_access)) -> dict:
    require_geocoding(access)
    try:
        return find_coordinates(data)
    except (OSError, sqlite3.Error) as exc:
        raise HTTPException(503, "Local address index unavailable.") from exc


@router.post("/geocode/missing")
def geocode_missing(response: Response, user: dict = Depends(require_current_user)) -> dict:
    def check_access() -> None:
        access = map_access(response, user)
        require_geocoding(access)
        if not access["can_manage"]:
            raise HTTPException(403, "Administrator required.")

    check_access()
    try:
        checked, updates = missing_coordinate_matches()
    except (OSError, sqlite3.Error) as exc:
        raise HTTPException(503, "Local lookup unavailable.") from exc
    check_access()
    updated = MapRepository().fill_coordinates(updates)
    return {"checked": checked, "updated": updated, "skipped": checked - updated}
