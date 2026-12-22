from datetime import datetime, timezone

from pyintdb.repositories.prefix_repository import PrefixRepository
from pyintdb.repositories.search_repository import SOURCES
from pyintapi.core.settings import get_settings
from pyintdb.core.db import DatabaseUnavailable, db_cursor


# Reuse search visibility rules. Never interpolate a registry table name into SQL.
JOURNAL_SOURCES = {
    **SOURCES,
    "vehicle_services": ("fleet", "vehicle_service", """
        SELECT r.id, r.service_type AS title FROM vehicle_services r WHERE r.status_id <> 4"""),
    "vin_data": ("fleet", "vin_data", """
        SELECT r.id, r.vin AS title FROM vin_data r WHERE r.status_id <> 4"""),
    "projects": ("work", "project", """
        SELECT r.id, r.title FROM projects r WHERE r.status_id <> 4 AND r.user_id = ?"""),
    "orders": ("finance", "order", """
        SELECT r.id, r.title FROM orders r WHERE r.status_id <> 4 AND r.user_id = ?"""),
    "products": ("products", "product", """
        SELECT r.id, r.name AS title FROM products r WHERE r.status_id <> 4"""),
}


class JournalRepository:
    def matches(self, user_id: int, category: dict, suffix: str = "", *, exact: list[str] | None = None) -> list[dict]:
        table = category["table_name"]
        if table not in JOURNAL_SOURCES:
            return []
        database, entity, sql = JOURNAL_SOURCES[table]
        if database != category["database_name"] or (table != "products" and category["entity_name"] != entity):
            return []
        prefix = category["prefix"]
        params = [user_id] if table in ("note_books", "note_pages", "contacts", "projects", "orders") else []
        if table == "products":
            if category["entity_name"] == "product":
                sql += " AND (r.issued_prefix = ? OR r.issued_prefix IS NULL)"
            else:
                sql += " AND r.issued_prefix = ?"
            params.append(prefix)
        if exact:
            placeholders = ",".join("?" for _ in exact)
            ids = [int(code.split("-")[1]) for code in exact]
            if table == "vehicles":
                sql += f" AND (r.public_ref IN ({placeholders}) OR (r.public_ref IS NULL AND r.id IN ({placeholders})))"
                params.extend(exact)
            else:
                sql += f" AND r.id IN ({placeholders})"
            params.extend(ids)
        elif table == "vehicles":
            sql += " AND (r.public_ref LIKE ? OR (r.public_ref IS NULL AND CAST(r.id AS CHAR) LIKE ?))"
            params.extend([f"{prefix}-{suffix}%", suffix + "%"])
            sql += " ORDER BY CASE WHEN r.public_ref = ? THEN 0 ELSE 1 END, r.id"
            params.append(f"{prefix}-{suffix}")
        else:
            if suffix:
                sql += " AND CAST(r.id AS CHAR) LIKE ?"
                params.append(suffix + "%")
            sql += " ORDER BY r.id"
        with db_cursor(getattr(get_settings(), "db_" + database)) as cur:
            cur.execute(sql if exact else sql + " LIMIT 20", tuple(params))
            return [dict(ref=row.get("public_ref") or f"{prefix}-{row['id']}",
                         title=row["title"] or category["entity_name"].replace("_", " "))
                    for row in cur.fetchall()]

    def create(self, user_id: int, *, context_ref: str | None, target_ref: str | None,
               detail_ref: str | None, body: str) -> dict:
        now = datetime.now(timezone.utc).replace(microsecond=0)
        with db_cursor(get_settings().db_work) as cur:
            cur.execute("""
                INSERT INTO journal_entries (user_id, entry_at, context_ref, target_ref, detail_ref, body, source)
                VALUES (?, ?, ?, ?, ?, ?, 'logger')
            """, (user_id, now.strftime("%Y-%m-%d %H:%M:%S"), context_ref, target_ref, detail_ref, body))
            return dict(id=cur.lastrowid, entry_at=now, context_ref=context_ref,
                        target_ref=target_ref, detail_ref=detail_ref, body=body)

    def recent(self, user_id: int, before: int | None = None) -> list[dict]:
        sql = """SELECT id, entry_at, context_ref, target_ref, detail_ref, body
                 FROM journal_entries WHERE user_id = ? AND status_id = 1"""
        params = [user_id]
        if before is not None:
            sql += " AND id < ?"
            params.append(before)
        with db_cursor(get_settings().db_work) as cur:
            cur.execute(sql + " ORDER BY id DESC LIMIT 20", tuple(params))
            rows = cur.fetchall()
        for row in rows:
            row["entry_at"] = datetime.fromisoformat(str(row["entry_at"])).replace(tzinfo=timezone.utc)
        return rows

    def add_entry(self, body: str, target_ref: str | None = None) -> dict:
        settings = get_settings()
        query = """
            INSERT INTO journal_entries (body, target_ref, source)
            VALUES (?, ?, ?)
        """
        try:
            prefix = PrefixRepository().entity_prefix("journal_entry")
            with db_cursor(settings.db_work) as cur:
                cur.execute(query, (body, target_ref, "cli"))
                entry_id = cur.lastrowid
        except DatabaseUnavailable as exc:
            raise RuntimeError(str(exc)) from exc

        return {
            "created": True,
            "id": entry_id,
            "ref": f"{prefix}-{entry_id}" if entry_id is not None else None,
            "body": body,
            "target_ref": target_ref,
        }
