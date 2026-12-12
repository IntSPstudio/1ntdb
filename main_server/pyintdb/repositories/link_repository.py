from pyintapi.core.settings import get_settings
from pyintdb.core.db import DatabaseUnavailable, db_cursor


from pyintdb.repositories.prefix_repository import PrefixRepository
from pyintdb.repositories.product_repository import ProductRepository


class LinkRepository:
    def resolve(self, value: str, value_type: str) -> dict | None:
        if value_type == "public_ref":
            return self._resolve_public_ref(value)
        if value_type == "legacy_ref":
            return self._resolve_legacy_ref(value)
        return None

    def _resolve_public_ref(self, value: str) -> dict | None:
        settings = get_settings()
        query = """
            SELECT database_name AS `database`, table_name AS `table`, target_id AS id,
                   link_value AS ref, title
            FROM links
            WHERE link_value = ?
              AND status_id != 4
            LIMIT 1
        """
        try:
            with db_cursor(settings.db_system) as cur:
                cur.execute(query, (value,))
                link = cur.fetchone()
            if link:
                return link
            prefix, _, suffix = value.partition("-")
            if not suffix.isascii() or not suffix.isdigit() or len(suffix) > 18:
                return None
            if prefix.isascii() and len(prefix) == 4 and prefix.isdigit():
                product = ProductRepository().get_by_id(int(suffix))
                if product and prefix == (product["issued_prefix"] or PrefixRepository().product_prefix()):
                    return dict(database="products", table="products", id=product["id"],
                                ref=value, title=product["name"])
            return None
        except DatabaseUnavailable:
            return None

    def _resolve_legacy_ref(self, value: str) -> dict | None:
        settings = get_settings()
        query = """
            SELECT new_ref AS ref
            FROM legacy_references
            WHERE legacy_ref = ?
              AND status_id != 4
            LIMIT 1
        """
        try:
            with db_cursor(settings.db_system) as cur:
                cur.execute(query, (value,))
                row = cur.fetchone()
        except DatabaseUnavailable:
            return None

        if row is None:
            return None
        return self._resolve_public_ref(row["ref"]) or {"ref": row["ref"]}
