import json

from pyintapi.core.settings import get_settings
from pyintdb.core.db import db_cursor


class SavedViewRepository:
    def list_for_user(self, user_id: int) -> list[dict]:
        with db_cursor(get_settings().db_system) as cur:
            cur.execute("""SELECT id, view_number, name, filters, sort_order FROM saved_views
                           WHERE user_id = ? ORDER BY sort_order, id""", (user_id,))
            rows = cur.fetchall()
        for row in rows:
            row["filters"] = json.loads(row["filters"])
        return rows

    def save(self, user_id: int, data: dict, favorite_id: int | None = None) -> int | None:
        values = (data["name"], json.dumps(data["filters"]), data["sort_order"],
                  user_id, data["view_number"])
        with db_cursor(get_settings().db_system) as cur:
            if favorite_id is None:
                cur.execute("""INSERT INTO saved_views (name, filters, sort_order, user_id, view_number)
                               VALUES (?, ?, ?, ?, ?)""", values)
                return cur.lastrowid
            cur.execute("""UPDATE saved_views SET name = ?, filters = ?, sort_order = ?
                           WHERE user_id = ? AND view_number = ? AND id = ?""", (*values, favorite_id))
            if not cur.rowcount:
                # MariaDB can report zero when the values did not change.
                cur.execute("SELECT id FROM saved_views WHERE user_id = ? AND view_number = ? AND id = ?",
                            (user_id, data["view_number"], favorite_id))
                if not cur.fetchone():
                    return None
            return favorite_id

    def delete(self, user_id: int, favorite_id: int) -> bool:
        with db_cursor(get_settings().db_system) as cur:
            cur.execute("DELETE FROM saved_views WHERE user_id = ? AND id = ?", (user_id, favorite_id))
            return bool(cur.rowcount)
