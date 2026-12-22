"""Read the configured Geofabrik Shortbread archive without modifying it."""

from contextlib import closing
from pathlib import Path
import sqlite3

from pyintapi.core.settings import get_settings


def _open_archive() -> sqlite3.Connection:
    uri = Path(get_settings().finland_map_file).resolve().as_uri()
    conn = sqlite3.connect(uri + "?mode=ro&immutable=1", uri=True)
    conn.execute("PRAGMA trusted_schema=OFF")
    return conn


def finland_max_zoom() -> int | None:
    try:
        with closing(_open_archive()) as conn:
            metadata = dict(conn.execute("SELECT name, value FROM metadata WHERE name IN ('format', 'maxzoom')"))
            if metadata.get("format") != "pbf":
                return None
            zoom = int(metadata["maxzoom"])
            if 1 <= zoom <= 22 and conn.execute("SELECT 1 FROM tiles WHERE zoom_level=? LIMIT 1", (zoom,)).fetchone():
                return zoom
    except (OSError, sqlite3.Error, KeyError, ValueError, TypeError):
        pass
    return None


def read_finland_tile(z: int, x: int, y: int) -> bytes | None:
    # MBTiles uses a bottom-left origin, while Leaflet uses the top left.
    with closing(_open_archive()) as conn:
        row = conn.execute(
            "SELECT tile_data FROM tiles WHERE zoom_level=? AND tile_column=? AND tile_row=?",
            (z, x, (1 << z) - 1 - y),
        ).fetchone()
        return row[0] if row else None
