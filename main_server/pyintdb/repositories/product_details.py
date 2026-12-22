"""Structured catalog details. All writes share the product transaction."""
from pyintapi.core.settings import get_settings
from pyintdb.core.db import db_cursor
from pyintdb.core.barcodes import compact_product_code


def product_options() -> dict:
    with db_cursor(get_settings().db_products) as cur:
        cur.execute("SELECT system_name, name_en, name_fi, currency, amount_cents FROM deposit_types ORDER BY amount_cents, system_name")
        deposits = cur.fetchall()
        cur.execute("SELECT system_name, name_en, name_fi FROM product_property_types ORDER BY system_name")
        return {"deposits": deposits, "properties": cur.fetchall()}


def save_details(cur, product_id, data, primary_id):
    if data.get("subcategory_ids") is not None:
        cur.execute("""UPDATE product_category_links SET status_id = 4, updated_at = CURRENT_TIMESTAMP
                       WHERE product_id = ? AND relation_type = 'category' AND status_id <> 4""", (product_id,))
        for category_id in data["subcategory_ids"]:
            if category_id == primary_id:
                continue
            cur.execute("""UPDATE product_category_links SET status_id = 1, is_primary = 0, updated_at = CURRENT_TIMESTAMP
                           WHERE product_id = ? AND category_id = ? AND relation_type = 'category'""",
                        (product_id, category_id))
            if not cur.rowcount:
                cur.execute("INSERT INTO product_category_links (product_id, category_id) VALUES (?, ?)",
                            (product_id, category_id))

    if "properties" in data:
        keys = data["properties"] or []
        if keys:
            cur.execute("SELECT system_name FROM product_property_types")
            if set(keys) - {row["system_name"] for row in cur.fetchall()}:
                raise ValueError("Unknown product property.")
        cur.execute("UPDATE product_properties SET status_id = 4 WHERE product_id = ? AND status_id <> 4", (product_id,))
        for key in keys:
            cur.execute("UPDATE product_properties SET status_id = 1 WHERE product_id = ? AND property_key = ?",
                        (product_id, key))
            if not cur.rowcount:
                cur.execute("INSERT INTO product_properties (product_id, property_key) VALUES (?, ?)", (product_id, key))

    if "deposit" in data:
        deposit = data["deposit"]
        if deposit:
            cur.execute("SELECT 1 FROM deposit_types WHERE system_name = ?", (deposit["deposit_type"],))
            if not cur.fetchone():
                raise ValueError("Unknown deposit type.")
        _store_optional(cur, product_id, "product_deposits", ("deposit_type", "quantity"), deposit)
    if "nutrition" in data:
        _store_optional(cur, product_id, "product_nutrition",
                        ("basis", "caffeine_mg", "sugars_g", "energy_kcal", "protein_g"), data["nutrition"])


def _store_optional(cur, product_id, table, columns, values):
    # Table and column names come only from the fixed definitions above.
    if not values:
        cur.execute(f"UPDATE {table} SET status_id = 4 WHERE product_id = ?", (product_id,))
        return
    params = tuple(values[key] for key in columns) + (product_id,)
    cur.execute(f"SELECT 1 FROM {table} WHERE product_id = ?", (product_id,))
    if cur.fetchone():
        setters = ", ".join(f"{key} = ?" for key in columns)
        cur.execute(f"UPDATE {table} SET status_id = 1, {setters} WHERE product_id = ?", params)
    else:
        marks = ", ".join("?" for _ in params)
        cur.execute(f"INSERT INTO {table} ({', '.join(columns)}, product_id) VALUES ({marks})", params)


def load_details(cur, rows):
    """Batch related records to keep one result per product, including filtered lists."""
    for start in range(0, len(rows), 500):
        products = {row["id"]: row for row in rows[start:start + 500]}
        ids = tuple(products)
        marks = ",".join("?" for _ in ids)
        for row in products.values():
            row["subcategory_ids"] = [row["category_id"]] if row.pop("parent_id") else []
            row["properties"] = []
            row["identifiers"] = []
        cur.execute(f"""SELECT product_id, identifier, type FROM product_identifiers
                        WHERE product_id IN ({marks}) AND status_id <> 4 ORDER BY sort_order, id""", ids)
        for item in cur.fetchall():
            row = products[item["product_id"]]
            code = compact_product_code(item["identifier"])
            kind = (item["type"] or "").strip() or "other"
            if not row["identifiers"]:
                row.update(identifier=code, identifier_type=kind)
            row["identifiers"].append({"identifier": code, "identifier_type": kind})
        cur.execute(f"""SELECT l.product_id, l.category_id FROM product_category_links l
                        JOIN categories c ON c.id = l.category_id
                        WHERE l.product_id IN ({marks}) AND l.status_id <> 4 AND c.status_id <> 4
                        AND l.relation_type = 'category' ORDER BY l.id""", ids)
        for link in cur.fetchall():
            selected = products[link["product_id"]]["subcategory_ids"]
            if link["category_id"] not in selected:
                selected.append(link["category_id"])
        cur.execute(f"SELECT product_id, property_key FROM product_properties WHERE status_id <> 4 AND product_id IN ({marks}) ORDER BY property_key", ids)
        for prop in cur.fetchall():
            products[prop["product_id"]]["properties"].append(prop["property_key"])
        cur.execute(f"""SELECT d.product_id, d.deposit_type, d.quantity, t.currency, t.amount_cents,
                               d.quantity * t.amount_cents AS total_cents
                        FROM product_deposits d JOIN deposit_types t ON t.system_name = d.deposit_type
                        WHERE d.status_id <> 4 AND d.product_id IN ({marks})""", ids)
        for deposit in cur.fetchall():
            product_id = deposit.pop("product_id")
            products[product_id]["deposit"] = deposit
        cur.execute(f"""SELECT product_id, basis, caffeine_mg, sugars_g, energy_kcal, protein_g
                        FROM product_nutrition WHERE status_id <> 4 AND product_id IN ({marks})""", ids)
        for nutrition in cur.fetchall():
            product_id = nutrition.pop("product_id")
            products[product_id]["nutrition"] = nutrition
