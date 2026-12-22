from pyintapi.core.settings import get_settings
from pyintdb.core.db import attach_database, db_cursor
from pyintdb.repositories.prefix_repository import PrefixRepository
from pyintdb.repositories.file_bank import insert_receipt


def options(user_id: int, expense_id: int | None = None) -> dict:
    with db_cursor(get_settings().db_finance) as cur:
        result = {}
        previous = {}
        if expense_id:
            cur.execute("SELECT account_id,card_id FROM expenses WHERE id=? AND user_id=?", (expense_id,user_id))
            previous = cur.fetchone() or {}
        cur.execute("""SELECT c.id,c.name,c.account_id,c.card_type,c.last_four FROM payment_cards c
                       JOIN accounts a ON a.id=c.account_id AND a.user_id=c.user_id
                       WHERE c.user_id=? AND ((c.status_id=1 AND a.status_id=1) OR c.id=?)
                       ORDER BY c.name""", (user_id,previous.get("card_id")))
        result["cards"] = cur.fetchall()
        for table in ("accounts", "budgets", "receipts"):
            fields = "id,title AS name" if table == "receipts" else "id,name,currency"
            keep = previous.get("account_id") if table == "accounts" else None
            cur.execute(f"SELECT {fields} FROM {table} WHERE user_id=? AND (status_id=1 OR id=?) ORDER BY 2",
                        (user_id,keep))
            result[table] = cur.fetchall()
    with db_cursor(get_settings().db_work) as cur:
        cur.execute("SELECT id,title AS name FROM projects WHERE user_id=? AND status_id<>4 ORDER BY title",
                    (user_id,))
        result["projects"] = cur.fetchall()
    return result


def list_expenses(user_id: int, pending: bool) -> list[dict]:
    condition = "e.flow_id IS NULL" if pending else "f.id IS NOT NULL"
    with db_cursor(get_settings().db_finance) as cur:
        cur.execute(f"""SELECT e.*,r.fuel_id,r.fueled_at_utc FROM expenses e
                       LEFT JOIN refueling_expenses r ON r.expense_id=e.id
                       LEFT JOIN flow f
                       ON e.flow_id=f.id AND f.user_id=e.user_id AND f.status_id<>4
                       WHERE e.user_id=? AND {condition} ORDER BY e.paid_on DESC,e.id DESC""", (user_id,))
        rows = {r["id"]: dict(r, items=[]) for r in cur.fetchall()}
        cur.execute("""SELECT i.expense_id,i.description,i.product_id,i.quantity,i.unit_price_minor
                       FROM expense_items i JOIN expenses e ON e.id=i.expense_id
                       WHERE e.user_id=? ORDER BY i.id""", (user_id,))
        for item in cur.fetchall():
            owner = rows.get(item.pop("expense_id"))
            if owner:
                owner["items"].append(item)
        return list(rows.values())


class ExpenseConflict(Exception):
    pass


def save(user_id: int, expense_id: int | None, revision: int | None, fields: dict,
         items: list[dict], ledger: dict | None, receipt: dict | None = None) -> dict:
    # Field names are supplied by the validated model and the ledger service.
    with db_cursor(get_settings().db_finance) as cur:
        flow_id = None
        refueling = None
        if expense_id and ledger:
            cur.execute("""SELECT r.fuel_id,r.vehicle_ref FROM refueling_expenses r
                           JOIN expenses e ON e.id=r.expense_id
                           WHERE e.id=? AND e.user_id=? AND e.flow_id IS NULL""", (expense_id,user_id))
            refueling = cur.fetchone()
            if refueling:
                fleet = attach_database(cur, get_settings().db_fleet)
                prefix = PrefixRepository().entity_prefix("finance_flow")
                ledger["related_ref"] = refueling["vehicle_ref"]
        if receipt:
            # The receipt must roll back with a rejected or stale expense edit.
            fields["receipt_id"] = insert_receipt(cur, user_id, **receipt)
            if ledger is not None:
                ledger["receipt_id"] = fields["receipt_id"]
        if expense_id is None:
            cols = ",".join(fields)
            marks = ",".join("?" for _ in fields)
            cur.execute(f"INSERT INTO expenses (user_id,{cols}) VALUES (?,{marks})",
                        (user_id, *fields.values()))
            expense_id = cur.lastrowid
        else:
            assignments = ",".join(f"{key}=?" for key in fields)
            cur.execute(f"""UPDATE expenses SET {assignments},revision=revision+1
                           WHERE id=? AND user_id=? AND revision=?""",
                        (*fields.values(), expense_id, user_id, revision))
            if cur.rowcount != 1:
                raise ExpenseConflict
            cur.execute("SELECT flow_id FROM expenses WHERE id=? AND user_id=?", (expense_id, user_id))
            flow_id = cur.fetchone()["flow_id"]
            if flow_id and ledger is None:
                raise ValueError("A posted expense cannot return to pending.")
            cur.execute("DELETE FROM expense_items WHERE expense_id=?", (expense_id,))
        for item in items:
            cur.execute("""INSERT INTO expense_items
                        (expense_id,description,product_id,quantity,unit_price_minor) VALUES (?,?,?,?,?)""",
                        (expense_id, item["description"], item["product_id"], item["quantity"],
                         item["unit_price_minor"]))
        if ledger and flow_id:
            cur.execute("SELECT id FROM flow WHERE id=? AND user_id=? AND status_id<>4 AND event_type='expense'",
                        (flow_id, user_id))
            if not cur.fetchone():
                raise ExpenseConflict
            assignments = ",".join(f"{key}=?" for key in ledger)
            cur.execute(f"UPDATE flow SET {assignments},updated_at=CURRENT_TIMESTAMP WHERE id=? AND user_id=?",
                        (*ledger.values(), flow_id, user_id))
        elif ledger:
            cols = ",".join(ledger)
            marks = ",".join("?" for _ in ledger)
            cur.execute(f"INSERT INTO flow (user_id,event_type,{cols}) VALUES (?,'expense',{marks})",
                        (user_id, *ledger.values()))
            flow_id = cur.lastrowid
            cur.execute("UPDATE expenses SET flow_id=? WHERE id=? AND user_id=?", (flow_id, expense_id, user_id))
            if refueling:
                cur.execute(f"""UPDATE {fleet}.fuel_log SET finance_ref=?,updated_at=CURRENT_TIMESTAMP
                                WHERE id=? AND status_id<>4 AND finance_ref IS NULL""",
                            (f"{prefix}-{flow_id}", refueling["fuel_id"]))
                if cur.rowcount != 1:
                    raise ExpenseConflict
        return {"id": expense_id, "flow_id": flow_id, "revision": (revision or 0) + 1}
