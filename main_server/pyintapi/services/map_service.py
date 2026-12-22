from pyintdb.repositories.map_repository import MapRepository


def mapped_locations() -> dict:
    rows = MapRepository().locations()
    points = []
    for row in rows:
        try:
            lat, lon = float(row["lat"]), float(row["lon"])
        except (TypeError, ValueError, OverflowError):
            continue
        if -90 <= lat <= 90 and -180 <= lon <= 180:
            points.append({**row, "lat": lat, "lon": lon})
    return {"points": points, "missing": len(rows) - len(points)}
