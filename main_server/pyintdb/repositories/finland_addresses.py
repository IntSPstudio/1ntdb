"""Read-only access to the Finnish OSM index. No network fallback."""

from contextlib import closing, contextmanager
from pathlib import Path
import sqlite3

from pyintapi.core.settings import get_settings


def _open_index() -> sqlite3.Connection:
    uri = Path(get_settings().finland_address_file).resolve().as_uri()
    conn = sqlite3.connect(uri + "?mode=ro&immutable=1", uri=True)
    conn.execute("PRAGMA trusted_schema=OFF")
    return conn


def address_count() -> int:
    try:
        with closing(_open_index()) as db:
            meta = dict(db.execute("SELECT name, value FROM metadata WHERE name IN ('count', 'schema')"))
            if meta.get("schema") == "1":
                return int(meta["count"])
    except (OSError, sqlite3.Error, KeyError, TypeError, ValueError):
        pass
    return 0


@contextmanager
def address_index():
    with closing(_open_index()) as db:
        db.row_factory = sqlite3.Row
        yield db


def address_candidates(db: sqlite3.Connection, key: str) -> list[dict]:
    return [dict(row) for row in db.execute("""
        SELECT DISTINCT street, house, postcode, city, lat, lon, source
        FROM addresses WHERE address_key = ?
    """, (key,))]
