from pyintapi.core.settings import get_settings
from pyintdb.core.db import db_cursor


class SettingsRepository:
    def list_locations(self) -> list[dict]:
        with db_cursor(get_settings().db_main) as cur:
            cur.execute("""
                SELECT locations.name, locations.city, location_types.name AS location_type
                FROM locations LEFT JOIN location_types ON location_types.id = locations.type_id
                WHERE locations.status_id != 4
                ORDER BY locations.name, locations.id
            """)
            return cur.fetchall()

    def list_product_categories(self) -> list[dict]:
        with db_cursor(get_settings().db_products) as cur:
            cur.execute("""
                SELECT category.name, category.code, parent.name AS parent
                FROM categories AS category LEFT JOIN categories AS parent ON parent.id = category.parent_id
                WHERE category.status_id != 4
                ORDER BY category.name, category.id
            """)
            return cur.fetchall()

    def list_product_category_records(self) -> list[dict]:
        with db_cursor(get_settings().db_products) as cur:
            cur.execute("""
                SELECT category.id, category.name, category.code, category.parent_id, parent.name AS parent
                FROM categories AS category LEFT JOIN categories AS parent ON parent.id = category.parent_id
                WHERE category.status_id <> 4 ORDER BY category.name, category.id
            """)
            return cur.fetchall()

    def save_product_category(
        self, name: str, code: str | None, parent_id: int | None, category_id: int | None = None
    ) -> dict | None:
        settings = get_settings()
        with db_cursor(settings.db_products) as cur:
            categories = self._lock_product_categories(cur, settings.db_backend.lower() == "sqlite")
            active = {row["id"]: row for row in categories if row["status_id"] != 4}
            if category_id is not None and category_id not in active:
                return None
            ancestors = set()
            current_id = parent_id
            while current_id is not None:
                if current_id == category_id or current_id in ancestors:
                    raise ValueError("A category cannot be its own ancestor.")
                if current_id not in active:
                    raise ValueError("Parent category was not found.")
                ancestors.add(current_id)
                current_id = active[current_id]["parent_id"]
            for row in categories:
                if row["id"] == category_id:
                    continue
                if code and code.casefold() == (row["code"] or "").casefold():
                    raise ValueError("This category code is already in use.")
                if row["id"] in active and name.casefold() == (row["name"] or "").casefold():
                    raise ValueError("A category with this name already exists.")
            if category_id is None:
                cur.execute("INSERT INTO categories (name, code, parent_id) VALUES (?, ?, ?)", (name, code, parent_id))
                category_id = cur.lastrowid
            else:
                cur.execute("""
                    UPDATE categories SET name = ?, code = ?, parent_id = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?
                """, (name, code, parent_id, category_id))
            return {"id": category_id, "name": name, "code": code, "parent_id": parent_id,
                    "parent": active[parent_id]["name"] if parent_id is not None else None}

    def remove_product_category(self, category_id: int) -> bool:
        settings = get_settings()
        with db_cursor(settings.db_products) as cur:
            categories = self._lock_product_categories(cur, settings.db_backend.lower() == "sqlite")
            active = [row for row in categories if row["status_id"] != 4]
            if not any(row["id"] == category_id for row in active):
                return False
            if any(row["parent_id"] == category_id for row in active):
                raise ValueError("Move the subcategories before removing this category.")
            cur.execute("""
                SELECT 1 FROM products WHERE category_id = ? AND status_id <> 4
                UNION ALL SELECT 1 FROM product_category_links AS link
                          JOIN products AS product ON product.id = link.product_id
                          WHERE link.category_id = ? AND link.status_id <> 4 AND product.status_id <> 4 LIMIT 1
            """, (category_id, category_id))
            if cur.fetchone():
                raise ValueError("Move the products before removing this category.")
            cur.execute("UPDATE categories SET status_id = 4, updated_at = CURRENT_TIMESTAMP WHERE id = ?", (category_id,))
            return True

    @staticmethod
    def _lock_product_categories(cur, sqlite: bool) -> list[dict]:
        query = "SELECT id, name, code, parent_id, status_id FROM categories ORDER BY id"
        if sqlite:
            cur.execute("BEGIN IMMEDIATE")
        else:
            query += " FOR UPDATE"
        cur.execute(query)
        return cur.fetchall()

    def list_prefixes(self) -> list[dict]:
        with db_cursor(get_settings().db_system) as cur:
            cur.execute("""
                SELECT prefix, entity_name, database_name
                FROM entity_prefixes WHERE status_id = 1 ORDER BY prefix
            """)
            return cur.fetchall()
