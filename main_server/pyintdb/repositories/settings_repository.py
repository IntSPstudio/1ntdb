from pyintapi.core.settings import get_settings
from pyintdb.core.system_names import make_system_name
from pyintdb.core.db import db_cursor
from pyintdb.repositories.category_library import category_aliases, install_library, set_translation
from pyintdb.repositories.prefix_repository import PrefixRepository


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

    def initialize_product_categories(self) -> None:
        settings = get_settings()
        if settings.product_category_preset == "standard":
            with db_cursor(settings.db_products) as cur:
                sqlite = settings.db_backend.lower() == "sqlite"
                install_library(cur, lambda: self._lock_product_categories(cur, sqlite), sqlite=sqlite)

    def list_product_category_records(self) -> list[dict]:
        settings = get_settings()
        with db_cursor(settings.db_products) as cur:
            sqlite = settings.db_backend.lower() == "sqlite"
            install_library(cur, lambda: self._lock_product_categories(cur, sqlite), sqlite=sqlite)
            cur.execute("""
                SELECT category.id, category.name, category.system_name, category.code, category.public_prefix,
                       category.parent_id, parent.name AS parent, en.name AS name_en, fi.name AS name_fi
                FROM categories AS category LEFT JOIN categories AS parent ON parent.id = category.parent_id
                LEFT JOIN category_translations en ON en.category_id = category.id AND en.language_code = 'en'
                LEFT JOIN category_translations fi ON fi.category_id = category.id AND fi.language_code = 'fi'
                WHERE category.status_id <> 4 ORDER BY category.name, category.id
            """)
            return cur.fetchall()

    def save_product_category(
        self, name: str, code: str | None, parent_id: int | None, category_id: int | None = None,
        public_prefix: str | None = None, update_prefix: bool = False, translations: dict | None = None,
    ) -> dict | None:
        settings = get_settings()
        with db_cursor(settings.db_products) as cur:
            categories = self._lock_product_categories(cur, settings.db_backend.lower() == "sqlite")
            active = {row["id"]: row for row in categories if row["status_id"] != 4}
            if category_id is not None and category_id not in active:
                return None
            if category_id is not None and not update_prefix:
                public_prefix = active[category_id]["public_prefix"]
            if public_prefix:
                if parent_id is not None:
                    raise ValueError("Only a top-level category can have a product prefix.")
                with db_cursor(settings.db_system) as system:
                    system.execute("SELECT entity_name, database_name, table_name FROM entity_prefixes WHERE prefix = ?", (public_prefix,))
                    reserved = system.fetchone()
                    allowed_category = (reserved and reserved["database_name"] == "products"
                                        and reserved["table_name"] == "products" and reserved["entity_name"] != "product")
                    changed = category_id is None or active[category_id]["public_prefix"] != public_prefix
                    if changed and (int(public_prefix) >= 6000 or (reserved and not allowed_category)):
                        raise ValueError("This prefix is already reserved in the 1NT-ID registry.")
                if any(row["public_prefix"] == public_prefix and row["id"] != category_id for row in categories):
                    raise ValueError("This product prefix is already in use.")
                if category_id is None or active[category_id]["public_prefix"] != public_prefix:
                    cur.execute("SELECT id FROM products WHERE issued_prefix = ? LIMIT 1", (public_prefix,))
                    if cur.fetchone():
                        raise ValueError("This prefix has already been issued to products.")
            ancestors = set()
            current_id = parent_id
            while current_id is not None:
                if current_id == category_id or current_id in ancestors:
                    raise ValueError("A category cannot be its own ancestor.")
                if current_id not in active:
                    raise ValueError("Parent category was not found.")
                ancestors.add(current_id)
                current_id = active[current_id]["parent_id"]
            translations = translations or {}
            aliases = category_aliases(cur)
            labels = {name.casefold(), *(value.casefold() for value in translations.values() if value)}
            for row in categories:
                if row["id"] == category_id:
                    continue
                if code and code.casefold() == (row["code"] or "").casefold():
                    raise ValueError("This category code is already in use.")
                if row["id"] in active and row["parent_id"] == parent_id and (
                        labels & (aliases.get(row["id"], set()) | {(row["name"] or "").casefold()})):
                    raise ValueError("A category with this name already exists.")
            if category_id is None:
                cur.execute("INSERT INTO categories (name, code, parent_id, public_prefix) VALUES (?, ?, ?, ?)", (name, code, parent_id, public_prefix))
                category_id = cur.lastrowid
                set_category_system_name(cur, category_id, name)
            else:
                cur.execute("""
                    UPDATE categories SET name = ?, code = ?, parent_id = ?, public_prefix = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?
                """, (name, code, parent_id, public_prefix, category_id))
            for language, value in translations.items():
                set_translation(cur, category_id, language, value)
            return {"id": category_id, "name": name, "code": code, "parent_id": parent_id,
                    "public_prefix": public_prefix, "parent": active[parent_id]["name"] if parent_id is not None else None}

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
            cur.execute("SELECT id FROM stock_items WHERE category_id = ? LIMIT 1", (category_id,))
            if cur.fetchone():
                raise ValueError("This category is used by inventory.")
            cur.execute("UPDATE categories SET status_id = 4, updated_at = CURRENT_TIMESTAMP WHERE id = ?", (category_id,))
            return True

    @staticmethod
    def _lock_product_categories(cur, sqlite: bool) -> list[dict]:
        query = "SELECT id, name, code, parent_id, public_prefix, status_id FROM categories ORDER BY id"
        if sqlite:
            cur.execute("BEGIN IMMEDIATE")
        else:
            query += " FOR UPDATE"
        cur.execute(query)
        return cur.fetchall()

    def list_prefixes(self) -> list[dict]:
        return [
            {key: row[key] for key in ("prefix", "entity_name", "database_name")}
            for row in PrefixRepository().list_all() if row["status_id"] == 1
        ]


def set_category_system_name(cur, category_id, name):
    key = make_system_name(name, "class")
    # Include the immutable ID so equal display names in different classes stay distinct.
    cur.execute("UPDATE categories SET system_name = ? WHERE id = ?", (f"c{category_id}_{key}", category_id))
