import re
from contextlib import contextmanager

from pyintapi.core.settings import get_settings
from pyintdb.core.db import db_cursor


class MissingPrefix(ValueError):
    """An operation needs a prefix that this installation has not assigned."""


class PrefixRepository:
    columns = "prefix, entity_name, database_name, table_name, info, status_id"

    def _category_prefixes(self) -> list[dict]:
        with db_cursor(get_settings().db_products) as cur:
            cur.execute("""
                SELECT public_prefix AS prefix, name AS entity_name,
                       'products' AS database_name, 'products' AS table_name,
                       'Product category prefix' AS info, status_id
                FROM categories WHERE public_prefix IS NOT NULL
            """)
            return cur.fetchall()

    def list_system(self) -> list[dict]:
        with db_cursor(get_settings().db_system) as cur:
            cur.execute(f"SELECT {self.columns} FROM entity_prefixes ORDER BY prefix")
            return cur.fetchall()

    def list_all(self) -> list[dict]:
        rows = {row["prefix"]: row for row in self._category_prefixes()}
        rows.update((row["prefix"], row) for row in self.list_system())
        return [rows[key] for key in sorted(rows)]

    def get(self, prefix: str) -> dict | None:
        with db_cursor(get_settings().db_system) as cur:
            cur.execute(f"SELECT {self.columns} FROM entity_prefixes WHERE prefix = ?", (prefix,))
            row = cur.fetchone()
        return row or next((r for r in self._category_prefixes() if r["prefix"] == prefix), None)

    def entity_prefix(self, entity: str) -> str:
        with db_cursor(get_settings().db_system) as cur:
            cur.execute("SELECT prefix FROM entity_prefixes WHERE entity_name = ? AND status_id = 1 ORDER BY id LIMIT 1", (entity,))
            row = cur.fetchone()
        if row is None:
            raise MissingPrefix(f"No active prefix for {entity}. Configure it with '1ntdb prefix add'.")
        return row["prefix"]

    def vin_prefix(self) -> str:
        # Older Fleet clients issued 9840 even when the registry listed VIN as 9002.
        with db_cursor(get_settings().db_system) as cur:
            cur.execute("SELECT preset FROM prefix_installation WHERE id = 1")
            if cur.fetchone()["preset"] == "existing":
                return "9840"
        return self.entity_prefix("vin_data")

    def product_prefix(self) -> str:
        return self.entity_prefix("product")

    @contextmanager
    def _allocation(self):
        settings = get_settings()
        sqlite = settings.db_backend.lower() == "sqlite"
        with db_cursor(settings.db_products) as products:
            if sqlite:
                products.execute("BEGIN IMMEDIATE")
            products.execute("SELECT public_prefix FROM categories" + ("" if sqlite else " FOR UPDATE"))
            used = {row["public_prefix"] for row in products.fetchall()}
            products.execute("SELECT DISTINCT issued_prefix FROM products WHERE issued_prefix IS NOT NULL")
            used.update(row["issued_prefix"] for row in products.fetchall())
            with db_cursor(settings.db_system) as cur:
                if sqlite:
                    cur.execute("BEGIN IMMEDIATE")
                cur.execute("SELECT preset FROM prefix_installation WHERE id = 1" + ("" if sqlite else " FOR UPDATE"))
                cur.fetchone()
                cur.execute("SELECT prefix FROM entity_prefixes")
                used.update(row["prefix"] for row in cur.fetchall())
                yield cur, products, used

    def register(self, prefix: str, entity: str, database: str, table: str, extension: str | None = None) -> None:
        if not re.fullmatch(r"[0-9]{4}", prefix):
            raise ValueError("Use a four-digit prefix.")
        if not all(re.fullmatch(r"[a-z][a-z0-9_]{0,62}", value) for value in (entity, database, table)):
            raise ValueError("Use lowercase identifiers of up to 63 characters.")
        if int(prefix) >= 9000:
            raise ValueError("9000-9999 is reserved for the system.")
        with self._allocation() as (cur, products, used):
            if extension or int(prefix) >= 6000:
                cur.execute("SELECT extension_key FROM prefix_extensions WHERE block_start = ?", (int(prefix) // 100 * 100,))
                owner = cur.fetchone()
                if not extension or not owner or owner["extension_key"] != extension:
                    raise ValueError("Register the prefix within its allocated extension block.")
                entity = f"{extension}.{entity}"
            cur.execute("SELECT 1 FROM entity_prefixes WHERE entity_name = ?", (entity,))
            if cur.fetchone() or prefix in used:
                raise ValueError("The prefix or entity key is already in use.")
            cur.execute("INSERT INTO entity_prefixes (prefix, entity_name, database_name, table_name) VALUES (?, ?, ?, ?)",
                        (prefix, entity, database, table))
            if database == table == "products":
                # The category library may have been installed before any IDs were assigned.
                products.execute("""
                    UPDATE categories SET public_prefix = ?, updated_at = CURRENT_TIMESTAMP
                    WHERE system_name = ? AND parent_id IS NULL AND public_prefix IS NULL AND status_id = 1
                      AND EXISTS (SELECT 1 FROM category_library WHERE entity_name = ?)
                """, (prefix, entity, entity))

    def install_extension(self, key: str, preferred: int = 6000) -> int:
        if not re.fullmatch(r"[a-z][a-z0-9_]{0,30}", key):
            raise ValueError("Use a lowercase extension key of up to 31 characters.")
        blocks = list(range(6000, 9000, 100))
        if preferred not in blocks:
            raise ValueError("Choose a hundred-aligned block from 6000 through 8900.")
        with self._allocation() as (cur, _, used):
            cur.execute("SELECT extension_key, block_start FROM prefix_extensions")
            owners = {row["extension_key"]: row["block_start"] for row in cur.fetchall()}
            if key in owners:
                return owners[key]
            occupied = set(owners.values()) | {int(p) // 100 * 100 for p in used if p}
            start = next((block for block in [preferred, *blocks] if block not in occupied), None)
            if start is None:
                raise ValueError("All extension blocks are in use.")
            cur.execute("INSERT INTO prefix_extensions (extension_key, block_start) VALUES (?, ?)", (key, start))
            if key == "osp":
                for offset, entity, table in [(0, "product", "products"), (10, "release", "releases"),
                                              (20, "media", "media"), (30, "document", "documents")]:
                    cur.execute("INSERT INTO entity_prefixes (prefix, entity_name, database_name, table_name) VALUES (?, ?, ?, ?)",
                                (str(start + offset), f"osp.{entity}", "osp", table))
            return start
