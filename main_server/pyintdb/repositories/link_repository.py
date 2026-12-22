from pyintapi.core.settings import get_settings
from pyintdb.core.db import DatabaseUnavailable, db_cursor


from pyintdb.repositories.search_repository import SearchRepository
from pyintdb.repositories.prefix_repository import PrefixRepository
from pyintdb.repositories.product_repository import ProductRepository


VISIBILITY_TABLES = {"note_books", "note_pages", "contacts", "locations"}


def _has_visibility_setting(ref: str) -> bool:
    prefix = PrefixRepository().get(ref.partition("-")[0])
    return bool(prefix and prefix["table_name"] in VISIBILITY_TABLES)


class LinkRepository:
    def resolve(self, value: str, value_type: str, *, user_id: int | None = None) -> dict | None:
        if value_type == "public_ref":
            return self._resolve_public_ref(value, user_id)
        if value_type == "legacy_ref":
            return self._resolve_legacy_ref(value, user_id)
        return None

    def _resolve_public_ref(self, value: str, user_id: int | None) -> dict | None:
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
            # Stored titles must not bypass the live record's visibility setting.
            if link and link["table"] not in VISIBILITY_TABLES and not _has_visibility_setting(value):
                return link
            prefix, _, suffix = value.partition("-")
            if not suffix.isascii() or not suffix.isdigit() or len(suffix) > 18:
                return None
            if prefix.isascii() and len(prefix) == 4 and prefix.isdigit():
                if user_id is not None:
                    target = SearchRepository().resolve(user_id, value)
                    if target:
                        return target
                product = ProductRepository().get_by_id(int(suffix))
                if product and prefix == (product["issued_prefix"] or PrefixRepository().product_prefix()):
                    return dict(database="products", table="products", id=product["id"],
                                ref=value, title=product["name"])
            return None
        except DatabaseUnavailable:
            return None

    def _resolve_legacy_ref(self, value: str, user_id: int | None) -> dict | None:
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
        target = self._resolve_public_ref(row["ref"], user_id)
        if target:
            return target
        try:
            if _has_visibility_setting(row["ref"]):
                return None
        except DatabaseUnavailable:
            return None
        return {"ref": row["ref"]}
