import json

from pyintdb.core.system_names import compact_name_sql
from pyintdb.core.barcodes import compact_product_code, is_isbn

from pyintdb.repositories.category_library import category_aliases
from pyintdb.repositories.product_details import load_details, save_details
from pyintdb.repositories.settings_repository import SettingsRepository, set_category_system_name
from pyintdb.repositories.prefix_repository import PrefixRepository
from pyintapi.core.settings import get_settings
from pyintdb.core.db import DatabaseUnavailable, db_cursor


def _decode_extra_data(value: str | dict | None) -> dict | None:
    if value is None or isinstance(value, dict):
        return value
    try:
        decoded = json.loads(value)
    except json.JSONDecodeError:
        return {"raw": value}
    return decoded if isinstance(decoded, dict) else {"value": decoded}


def resolve_weight_tracking(cur, rows, id_key="id", extra_key="extra_data"):
    """Explicit choices override historical weights, including on older stock items."""
    unknown = {row[id_key] for row in rows if row["weight_tracking"] is None}
    measured = set()
    ids = list(unknown)
    for offset in range(0, len(ids), 500):
        batch = tuple(ids[offset:offset + 500])
        marks = ",".join("?" for _ in batch)
        cur.execute(f"""SELECT DISTINCT s.product_id FROM stock_items s
                        WHERE s.product_id IN ({marks}) AND (s.measured_weight IS NOT NULL OR EXISTS (
                          SELECT 1 FROM stock_weight_log w WHERE w.stock_item_id=s.id AND w.status_id<>4))""", batch)
        measured.update(row["product_id"] for row in cur.fetchall())
    for row in rows:
        if row["weight_tracking"] is None:
            extra = _decode_extra_data(row.get(extra_key)) or {}
            row["weight_tracking"] = row[id_key] in measured or any(
                extra.get(field) is not None for field in ("gross_weight", "tare_weight"))
        else:
            row["weight_tracking"] = bool(row["weight_tracking"])


def _encode_extra_data(value: dict | None) -> str | None:
    if value is None:
        return None
    return json.dumps(value, ensure_ascii=True, sort_keys=True)


# Retain lookup support for pre-existing formatted barcodes and ISBNs.
_CODE_MATCH = """pi.identifier = ? OR REPLACE(pi.identifier, ' ', '') = ?
    OR (NOT (pi.identifier LIKE '____-%' AND pi.identifier NOT LIKE '____-%-%')
        AND UPPER(REPLACE(REPLACE(pi.identifier, ' ', ''), '-', '')) = ?)"""


def _code_params(code):
    retail = code.isascii() and code.isdigit() and len(code) in (8, 12, 13, 14)
    return code, code if retail else None, code if is_isbn(code) else None


class ProductRepository:
    def list_all(self, category_ids=None, deposit_cents=None) -> list[dict]:
        settings = get_settings()
        query = """
            SELECT
                p.id, p.issued_prefix,
                p.name,
                u.symbol AS unit_symbol,
                p.status_id,
                p.weight_tracking, p.default_shelf_life_days, p.qty_value,
                p.default_budget_ref,
                p.made_in,
                p.info,
                p.note,
                b.name AS brand, m.name AS default_manufacturer,
                p.category_id, c.name AS category, c.parent_id,
                COALESCE(c.public_prefix, parent.public_prefix) AS class_prefix,
                p.extra_data
            FROM products p
            LEFT JOIN brands b ON b.id = p.brand_id
            LEFT JOIN brands m ON m.id = p.default_manufacturer_brand_id
            LEFT JOIN categories c ON c.id = p.category_id
            LEFT JOIN categories parent ON parent.id = c.parent_id
            LEFT JOIN units u ON u.id = p.unit_id
            WHERE p.status_id != 4
        """
        params = []
        if category_ids:
            marks = ",".join("?" for _ in category_ids)
            query += f""" AND (p.category_id IN ({marks}) OR EXISTS (
                SELECT 1 FROM product_category_links l
                JOIN categories lc ON lc.id = l.category_id
                WHERE l.product_id = p.id AND l.category_id IN ({marks}) AND lc.status_id <> 4
                AND l.status_id <> 4 AND l.relation_type = 'category'))"""
            params.extend([*category_ids, *category_ids])
        if deposit_cents is not None:
            query += """ AND EXISTS (SELECT 1 FROM product_deposits d
                        JOIN deposit_types t ON t.system_name = d.deposit_type
                        WHERE d.status_id <> 4 AND d.product_id = p.id AND t.amount_cents = ?)"""
            params.append(deposit_cents)
        query += " ORDER BY p.name, p.id"
        try:
            with db_cursor(settings.db_products) as cur:
                if params:
                    cur.execute(query, tuple(params))
                else:
                    cur.execute(query)
                rows = cur.fetchall()
                load_details(cur, rows)
                resolve_weight_tracking(cur, rows)
                for row in rows:
                    row["extra_data"] = _decode_extra_data(row.get("extra_data"))
                return rows
        except DatabaseUnavailable:
            return []

    def get_by_identifier(self, identifier: str) -> dict | None:
        settings = get_settings()
        query = f"""
            SELECT
                p.id, p.issued_prefix,
                p.name,
                u.symbol AS unit_symbol,
                p.status_id,
                p.weight_tracking, p.default_shelf_life_days, p.qty_value,
                p.default_budget_ref,
                p.made_in,
                p.info,
                p.note,
                b.name AS brand, m.name AS default_manufacturer,
                p.category_id, c.name AS category, c.parent_id,
                COALESCE(c.public_prefix, parent.public_prefix) AS class_prefix,
                pi.type AS matched_type,
                p.extra_data
            FROM product_identifiers pi
            JOIN products p ON p.id = pi.product_id
            LEFT JOIN brands b ON b.id = p.brand_id
            LEFT JOIN brands m ON m.id = p.default_manufacturer_brand_id
            LEFT JOIN categories c ON c.id = p.category_id
            LEFT JOIN categories parent ON parent.id = c.parent_id
            LEFT JOIN units u ON u.id = p.unit_id
            WHERE ({_CODE_MATCH})
              AND pi.status_id != 4
              AND p.status_id != 4
            LIMIT 1
        """
        try:
            with db_cursor(settings.db_products) as cur:
                cur.execute(query, _code_params(compact_product_code(identifier)))
                row = cur.fetchone()
                if row is not None:
                    load_details(cur, [row])
                    resolve_weight_tracking(cur, [row])
                    row["extra_data"] = _decode_extra_data(row.get("extra_data"))
                return row
        except DatabaseUnavailable:
            return None

    def get_by_id(self, product_id: int) -> dict | None:
        settings = get_settings()
        query = """
            SELECT
                p.id, p.issued_prefix,
                p.name,
                u.symbol AS unit_symbol,
                p.status_id,
                p.weight_tracking, p.default_shelf_life_days, p.qty_value,
                p.default_budget_ref,
                p.made_in,
                p.info,
                p.note,
                b.name AS brand, m.name AS default_manufacturer,
                p.category_id, c.name AS category, c.parent_id,
                COALESCE(c.public_prefix, parent.public_prefix) AS class_prefix,
                p.extra_data
            FROM products p
            LEFT JOIN brands b ON b.id = p.brand_id
            LEFT JOIN brands m ON m.id = p.default_manufacturer_brand_id
            LEFT JOIN categories c ON c.id = p.category_id
            LEFT JOIN categories parent ON parent.id = c.parent_id
            LEFT JOIN units u ON u.id = p.unit_id
            WHERE p.id = ?
              AND p.status_id != 4
            LIMIT 1
        """
        with db_cursor(settings.db_products) as cur:
            cur.execute(query, (product_id,))
            row = cur.fetchone()
            if row is not None:
                load_details(cur, [row])
                resolve_weight_tracking(cur, [row])
                row["extra_data"] = _decode_extra_data(row.get("extra_data"))
            return row

    def create(self, data: dict) -> dict:
        settings = get_settings()
        with db_cursor(settings.db_products) as cur:
            if data.get("class_prefix"):
                category_id = self.classification(cur, data["class_prefix"], data.get("subcategory"),
                                                  data.get("subcategory_ids"), data.get("new_subcategories"))
            else:
                category_id = self._get_or_create_category(cur, data.get("category"))
            brand_id = self._get_or_create_brand(cur, data.get("brand"))
            unit_id = self._get_unit_id(cur, data.get("unit_symbol"))
            cur.execute(
                """
                INSERT INTO products (
                    name, brand_id, category_id, default_shelf_life_days, qty_value, unit_id,
                    default_budget_ref, made_in, info, note, extra_data, default_manufacturer_brand_id, weight_tracking
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    data["name"],
                    brand_id,
                    category_id,
                    data.get("default_shelf_life_days"),
                    data.get("qty_value"),
                    unit_id,
                    data.get("default_budget_ref"),
                    data.get("made_in"),
                    data.get("info"),
                    data.get("note"),
                    _encode_extra_data(data.get("extra_data")),
                    self._get_or_create_brand(cur, data.get("default_manufacturer")),
                    data.get("weight_tracking"),
                ),
            )
            product_id = cur.lastrowid
            save_details(cur, product_id, data, category_id)
            ancestor_id = category_id
            issued_prefix = None
            visited = set()
            while ancestor_id is not None and ancestor_id not in visited:
                visited.add(ancestor_id)
                cur.execute("SELECT parent_id, public_prefix FROM categories WHERE id = ?", (ancestor_id,))
                ancestor = cur.fetchone()
                if ancestor is None:
                    break
                ancestor_id = ancestor["parent_id"]
                if ancestor_id is None and ancestor["public_prefix"]:
                    issued_prefix = ancestor["public_prefix"]
            cur.execute("UPDATE products SET issued_prefix = ? WHERE id = ?",
                        (data.get("class_prefix") or issued_prefix or PrefixRepository().product_prefix(), product_id))

            self._save_identifiers(cur, product_id, data)
        return self.get_by_id(product_id)

    def update(self, product_id: int, data: dict) -> dict | None:
        settings = get_settings()
        with db_cursor(settings.db_products) as cur:
            cur.execute("SELECT id FROM products WHERE id = ? AND status_id <> 4", (product_id,))
            if not cur.fetchone():
                return None
            if data.get("class_prefix"):
                category_id = self.classification(cur, data["class_prefix"], data.get("subcategory"),
                                                  data.get("subcategory_ids"), data.get("new_subcategories"))
            else:
                category_id = self._get_or_create_category(cur, data.get("category"))
            brand_id = self._get_or_create_brand(cur, data.get("brand"))
            unit_id = self._get_unit_id(cur, data.get("unit_symbol"))
            cur.execute(
                """
                UPDATE products
                SET name = ?,
                    brand_id = ?,
                    category_id = CASE WHEN ? THEN ? ELSE category_id END,
                    weight_tracking = COALESCE(?, weight_tracking),
                    default_shelf_life_days = CASE WHEN ? THEN ? ELSE default_shelf_life_days END,
                    qty_value = ?,
                    unit_id = ?,
                    default_budget_ref = ?,
                    made_in = CASE WHEN ? THEN ? ELSE made_in END,
                    info = ?,
                    note = ?,
                    extra_data = CASE WHEN ? THEN ? ELSE extra_data END,
                    default_manufacturer_brand_id = CASE WHEN ? THEN ? ELSE default_manufacturer_brand_id END,
                    updated_at = CURRENT_TIMESTAMP
                WHERE id = ?
                  AND status_id != 4
                """,
                (
                    data["name"],
                    brand_id,
                    "category" in data or bool(data.get("class_prefix")), category_id,
                    data.get("weight_tracking"),
                    "default_shelf_life_days" in data,
                    data.get("default_shelf_life_days"),
                    data.get("qty_value"),
                    unit_id,
                    data.get("default_budget_ref"),
                    "made_in" in data, data.get("made_in"),
                    data.get("info"),
                    data.get("note"),
                    "extra_data" in data, _encode_extra_data(data.get("extra_data")),
                    "default_manufacturer" in data, self._get_or_create_brand(cur, data.get("default_manufacturer")),
                    product_id,
                ),
            )
            save_details(cur, product_id, data, category_id)
            self._save_identifiers(cur, product_id, data)
        return self.get_by_id(product_id)

    @staticmethod
    def _save_identifiers(cur, product_id, data):
        items = data.get("identifiers")
        replace = items is not None
        if replace:
            cur.execute("""UPDATE product_identifiers SET status_id = 4, updated_at = CURRENT_TIMESTAMP
                           WHERE product_id = ? AND status_id <> 4""", (product_id,))
        elif data.get("identifier"):
            items = [data]
        else:
            return

        for position, item in enumerate(items):
            code = compact_product_code(item["identifier"])
            kind = (item.get("identifier_type") or "").strip() or "other"
            cur.execute(f"""SELECT id, product_id, sort_order FROM product_identifiers pi
                            WHERE {_CODE_MATCH} ORDER BY id""", _code_params(code))
            existing = cur.fetchall()
            if any(row["product_id"] != product_id for row in existing):
                raise ValueError("This identifier already belongs to another product.")
            if existing:
                row = existing[0]
                cur.execute("""UPDATE product_identifiers SET identifier = ?, type = ?, status_id = 1,
                               sort_order = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?""",
                            (code, kind, position if replace else row["sort_order"], row["id"]))
            else:
                cur.execute("""INSERT INTO product_identifiers (product_id, identifier, type, sort_order)
                               VALUES (?, ?, ?, ?)""", (product_id, code, kind, position if replace else 999999))

    def delete(self, product_id: int) -> bool:
        settings = get_settings()
        with db_cursor(settings.db_products) as cur:
            cur.execute(
                "UPDATE products SET status_id = 4, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND status_id != 4",
                (product_id,),
            )
            return cur.rowcount > 0

    def _get_or_create_brand(self, cur, name: str | None) -> int | None:
        if not name:
            return None
        backend = get_settings().db_backend.lower()
        if backend == "sqlite":
            cur.execute("INSERT INTO brands (name) VALUES (?) ON CONFLICT DO NOTHING", (name,))
        else:
            cur.execute("INSERT INTO brands (name) VALUES (?) ON DUPLICATE KEY UPDATE id=LAST_INSERT_ID(id)", (name,))
            return cur.lastrowid
        cur.execute(f"SELECT id FROM brands WHERE system_name = {compact_name_sql(backend)}", (name,))
        return cur.fetchone()["id"]

    @staticmethod
    def classification(cur, prefix, subcategory, subcategory_ids=None, new_subcategories=None):
        rows = SettingsRepository._lock_product_categories(cur, get_settings().db_backend.lower() == "sqlite")
        root = next((r for r in rows if r["public_prefix"] == prefix and r["status_id"] != 4), None)
        if root is None:
            entry = next((r for r in PrefixRepository().list_system() if r["prefix"] == prefix
                          and r["database_name"] == "products" and r["table_name"] == "products"
                          and r["status_id"] == 1), None)
            if not entry or any(r["public_prefix"] == prefix for r in rows):
                raise ValueError("Choose an active product class.")
            name = entry["info"] or entry["entity_name"]
            cur.execute("INSERT INTO categories (name, public_prefix) VALUES (?, ?)", (name, prefix))
            root = {"id": cur.lastrowid}
            set_category_system_name(cur, root["id"], name)
        # The first local child is the inventory default. Cross-class selections
        # stay additional links and never determine the issued product prefix.
        children = {row["id"]: row["parent_id"] for row in rows
                    if row["parent_id"] and row["status_id"] != 4}
        selected = subcategory_ids if subcategory_ids is not None else []
        if any(key not in children for key in selected):
            raise ValueError("Choose existing subcategories.")
        names = new_subcategories or []
        if subcategory and subcategory.strip():
            names = [subcategory.strip()]
        if names:
            aliases = category_aliases(cur)
            local = {}
            for row in rows:
                if children.get(row["id"]) == root["id"]:
                    for label in aliases.get(row["id"], set()) | {(row["name"] or "").casefold()}:
                        local.setdefault(label, row["id"])
            for name in names:
                key = name.casefold()
                if key not in local:
                    cur.execute("INSERT INTO categories (name, parent_id) VALUES (?, ?)", (name, root["id"]))
                    child_id = cur.lastrowid
                    set_category_system_name(cur, child_id, name)
                    children[child_id] = root["id"]
                    local[key] = child_id
                if local[key] not in selected:
                    selected.append(local[key])
        return next((key for key in selected if children[key] == root["id"]), root["id"])

    def _get_or_create_category(self, cur, name: str | None) -> int | None:
        if not name:
            return None
        lock = " FOR UPDATE" if get_settings().db_backend.lower() == "mariadb" else ""
        cur.execute("SELECT id FROM categories WHERE LOWER(name) = LOWER(?) AND status_id <> 4 ORDER BY id LIMIT 1" + lock, (name,))
        row = cur.fetchone()
        if row:
            return row["id"]
        cur.execute("INSERT INTO categories (name) VALUES (?)", (name,))
        category_id = cur.lastrowid
        set_category_system_name(cur, category_id, name)
        return category_id

    def _get_unit_id(self, cur, symbol: str | None) -> int | None:
        if not symbol:
            return None
        normalized = symbol.strip()
        cur.execute("SELECT id FROM units WHERE lower(symbol) = lower(?) OR lower(name) = lower(?) LIMIT 1", (normalized, normalized))
        row = cur.fetchone()
        return row["id"] if row else None
