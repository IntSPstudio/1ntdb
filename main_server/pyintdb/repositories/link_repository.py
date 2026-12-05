from pyintapi.core.settings import get_settings
from pyintdb.core.db import DatabaseUnavailable, db_cursor


class LinkRepository:
    def resolve(self, value: str, value_type: str) -> dict | None:
        if value_type == "public_ref":
            return self._resolve_public_ref(value)
        if value_type == "legacy_ref":
            return self._resolve_legacy_ref(value)
        return None

    def _resolve_public_ref(self, value: str) -> dict | None:
        settings = get_settings()
        query = """
            SELECT database_name AS database, table_name AS table, target_id AS id,
                   link_value AS ref, title
            FROM links
            WHERE link_value = ?
              AND status_id != 4
            LIMIT 1
        """
        try:
            with db_cursor(settings.db_system) as cur:
                cur.execute(query, (value,))
                return cur.fetchone()
        except DatabaseUnavailable:
            return None

    def _resolve_legacy_ref(self, value: str) -> dict | None:
        settings = get_settings()
        query = """
            SELECT new_ref AS ref
            FROM legacy_references
            WHERE legacy_ref = ?
              AND status_id != 4
            LIMIT 1
        """
        try:
            with db_cursor(settings.db_system) as cur:
                cur.execute(query, (value,))
                row = cur.fetchone()
        except DatabaseUnavailable:
            return None

        if row is None:
            return None
        return self._resolve_public_ref(row["ref"]) or {"ref": row["ref"]}
