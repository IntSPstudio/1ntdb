from datetime import date

from pyintapi.core.settings import get_settings
from pyintdb.core.db import db_cursor


def _set_documents(cur, order_id: int, ids: list[int] | None, *, replace: bool) -> None:
    # Older clients omit the field. Only an explicit empty list detaches all files.
    if ids is None:
        return
    if replace:
        cur.execute("DELETE FROM order_documents WHERE order_id=?", (order_id,))
    for doc_id in ids:
        cur.execute("INSERT INTO order_documents (order_id,document_id) VALUES (?,?)",
                    (order_id, doc_id))


def insert(user_id: int, values: dict, lines: list[tuple]) -> int:
    with db_cursor(get_settings().db_finance) as cur:
        cur.execute("""INSERT INTO orders
            (user_id,title,order_type,store_name,store_address_id,party_contact_id,
             counterparty,ordered_on,expected_on,note,payment_review)
            VALUES (?,?,?,?,?,?,?,?,?,?,?)""",
            (user_id, values["title"], values["order_type"], values["store_name"],
             values["store_address_id"], values["party_contact_id"], values["counterparty"],
             values["ordered_on"].isoformat() if values["ordered_on"] else None,
             values["expected_on"].isoformat() if values["expected_on"] else None,
             values["note"], values["payment_review"]))
        order_id = cur.lastrowid
        for line in lines:
            cur.execute("""INSERT INTO order_items
                (user_id,order_id,description,product_ref,quantity,unit_price_minor,currency)
                VALUES (?,?,?,?,?,?,?)""", (user_id, order_id, *line))
        _set_documents(cur, order_id, values.get("document_ids"), replace=False)
        return order_id


def update(user_id: int, order_id: int, values: dict, lines: list[tuple]) -> bool:
    with db_cursor(get_settings().db_finance) as cur:
        cur.execute("""UPDATE orders SET title=?, order_type=?, store_name=?, store_address_id=?,
                       party_contact_id=?, counterparty=?, ordered_on=?, expected_on=?, note=?,
                       payment_review=?, revision=revision+1, updated_at=CURRENT_TIMESTAMP
                       WHERE user_id=? AND id=? AND status_id<>4 AND revision=?
                       AND (payment_review IS NULL OR payment_review IN ('pending','dismissed'))
                       AND NOT EXISTS (SELECT 1 FROM flow WHERE order_id=? AND user_id=? AND status_id<>4)""",
                    (values["title"], values["order_type"], values["store_name"], values["store_address_id"],
                     values["party_contact_id"], values["counterparty"],
                     values["ordered_on"].isoformat() if values["ordered_on"] else None,
                     values["expected_on"].isoformat() if values["expected_on"] else None,
                     values["note"], values["payment_review"], user_id, order_id, values["revision"],
                     order_id, user_id))
        if cur.rowcount != 1:
            return False
        cur.execute("SELECT id FROM order_items WHERE user_id=? AND order_id=? AND status_id<>4",
                    (user_id, order_id))
        remaining = {row["id"] for row in cur.fetchall()}
        for item, line in zip(values["items"], lines, strict=True):
            line_id = item["id"]
            if line_id is None:
                cur.execute("""INSERT INTO order_items
                    (user_id,order_id,description,product_ref,quantity,unit_price_minor,currency)
                    VALUES (?,?,?,?,?,?,?)""", (user_id, order_id, *line))
            else:
                if line_id not in remaining:
                    raise ValueError("Invalid or repeated order line.")
                remaining.remove(line_id)
                cur.execute("""UPDATE order_items SET description=?, product_ref=?, quantity=?,
                            unit_price_minor=?, currency=?, updated_at=CURRENT_TIMESTAMP
                            WHERE user_id=? AND order_id=? AND id=?""", (*line, user_id, order_id, line_id))
        for line_id in remaining:
            cur.execute("""UPDATE order_items SET status_id=4, updated_at=CURRENT_TIMESTAMP
                           WHERE user_id=? AND order_id=? AND id=?""", (user_id, order_id, line_id))
        _set_documents(cur, order_id, values.get("document_ids"), replace=True)
        return True


def list_orders(user_id: int) -> list[dict]:
    with db_cursor(get_settings().db_finance) as cur:
        cur.execute("""SELECT * FROM orders WHERE user_id=? AND status_id<>4 ORDER BY id DESC""",
                    (user_id,))
        rows = {r["id"]: dict(r, items=[], document_ids=[]) for r in cur.fetchall()}
        cur.execute("""SELECT od.order_id,od.document_id FROM order_documents od
                       JOIN orders o ON o.id=od.order_id
                       WHERE o.user_id=? AND o.status_id<>4 ORDER BY od.document_id""", (user_id,))
        for link in cur.fetchall():
            if link["order_id"] in rows:
                rows[link["order_id"]]["document_ids"].append(link["document_id"])
        cur.execute("""SELECT id,order_id,description,product_ref,quantity,unit_price_minor,currency
                       FROM order_items WHERE user_id=? AND status_id<>4 ORDER BY id""", (user_id,))
        for line in cur.fetchall():
            if line["order_id"] in rows:
                rows[line["order_id"]]["items"].append(line)
        return list(rows.values())


def resolve(user_id: int, order_id: int, paid_on: date | None, revision: int | None = None):
    with db_cursor(get_settings().db_finance) as cur:
        cur.execute("""UPDATE orders SET payment_review=?, revision=revision+1, updated_at=CURRENT_TIMESTAMP
                       WHERE user_id=? AND id=? AND status_id<>4 AND payment_review='pending'
                       AND revision=COALESCE(?, revision)""",
                    ("confirmed" if paid_on else "dismissed", user_id, order_id, revision))
        if cur.rowcount != 1:
            return None
        if not paid_on:
            return {"dismissed": True}
        cur.execute("SELECT title,order_type,store_name,counterparty FROM orders WHERE user_id=? AND id=?",
                    (user_id, order_id))
        order = cur.fetchone()
        cur.execute("""SELECT quantity,unit_price_minor,currency FROM order_items
                       WHERE user_id=? AND order_id=? AND status_id<>4""", (user_id, order_id))
        lines = cur.fetchall()
        if (len({i["currency"] for i in lines}) != 1
                or any(i["unit_price_minor"] is None for i in lines)):
            raise ValueError("Check the order prices and currency.")
        total = sum(i["quantity"] * i["unit_price_minor"] for i in lines)
        sale = order["order_type"] == "shipped_sale"
        cur.execute("""INSERT INTO flow
            (user_id,order_id,title,event_type,amount_minor,currency,target_name,event_at,paid_on,sort_on)
            VALUES (?,?,?,?,?,?,?,?,?,?)""",
            (user_id, order_id, order["title"], "income" if sale else "expense",
             total if sale else -total, lines[0]["currency"],
             order["counterparty"] if sale else order["store_name"],
             paid_on.isoformat() + " 00:00:00", paid_on.isoformat(), paid_on.isoformat()))
        return {"event_id": cur.lastrowid}
