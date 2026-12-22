from collections.abc import Iterator
from itertools import groupby

from pyintapi.core.settings import get_settings
from pyintdb.core.db import db_cursor
from pyintdb.repositories.prefix_repository import PrefixRepository


# The same visibility conditions apply to text matches and direct record opens.
# Each projection uses r for the record being opened.
SOURCES = {
    "note_books": ("work", "notebook", """
        SELECT r.id, r.name AS title, r.description AS detail
        FROM note_books r WHERE r.status_id <> 4 AND r.show_in_search = 1 AND r.user_id = ?"""),
    "note_pages": ("work", "notebook_page", """
        SELECT r.id, r.title, r.book_id, b.name AS detail, r.content AS body
        FROM note_pages r JOIN note_books b ON b.id = r.book_id AND b.user_id = r.user_id
        WHERE r.status_id <> 4 AND b.status_id <> 4 AND b.show_in_search = 1 AND r.user_id = ?"""),
    "vehicles": ("fleet", "vehicle", """
        SELECT r.id, r.public_ref, r.registration_number AS title, r.country_code, brand.name AS brand,
               model.name AS model, v.vin, r.note AS body
        FROM vehicles r LEFT JOIN vin_data v ON v.id = r.vin_data_id
        LEFT JOIN vehicle_brands brand ON brand.id = v.brand_id
        LEFT JOIN vehicle_models model ON model.id = v.model_id
        WHERE r.status_id <> 4"""),
    "products": ("products", "product", """
        SELECT r.id, r.name AS title, r.issued_prefix, b.name AS brand, c.name AS category,
               (SELECT GROUP_CONCAT(i.identifier) FROM product_identifiers i
                WHERE i.product_id = r.id AND i.status_id <> 4) AS identifiers
        FROM products r LEFT JOIN brands b ON b.id = r.brand_id
        LEFT JOIN categories c ON c.id = r.category_id WHERE r.status_id <> 4"""),
    "stock_items": ("products", "stock_item", """
        SELECT r.id, p.name AS title, l.name AS detail, r.serial_number, r.batch_number
        FROM stock_items r JOIN products p ON p.id = r.product_id
        LEFT JOIN stock_locations l ON l.id = r.stock_location_id
        WHERE r.status_id <> 4 AND p.status_id <> 4"""),
    "stock_locations": ("products", "stock_location", """
        SELECT r.id, r.name AS title FROM stock_locations r WHERE r.status_id <> 4"""),
    "contacts": ("main", "contact", """
        SELECT r.id, r.name AS title, r.email, r.phone
        FROM contacts r WHERE r.status_id <> 4 AND r.show_in_search = 1 AND r.user_id = ?"""),
    "locations": ("main", "location", """
        SELECT r.id, r.name AS title, r.address1, r.address2, r.postcode, r.city, r.country
        FROM locations r WHERE r.status_id <> 4 AND r.show_in_search = 1"""),
}


class SearchRepository:
    def __init__(self) -> None:
        self.settings = get_settings()
        self.prefixes = {
            (row["entity_name"], row["table_name"]): row["prefix"]
            for row in PrefixRepository().list_system() if row["status_id"] == 1
        }

    def candidates(self, user_id: int, only_table: str | None = None) -> Iterator[dict]:
        # Sources are grouped by database to share the connection for adjacent queries.
        sources = (only_table,) if only_table else SOURCES
        for database, tables in groupby(sources, key=lambda table: SOURCES[table][0]):
            with db_cursor(getattr(self.settings, "db_" + database)) as cursor:
                for table in tables:
                    yield from self._rows(cursor, user_id, table)

    def _rows(self, cursor, user_id: int, table: str) -> Iterator[dict]:
        database, entity, sql = SOURCES[table]
        prefix = self.prefixes.get((entity, table))
        params = [user_id] if table in ("note_books", "note_pages", "contacts") else []
        cursor.execute(sql, tuple(params))
        while row := cursor.fetchone():
            code = row.get("issued_prefix") or prefix
            row["ref"] = row.get("public_ref") or (f"{code}-{row['id']}" if code else None)
            yield {**row, "database": database, "table": table}

    def resolve(self, user_id: int, ref: str) -> dict | None:
        code, _, number = ref.partition("-")
        if not number.isascii() or not number.isdigit() or len(number) > 18:
            return None
        # Vehicles may have a stored reference whose suffix differs from the row ID.
        for table, (database, entity, sql) in SOURCES.items():
            if table == "products":
                continue  # Product prefixes are issued per record by the catalog.
            prefix = self.prefixes.get((entity, table))
            params = [user_id] if table in ("note_books", "note_pages", "contacts") else []
            if table == "vehicles":
                sql += " AND (r.public_ref = ? OR (r.public_ref IS NULL AND r.id = ?)) ORDER BY r.public_ref IS NULL"
                params.extend([ref, int(number) if code == prefix and not number.startswith("0") else -1])
            elif code == prefix and not number.startswith("0"):
                sql += " AND r.id = ?"
                params.append(int(number))
            else:
                continue
            with db_cursor(getattr(self.settings, "db_" + database)) as cursor:
                cursor.execute(sql + " LIMIT 1", tuple(params))
                row = cursor.fetchone()
            if row:
                return dict(database=database, table=table, id=row["id"], book_id=row.get("book_id"),
                            title=row["title"], ref=ref)
        return None
