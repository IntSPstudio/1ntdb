from pyintapi.core.settings import get_settings
from pyintdb.core.db import db_cursor


class FinanceRepository:
    def list_counterparties(self, user_id: int) -> list[dict]:
        with db_cursor(get_settings().db_finance) as cur:
            cur.execute("""SELECT id, title, event_at, target_contact_id, target_ref, target_name
                           FROM flow WHERE user_id=? AND status_id<>4 ORDER BY event_at DESC, id DESC""",
                        (user_id,))
            return cur.fetchall()

    def set_counterparty(self, user_id, event_id, contact_id, reference, name):
        with db_cursor(get_settings().db_finance) as cur:
            cur.execute("""UPDATE flow SET target_contact_id=?, target_ref=?, target_name=?, updated_at=CURRENT_TIMESTAMP
                           WHERE id=? AND user_id=? AND status_id<>4""",
                        (contact_id, reference, name, event_id, user_id))
            cur.execute("""SELECT id, target_contact_id, target_ref, target_name FROM flow
                           WHERE id=? AND user_id=? AND status_id<>4""", (event_id, user_id))
            return cur.fetchone()
