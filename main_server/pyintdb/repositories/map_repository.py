from contextlib import closing
import sqlite3

from pyintapi.core.settings import get_settings
from pyintdb.core.db import db_cursor, sqlite_database_path


class MapRepository:
    def access(self, user_id: int) -> dict | None:
        settings = get_settings()
        query = """
            SELECT users.role, COALESCE(m.provider, 'off') AS provider,
                   COALESCE(m.geocoding_enabled, 0) AS geocoding_enabled
            FROM users LEFT JOIN portal_map_settings m ON m.id = 1
            WHERE users.id = ? AND users.status_id = 1
        """
        # Startup initializes the system schema. Concurrent tile requests must
        # only read the live switch, without repeating SQLite schema writes.
        if settings.db_backend.lower() == "sqlite":
            uri = sqlite_database_path(settings.db_system).resolve().as_uri() + "?mode=ro"
            with closing(sqlite3.connect(uri, uri=True)) as conn:
                conn.row_factory = sqlite3.Row
                row = conn.execute(query, (user_id,)).fetchone()
                return dict(row) if row else None
        with db_cursor(settings.db_system) as cur:
            cur.execute(query, (user_id,))
            return cur.fetchone()

    def set_provider(self, provider: str) -> None:
        settings = get_settings()
        conflict = ("ON CONFLICT(id) DO UPDATE SET provider = excluded.provider"
                    if settings.db_backend.lower() == "sqlite"
                    else "ON DUPLICATE KEY UPDATE provider = VALUES(provider)")
        with db_cursor(settings.db_system) as cur:
            cur.execute("INSERT INTO portal_map_settings (id, provider) VALUES (1, ?) " + conflict, (provider,))

    def set_geocoding(self, enabled: bool) -> None:
        settings = get_settings()
        conflict = ("ON CONFLICT(id) DO UPDATE SET geocoding_enabled = excluded.geocoding_enabled"
                    if settings.db_backend.lower() == "sqlite"
                    else "ON DUPLICATE KEY UPDATE geocoding_enabled = VALUES(geocoding_enabled)")
        with db_cursor(settings.db_system) as cur:
            cur.execute("INSERT INTO portal_map_settings (id, geocoding_enabled) VALUES (1, ?) " + conflict,
                        (enabled,))

    def locations(self) -> list[dict]:
        with db_cursor(get_settings().db_main) as cur:
            cur.execute("""
                SELECT id, name, address1, address2, postcode, city, country, lat, lon
                FROM locations WHERE status_id <> 4 ORDER BY id
            """)
            return cur.fetchall()

    def missing_coordinates(self) -> list[dict]:
        with db_cursor(get_settings().db_main) as cur:
            cur.execute("""
                SELECT id, address1, postcode, city, country, country_code
                FROM locations WHERE status_id <> 4 AND lat IS NULL AND lon IS NULL
                ORDER BY id
            """)
            return cur.fetchall()

    def fill_coordinates(self, updates: list[tuple[dict, float, float]]) -> int:
        if not updates:
            return 0
        updated = 0
        with db_cursor(get_settings().db_main) as cur:
            for row, lat, lon in updates:
                # A concurrent edit, removal or manual coordinate must take precedence.
                cur.execute("""
                    UPDATE locations SET lat=?, lon=?, updated_at=CURRENT_TIMESTAMP
                    WHERE id=? AND status_id <> 4 AND lat IS NULL AND lon IS NULL
                      AND address1=? AND COALESCE(postcode,'')=? AND COALESCE(city,'')=?
                      AND COALESCE(country,'')=? AND COALESCE(country_code,'')=?
                """, (lat, lon, row["id"], row["address1"], row["postcode"] or "", row["city"] or "",
                      row["country"] or "", row["country_code"] or ""))
                updated += cur.rowcount
        return updated
