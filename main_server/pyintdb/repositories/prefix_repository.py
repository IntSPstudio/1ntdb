import re
from contextlib import contextmanager

from pyintapi.core.settings import get_settings
from pyintdb.core.db import db_cursor

# Only the original OSP package may adopt the pre-UUID OSP namespace.
OSP_UUID = "0629880c-9f27-4e9e-bff3-6ef0d46d89d8"


class PluginConflict(ValueError):
    """A permanent reservation cannot be assigned to this package."""


class MissingPrefix(ValueError):
    """An operation needs a prefix that this installation has not assigned."""


class PrefixRepository:
    columns = "prefix, entity_name, database_name, table_name, info, status_id"

    def ensure_notebook_prefixes(self) -> None:
        """Complete the original standard reservation without claiming custom numbers."""
        with db_cursor(get_settings().db_system) as cur:
            cur.execute("SELECT preset FROM prefix_installation WHERE id = 1")
            if cur.fetchone()["preset"] != "standard":
                return
        if self.notebook_prefixes() == {"note_books": "1070", "note_pages": "1071"}:
            return
        with self._allocation() as (cur, _, used):
            cur.execute("SELECT 1 FROM links WHERE link_value LIKE '1070-%' LIMIT 1")
            if not cur.fetchone():
                cur.execute(
                    """UPDATE entity_prefixes SET database_name = 'work', table_name = 'note_books',
                              updated_at = CURRENT_TIMESTAMP
                       WHERE prefix = '1070' AND entity_name = 'notebook' AND status_id = 1
                         AND database_name = 'miscellaneous' AND table_name = 'notebooks'"""
                )
            if "1071" in used:
                return
            cur.execute("SELECT 1 FROM entity_prefixes WHERE entity_name = 'notebook_page' LIMIT 1")
            if cur.fetchone():
                return
            cur.execute("SELECT 1 FROM links WHERE link_value LIKE '1071-%' LIMIT 1")
            if not cur.fetchone():
                cur.execute(
                    """INSERT INTO entity_prefixes (prefix, entity_name, database_name, table_name, info)
                       VALUES ('1071', 'notebook_page', 'work', 'note_pages', 'Notebook page')"""
                )

    def notebook_prefixes(self) -> dict[str, str]:
        with db_cursor(get_settings().db_system) as cur:
            cur.execute(
                """SELECT table_name, prefix FROM entity_prefixes
                   WHERE status_id = 1 AND database_name = 'work'
                     AND ((entity_name = 'notebook' AND table_name = 'note_books')
                       OR (entity_name = 'notebook_page' AND table_name = 'note_pages'))"""
            )
            return {row["table_name"]: row["prefix"] for row in cur.fetchall()}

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

    def activate_plugin(self, uuid: str, key: str, version: str,
                        database: str, entities: dict[str, str]) -> None:
        """Claim a permanent namespace and its entities under the allocator lock."""
        with self._allocation() as (cur, _, used):
            cur.execute("SELECT plugin_uuid, namespace_key FROM plugin_registry")
            owners = {row["namespace_key"]: row["plugin_uuid"] for row in cur.fetchall()}
            namespaces = {owner: name for name, owner in owners.items()}
            namespace = namespaces.get(uuid, "osp" if uuid == OSP_UUID else key)
            cur.execute("SELECT extension_key, block_start FROM prefix_extensions")
            blocks = {row["extension_key"]: row["block_start"] for row in cur.fetchall()}
            for name in {namespace, key}:
                if owners.get(name, uuid) != uuid or (
                    (name in blocks or name == "osp") and not (name == "osp" and uuid == OSP_UUID)
                ):
                    raise PluginConflict("This plugin ID already belongs to another reservation.")

            if uuid not in namespaces:
                cur.execute("INSERT INTO plugin_registry (plugin_uuid, namespace_key) VALUES (?, ?)",
                            (uuid, namespace))
            cur.execute("SELECT entity_name, database_name, table_name, status_id FROM entity_prefixes")
            existing = {row["entity_name"]: row for row in cur.fetchall()}
            reserved = set(blocks.values())
            free = (str(n) for n in range(6000, 9000)
                    if n // 100 * 100 not in reserved and str(n) not in used)
            for entity, table in entities.items():
                full_key = f"{namespace}.{entity}"
                if full_key in existing:
                    old = existing[full_key]
                    if (old["database_name"], old["table_name"], old["status_id"]) != (database, table, 1):
                        raise PluginConflict("The reserved entity is inactive or its target has changed.")
                    continue
                prefix = next(free, None)
                if prefix is None:
                    raise PluginConflict("No free plugin prefixes remain.")
                cur.execute(
                    "INSERT INTO entity_prefixes (prefix, entity_name, database_name, table_name) VALUES (?, ?, ?, ?)",
                    (prefix, full_key, database, table),
                )
            cur.execute("UPDATE plugin_registry SET active_version = ? WHERE plugin_uuid = ?", (version, uuid))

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
            cur.execute("SELECT 1 FROM plugin_registry WHERE namespace_key = ?", (key,))
            if cur.fetchone():
                raise ValueError("This plugin already uses automatic prefix allocation.")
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
