from pyintdb.repositories.prefix_repository import PrefixRepository
from pyintapi.core.settings import get_settings
from pyintdb.core.db import DatabaseUnavailable, db_cursor


class JournalRepository:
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
