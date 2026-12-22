from pyintapi.core.settings import get_settings
from pyintdb.core.db import db_cursor


class FinanceRepository:
    def transactions(self, user_id: int) -> list[dict]:
        with db_cursor(get_settings().db_finance) as cur:
            cur.execute("""SELECT f.id,f.title,f.event_type,f.order_id,f.currency,f.amount_minor,f.amount,
                        COALESCE(f.sort_on,f.paid_on,f.due_on,DATE(f.event_at),f.planned_on) AS day_value,
                        COALESCE(f.sort_time,f.paid_time) AS clock_value,
                        f.paid_on,f.due_on,f.planned_on,f.receipt_id,f.target_name,f.target_ref,f.target_contact_id,
                        f.destination_name,f.note,
                        f.account_id,a.name AS account_name,c.name AS class_name,c.class_code,
                        e.id AS expense_id,e.kind,e.venue,e.activity,e.payment_method,e.card_id,
                        p.name AS card_name,p.last_four,b.name AS budget_name
                        FROM flow f
                        LEFT JOIN expenses e ON e.flow_id=f.id AND e.user_id=f.user_id
                        LEFT JOIN accounts a ON a.id=f.account_id AND a.user_id=f.user_id
                        LEFT JOIN payment_cards p ON p.id=e.card_id AND p.user_id=f.user_id
                        LEFT JOIN transaction_classes c ON c.id=f.class_id AND c.user_id=f.user_id
                        LEFT JOIN budgets b ON b.id=f.budget_id AND b.user_id=f.user_id
                        WHERE f.user_id=? AND f.status_id<>4 ORDER BY day_value DESC,clock_value DESC,f.id DESC""",
                        (user_id,))
            rows = cur.fetchall()
            for row in rows:
                row["clock_value"] = str(row["clock_value"] or "").split(".")[0].zfill(8) if row["clock_value"] is not None else ""
            return rows

    def payment_registry(self, user_id: int) -> dict:
        with db_cursor(get_settings().db_finance) as cur:
            cur.execute("""SELECT id,name,account_type,currency,status_id FROM accounts
                           WHERE user_id=? AND status_id<>4 ORDER BY name,id""", (user_id,))
            accounts = cur.fetchall()
            cur.execute("""SELECT id,name,card_type,account_id,last_four,status_id FROM payment_cards
                           WHERE user_id=? AND status_id<>4 ORDER BY name,id""", (user_id,))
            return {"accounts": accounts, "cards": cur.fetchall()}

    def save_payment_entry(self, user_id, entry_id, data):
        card = "card_type" in data
        table = "payment_cards" if card else "accounts"
        data["status_id"] = int(data.pop("active"))
        with db_cursor(get_settings().db_finance) as cur:
            old = None
            if entry_id:
                cur.execute(f"SELECT * FROM {table} WHERE id=? AND user_id=? AND status_id<>4",
                            (entry_id, user_id))
                old = cur.fetchone()
                if not old:
                    return None
            if card:
                cur.execute("SELECT status_id FROM accounts WHERE id=? AND user_id=? AND status_id<>4",
                            (data["account_id"], user_id))
                account = cur.fetchone()
                if not account or (data["status_id"] and account["status_id"] != 1):
                    raise ValueError("Choose an active account.")
                if old and any(old[k] != data[k] for k in ("account_id","card_type","last_four")):
                    cur.execute("SELECT id FROM expenses WHERE card_id=? AND user_id=? LIMIT 1", (entry_id,user_id))
                    if cur.fetchone():
                        raise ValueError("This card has transactions. Create a separate card instead.")
            elif old and old["currency"] != data["currency"]:
                cur.execute("""SELECT id FROM flow WHERE user_id=? AND (account_id=? OR destination_account_id=?)
                               UNION ALL SELECT id FROM expenses WHERE user_id=? AND account_id=? LIMIT 1""",
                            (user_id,entry_id,entry_id,user_id,entry_id))
                if cur.fetchone():
                    raise ValueError("An account used for payments must keep its currency.")
            if entry_id:
                assignments = ",".join(f"{key}=?" for key in data)
                cur.execute(f"UPDATE {table} SET {assignments} WHERE id=? AND user_id=?",
                            (*data.values(),entry_id,user_id))
            else:
                columns = ",".join(data)
                marks = ",".join("?" for _ in data)
                cur.execute(f"INSERT INTO {table} (user_id,{columns}) VALUES (?,{marks})", (user_id,*data.values()))
                entry_id = cur.lastrowid
            return {"id":entry_id}

    def list_counterparties(self, user_id: int) -> list[dict]:
        with db_cursor(get_settings().db_finance) as cur:
            cur.execute("""SELECT id, title, event_at, target_contact_id, target_ref, target_name,
                                  amount_minor, currency, order_id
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
