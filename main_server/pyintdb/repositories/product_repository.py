import json

from pyintdb.core.system_names import compact_name_sql
from pyintdb.core.barcodes import compact_barcode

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


def _encode_extra_data(value: dict | None) -> str | None:
    if value is None:
        return None
    return json.dumps(value, ensure_ascii=True, sort_keys=True)


class ProductRepository:
    def list_all(self) -> list[dict]:
        settings = get_settings()
        query = """
            SELECT
                p.id,
                p.name,
                u.symbol AS unit_symbol,
                (SELECT pi.identifier FROM product_identifiers pi
                 WHERE pi.product_id = p.id AND pi.status_id != 4
                 ORDER BY pi.id LIMIT 1) AS identifier,
                (SELECT pi.type FROM product_identifiers pi
                 WHERE pi.product_id = p.id AND pi.status_id != 4
                 ORDER BY pi.id LIMIT 1) AS identifier_type,
                p.status_id,
                p.qty_value,
                p.default_budget_ref,
                p.made_in,
                p.info,
                p.note,
                b.name AS brand,
                c.name AS category,
                p.extra_data
            FROM products p
            LEFT JOIN brands b ON b.id = p.brand_id
            LEFT JOIN categories c ON c.id = p.category_id
            LEFT JOIN units u ON u.id = p.unit_id
            WHERE p.status_id != 4
            ORDER BY p.name, p.id
        """
        try:
            with db_cursor(settings.db_products) as cur:
                cur.execute(query)
                rows = cur.fetchall()
                for row in rows:
                    row["extra_data"] = _decode_extra_data(row.get("extra_data"))
                return rows
        except DatabaseUnavailable:
            return []

    def get_by_identifier(self, identifier: str) -> dict | None:
        settings = get_settings()
        query = """
            SELECT
                p.id,
                p.name,
                u.symbol AS unit_symbol,
                pi.identifier,
                p.status_id,
                p.qty_value,
                p.default_budget_ref,
                p.made_in,
                p.info,
                p.note,
                b.name AS brand,
                c.name AS category,
                pi.type AS identifier_type,
                p.extra_data
            FROM product_identifiers pi
            JOIN products p ON p.id = pi.product_id
            LEFT JOIN brands b ON b.id = p.brand_id
            LEFT JOIN categories c ON c.id = p.category_id
            LEFT JOIN units u ON u.id = p.unit_id
            WHERE (pi.identifier = ? OR REPLACE(pi.identifier, ' ', '') = ?)
              AND pi.status_id != 4
              AND p.status_id != 4
            LIMIT 1
        """
        try:
            with db_cursor(settings.db_products) as cur:
                canonical = compact_barcode(identifier)
                legacy = canonical if canonical.isascii() and canonical.isdigit() and len(canonical) in (8, 12, 13, 14) else None
                cur.execute(query, (canonical, legacy))
                row = cur.fetchone()
                if row is not None:
                    row["extra_data"] = _decode_extra_data(row.get("extra_data"))
                return row
        except DatabaseUnavailable:
            return None

    def get_by_id(self, product_id: int) -> dict | None:
        settings = get_settings()
        query = """
            SELECT
                p.id,
                p.name,
                u.symbol AS unit_symbol,
                (SELECT pi.identifier FROM product_identifiers pi
                 WHERE pi.product_id = p.id AND pi.status_id != 4
                 ORDER BY pi.id LIMIT 1) AS identifier,
                (SELECT pi.type FROM product_identifiers pi
                 WHERE pi.product_id = p.id AND pi.status_id != 4
                 ORDER BY pi.id LIMIT 1) AS identifier_type,
                p.status_id,
                p.qty_value,
                p.default_budget_ref,
                p.made_in,
                p.info,
                p.note,
                b.name AS brand,
                c.name AS category,
                p.extra_data
            FROM products p
            LEFT JOIN brands b ON b.id = p.brand_id
            LEFT JOIN categories c ON c.id = p.category_id
            LEFT JOIN units u ON u.id = p.unit_id
            WHERE p.id = ?
              AND p.status_id != 4
            LIMIT 1
        """
        with db_cursor(settings.db_products) as cur:
            cur.execute(query, (product_id,))
            row = cur.fetchone()
            if row is not None:
                row["extra_data"] = _decode_extra_data(row.get("extra_data"))
            return row

    def create(self, data: dict) -> dict:
        settings = get_settings()
        with db_cursor(settings.db_products) as cur:
            brand_id = self._get_or_create_brand(cur, data.get("brand"))
            category_id = self._get_or_create_category(cur, data.get("category"))
            unit_id = self._get_unit_id(cur, data.get("unit_symbol"))
            cur.execute(
                """
                INSERT INTO products (
                    name, brand_id, category_id, qty_value, unit_id,
                    default_budget_ref, made_in, info, note, extra_data
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    data["name"],
                    brand_id,
                    category_id,
                    data.get("qty_value"),
                    unit_id,
                    data.get("default_budget_ref"),
                    data.get("made_in"),
                    data.get("info"),
                    data.get("note"),
                    _encode_extra_data(data.get("extra_data")),
                ),
            )
            product_id = cur.lastrowid
            if data.get("identifier"):
                cur.execute(
                    """
                    REPLACE INTO product_identifiers
                        (product_id, identifier, type)
                    VALUES (?, ?, ?)
                    """,
                    (product_id, compact_barcode(data["identifier"]), data.get("identifier_type")),
                )
        return self.get_by_id(product_id)

    def update(self, product_id: int, data: dict) -> dict | None:
        settings = get_settings()
        with db_cursor(settings.db_products) as cur:
            brand_id = self._get_or_create_brand(cur, data.get("brand"))
            category_id = self._get_or_create_category(cur, data.get("category"))
            unit_id = self._get_unit_id(cur, data.get("unit_symbol"))
            cur.execute(
                """
                UPDATE products
                SET name = ?,
                    brand_id = ?,
                    category_id = ?,
                    qty_value = ?,
                    unit_id = ?,
                    default_budget_ref = ?,
                    made_in = ?,
                    info = ?,
                    note = ?,
                    extra_data = ?,
                    updated_at = CURRENT_TIMESTAMP
                WHERE id = ?
                  AND status_id != 4
                """,
                (
                    data["name"],
                    brand_id,
                    category_id,
                    data.get("qty_value"),
                    unit_id,
                    data.get("default_budget_ref"),
                    data.get("made_in"),
                    data.get("info"),
                    data.get("note"),
                    _encode_extra_data(data.get("extra_data")),
                    product_id,
                ),
            )
            if data.get("identifier"):
                cur.execute(
                    """
                    REPLACE INTO product_identifiers
                        (product_id, identifier, type)
                    VALUES (?, ?, ?)
                    """,
                    (product_id, compact_barcode(data["identifier"]), data.get("identifier_type")),
                )
        return self.get_by_id(product_id)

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

    def _get_or_create_category(self, cur, name: str | None) -> int | None:
        if not name:
            return None
        lock = " FOR UPDATE" if get_settings().db_backend.lower() == "mariadb" else ""
        cur.execute("SELECT id FROM categories WHERE LOWER(name) = LOWER(?) AND status_id <> 4 ORDER BY id LIMIT 1" + lock, (name,))
        row = cur.fetchone()
        if row:
            return row["id"]
        cur.execute("INSERT INTO categories (name) VALUES (?)", (name,))
        return cur.lastrowid

    def _get_unit_id(self, cur, symbol: str | None) -> int | None:
        if not symbol:
            return None
        normalized = symbol.strip()
        cur.execute("SELECT id FROM units WHERE lower(symbol) = lower(?) OR lower(name) = lower(?) LIMIT 1", (normalized, normalized))
        row = cur.fetchone()
        return row["id"] if row else None
