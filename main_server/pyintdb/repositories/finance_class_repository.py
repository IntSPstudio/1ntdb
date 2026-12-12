from pyintapi.core.settings import get_settings
from pyintdb.core.db import db_cursor


class FinanceClassRepository:
    def list_classes(self, user_id: int) -> list[dict]:
        """Initialize the owner's editable catalog on first use."""
        settings = get_settings()
        if settings.db_backend.lower() == "sqlite":
            conflict = "ON CONFLICT(user_id, class_code) DO NOTHING"
        else:
            conflict = "ON DUPLICATE KEY UPDATE id = transaction_classes.id"
        with db_cursor(settings.db_finance) as cur:
            cur.execute(f"""
                INSERT INTO transaction_classes (user_id, class_code, group_name, name, info)
                SELECT ?, class_code, group_name, name, info
                FROM transaction_class_defaults WHERE 1 = 1
                {conflict}
            """, (user_id,))
            cur.execute("""
                SELECT id, class_code, group_name, name, info FROM transaction_classes
                WHERE user_id = ? AND status_id = 1 ORDER BY class_code, id
            """, (user_id,))
            return cur.fetchall()
