from pyintapi.core.settings import get_settings
from pyintdb.core.db import DatabaseUnavailable, db_cursor


class StockLocationNotFound(RuntimeError):
    pass


def parse_public_ref_id(value: str, expected_prefix: str | None = None) -> int:
    if "-" not in value:
        return int(value)
    prefix, item_id = value.split("-", 1)
    if expected_prefix is not None and prefix != expected_prefix:
        raise ValueError(f"Expected prefix {expected_prefix}, got {prefix}.")
    return int(item_id)


def stock_address_id(location_ref: str | None) -> int | None:
    if not location_ref:
        return None
    value = location_ref[5:] if location_ref.startswith("9005-") else location_ref
    if not value.isascii() or not value.isdigit():
        return None
    address_id = int(value)
    return address_id if 0 < address_id <= 2_147_483_647 else None


class StockRepository:
    def list_locations(self) -> list[dict]:
        with db_cursor(get_settings().db_products) as cur:
            cur.execute("SELECT id, name, location_ref FROM stock_locations WHERE status_id != 4 ORDER BY name, id")
            return cur.fetchall()

    def create_location(self, name: str, location_ref: str | None = None) -> dict:
        settings = get_settings()
        with db_cursor(settings.db_products) as cur:
            lock = self._start_location_write(cur, settings.db_backend.lower() == "sqlite")
            return self._get_or_create_location(cur, name, location_ref, lock)

    def rename_location(self, location_id: int, name: str, *, location_ref: str | None = None,
                        change_address: bool = False) -> dict | None:
        settings = get_settings()
        with db_cursor(settings.db_products) as cur:
            lock = self._start_location_write(cur, settings.db_backend.lower() == "sqlite")
            location = self._get_location(cur, location_id, lock)
            if location is None:
                return None
            destination = location_ref if change_address else location["location_ref"]
            if location["name"] == name and location["location_ref"] == destination:
                return location
            if any(row["id"] != location_id for row in self._locations_named(cur, name, destination, lock)):
                raise ValueError("A stock location with this name already exists.")
            cur.execute("UPDATE stock_locations SET name = ?, location_ref = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
                        (name, destination, location_id))
            return {"id": location_id, "name": name, "location_ref": destination}

    def _get_or_create_location(self, cur, name: str, location_ref: str | None, lock: str) -> dict:
        existing = self._locations_named(cur, name, location_ref, lock)
        if existing:
            return existing[0]
        cur.execute("INSERT INTO stock_locations (name, location_ref) VALUES (?, ?)", (name, location_ref))
        return {"id": cur.lastrowid, "name": name, "location_ref": location_ref}

    @staticmethod
    def _start_location_write(cur, sqlite: bool) -> str:
        if sqlite:
            cur.execute("BEGIN IMMEDIATE")
            return ""
        return " FOR UPDATE"

    @staticmethod
    def _get_location(cur, location_id: int, lock: str = "") -> dict | None:
        cur.execute("SELECT id, name, location_ref FROM stock_locations WHERE id = ? AND status_id <> 4" + lock, (location_id,))
        return cur.fetchone()

    @staticmethod
    def _locations_named(cur, name: str, location_ref: str | None, lock: str, *, all_addresses: bool = False) -> list[dict]:
        query = "SELECT id, name, location_ref FROM stock_locations WHERE LOWER(name) = LOWER(?) AND status_id <> 4"
        address_id = stock_address_id(location_ref)
        if all_addresses:
            cur.execute(query + " ORDER BY id LIMIT 2" + lock, (name,))
        elif address_id is not None:
            cur.execute(query + " AND location_ref IN (?, ?) ORDER BY id" + lock, (name, str(address_id), f"9005-{address_id}"))
        else:
            cur.execute(query + " AND COALESCE(location_ref, '') = ? ORDER BY id" + lock, (name, location_ref or ""))
        return cur.fetchall()

    def update_status(self, stock_item_id: int, status_id: int) -> dict:
        settings = get_settings()
        with db_cursor(settings.db_products) as cur:
            cur.execute("SELECT id FROM stock_items WHERE id = ? AND status_id != 4", (stock_item_id,))
            if cur.fetchone() is None:
                raise ValueError("Inventory item was not found.")
            cur.execute("UPDATE stock_items SET status_id = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?", (status_id, stock_item_id))
            return {"id": stock_item_id, "status_id": status_id}

    def update_location(self, stock_item_id: int, location_name: str | None = None, *, location_id: int | None = None) -> dict:
        settings = get_settings()
        with db_cursor(settings.db_products) as cur:
            lock = self._start_location_write(cur, settings.db_backend.lower() == "sqlite")
            cur.execute("SELECT product_id, stock_location_id FROM stock_items WHERE id=? AND status_id != 4" + lock, (stock_item_id,))
            item = cur.fetchone()
            if item is None:
                raise LookupError("Inventory item was not found.")
            if location_id is not None:
                location = self._get_location(cur, location_id, lock)
                if location is None:
                    raise LookupError("Stock location was not found.")
            else:
                if location_name is None:
                    raise ValueError("Choose a stock location.")
                matches = self._locations_named(cur, location_name, None, lock, all_addresses=True)
                if len(matches) > 1:
                    raise ValueError("Select the stock location by its ID because the name is shared by multiple addresses.")
                location = matches[0] if matches else self._get_or_create_location(cur, location_name, None, lock)
            location_id = location["id"]
            cur.execute("UPDATE stock_items SET stock_location_id=?, updated_at=CURRENT_TIMESTAMP WHERE id=?", (location_id, stock_item_id))
            cur.execute("INSERT INTO stock_movements (product_id, stock_item_id, movement_type, quantity, from_location_id, to_location_id, reason) VALUES (?, ?, 'location_update', 0, ?, ?, 'Location changed')", (item["product_id"], stock_item_id, item.get("stock_location_id"), location_id))
            return {"id": stock_item_id, "stock_location_id": location_id, "location": location["name"]}

    def list_items(self) -> list[dict]:
        settings = get_settings()
        query = """
            SELECT
                si.id,
                si.status_id,
                si.product_id,
                p.name AS product_name,
                b.name AS manufacturer,
                si.stock_location_id,
                sl.name AS stock_location,
                si.current_quantity,
                qu.symbol AS quantity_unit,
                si.measured_weight,
                u.symbol AS weight_unit,
                si.condition_name,
                si.info,
                si.note
            FROM stock_items si
            JOIN products p ON p.id = si.product_id
            LEFT JOIN brands b ON b.id = si.manufacturer_brand_id
            LEFT JOIN stock_locations sl ON sl.id = si.stock_location_id
            LEFT JOIN units qu ON qu.id = si.quantity_unit_id
            LEFT JOIN units u ON u.id = si.weight_unit_id
            WHERE si.status_id != 4
            ORDER BY si.id DESC
        """
        try:
            with db_cursor(settings.db_products) as cur:
                cur.execute(query)
                return cur.fetchall()
        except DatabaseUnavailable:
            return []

    def add_item(
        self,
        product_ref: str,
        stock_location_id: int | None = None,
        manufacturer_brand_id: int | None = None,
        measured_weight: float | None = None,
        weight_unit: str | None = None,
        quantity: float | None = None,
        quantity_unit: str | None = None,
        condition_name: str | None = None,
        note: str | None = None,
    ) -> dict:
        settings = get_settings()
        product_id = parse_public_ref_id(product_ref, "9001")
        try:
            with db_cursor(settings.db_products) as cur:
                product = self._get_product_defaults(cur, product_id)
                if product is None:
                    raise ValueError(f"Product was not found: {product_ref}")
                if stock_location_id is not None and self._get_location(cur, stock_location_id) is None:
                    raise StockLocationNotFound("Stock location was not found.")

                selected_manufacturer_id = (
                    manufacturer_brand_id or product.get("default_manufacturer_brand_id")
                )
                selected_quantity = (
                    quantity if quantity is not None else product.get("qty_value")
                )
                selected_quantity_unit_id = self._resolve_unit_id(
                    cur,
                    quantity_unit,
                    fallback_id=product.get("unit_id"),
                )
                weight_unit_id = self._resolve_unit_id(cur, weight_unit)
                cur.execute(
                    """
                    INSERT INTO stock_items (
                        product_id,
                        stock_location_id,
                        manufacturer_brand_id,
                        current_quantity,
                        quantity_unit_id,
                        measured_weight,
                        weight_unit_id,
                        condition_name,
                        note
                    )
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        product_id,
                        stock_location_id,
                        selected_manufacturer_id,
                        selected_quantity,
                        selected_quantity_unit_id,
                        measured_weight,
                        weight_unit_id,
                        condition_name,
                        note,
                    ),
                )
                stock_item_id = cur.lastrowid
                if selected_quantity is not None:
                    self._insert_quantity_log(
                        cur,
                        stock_item_id,
                        selected_quantity,
                        selected_quantity_unit_id,
                        "initial",
                        note,
                    )
                if measured_weight is not None:
                    self._insert_weight_log(
                        cur,
                        stock_item_id,
                        measured_weight,
                        weight_unit_id,
                        note,
                    )
        except (DatabaseUnavailable, ValueError) as exc:
            raise RuntimeError(str(exc)) from exc

        return {
            "created": True,
            "id": stock_item_id,
            "ref": f"2008-{stock_item_id}" if stock_item_id is not None else None,
            "product_ref": f"9001-{product_id}",
            "manufacturer_brand_id": selected_manufacturer_id,
            "current_quantity": selected_quantity,
            "quantity_unit": quantity_unit,
            "measured_weight": measured_weight,
            "weight_unit": weight_unit,
        }

    def add_quantity(
        self,
        stock_item_ref: str,
        quantity: float,
        unit: str | None = None,
        event_type: str = "measurement",
        note: str | None = None,
    ) -> dict:
        settings = get_settings()
        stock_item_id = parse_public_ref_id(stock_item_ref, "2008")
        try:
            with db_cursor(settings.db_products) as cur:
                unit_id = self._resolve_unit_id(cur, unit)
                cur.execute(
                    """
                    UPDATE stock_items
                    SET current_quantity = ?, quantity_unit_id = ?
                    WHERE id = ?
                    """,
                    (quantity, unit_id, stock_item_id),
                )
                quantity_log_id = self._insert_quantity_log(
                    cur,
                    stock_item_id,
                    quantity,
                    unit_id,
                    event_type,
                    note,
                )
        except (DatabaseUnavailable, ValueError) as exc:
            raise RuntimeError(str(exc)) from exc

        return {
            "created": True,
            "id": quantity_log_id,
            "ref": f"2011-{quantity_log_id}" if quantity_log_id is not None else None,
            "stock_item_ref": f"2008-{stock_item_id}",
            "quantity": quantity,
            "unit": unit,
            "event_type": event_type,
        }

    def quantity_history(self, stock_item_ref: str) -> list[dict]:
        settings = get_settings()
        stock_item_id = parse_public_ref_id(stock_item_ref, "2008")
        query = """
            SELECT
                sql.id,
                sql.stock_item_id,
                sql.quantity,
                u.symbol AS unit,
                sql.quantity_event_type,
                sql.measured_at,
                sql.note
            FROM stock_quantity_log sql
            LEFT JOIN units u ON u.id = sql.unit_id
            WHERE sql.stock_item_id = ?
              AND sql.status_id != 4
            ORDER BY sql.measured_at DESC, sql.id DESC
        """
        try:
            with db_cursor(settings.db_products) as cur:
                cur.execute(query, (stock_item_id,))
                return cur.fetchall()
        except (DatabaseUnavailable, ValueError):
            return []

    def add_weight(
        self,
        stock_item_ref: str,
        measured_weight: float,
        weight_unit: str | None = None,
        note: str | None = None,
    ) -> dict:
        settings = get_settings()
        stock_item_id = parse_public_ref_id(stock_item_ref, "2008")
        try:
            with db_cursor(settings.db_products) as cur:
                weight_unit_id = self._resolve_unit_id(cur, weight_unit)
                cur.execute(
                    """
                    UPDATE stock_items
                    SET measured_weight = ?, weight_unit_id = ?
                    WHERE id = ?
                    """,
                    (measured_weight, weight_unit_id, stock_item_id),
                )
                weight_log_id = self._insert_weight_log(
                    cur,
                    stock_item_id,
                    measured_weight,
                    weight_unit_id,
                    note,
                )
        except (DatabaseUnavailable, ValueError) as exc:
            raise RuntimeError(str(exc)) from exc

        return {
            "created": True,
            "id": weight_log_id,
            "ref": f"2010-{weight_log_id}" if weight_log_id is not None else None,
            "stock_item_ref": f"2008-{stock_item_id}",
            "measured_weight": measured_weight,
            "weight_unit": weight_unit,
        }

    def weight_history(self, stock_item_ref: str) -> list[dict]:
        settings = get_settings()
        stock_item_id = parse_public_ref_id(stock_item_ref, "2008")
        query = """
            SELECT
                swl.id,
                swl.stock_item_id,
                swl.measured_weight,
                u.symbol AS weight_unit,
                swl.measured_at,
                swl.note
            FROM stock_weight_log swl
            LEFT JOIN units u ON u.id = swl.weight_unit_id
            WHERE swl.stock_item_id = ?
              AND swl.status_id != 4
            ORDER BY swl.measured_at DESC, swl.id DESC
        """
        try:
            with db_cursor(settings.db_products) as cur:
                cur.execute(query, (stock_item_id,))
                return cur.fetchall()
        except (DatabaseUnavailable, ValueError):
            return []

    def _get_product_defaults(self, cur, product_id: int) -> dict | None:
        cur.execute(
            """
            SELECT id, default_manufacturer_brand_id, qty_value, unit_id
            FROM products
            WHERE id = ?
              AND status_id != 4
            LIMIT 1
            """,
            (product_id,),
        )
        return cur.fetchone()

    def _resolve_unit_id(
        self,
        cur,
        unit: str | None,
        fallback_id: int | None = None,
    ) -> int | None:
        if unit is None or not unit.strip():
            return fallback_id
        cur.execute(
            """
            SELECT id
            FROM units
            WHERE lower(name) = lower(?)
               OR lower(symbol) = lower(?)
            LIMIT 1
            """,
            (unit.strip(), unit.strip()),
        )
        row = cur.fetchone()
        if row is None:
            raise ValueError(f"Weight unit was not found: {unit}")
        return row["id"]

    def _insert_quantity_log(
        self,
        cur,
        stock_item_id: int | None,
        quantity: float,
        unit_id: int | None,
        event_type: str,
        note: str | None,
    ) -> int | None:
        cur.execute(
            """
            INSERT INTO stock_quantity_log (
                stock_item_id,
                quantity,
                unit_id,
                quantity_event_type,
                source,
                note
            )
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (stock_item_id, quantity, unit_id, event_type, "cli", note),
        )
        return cur.lastrowid

    def _insert_weight_log(
        self,
        cur,
        stock_item_id: int | None,
        measured_weight: float,
        weight_unit_id: int | None,
        note: str | None,
    ) -> int | None:
        cur.execute(
            """
            INSERT INTO stock_weight_log (
                stock_item_id,
                measured_weight,
                weight_unit_id,
                source,
                note
            )
            VALUES (?, ?, ?, ?, ?)
            """,
            (stock_item_id, measured_weight, weight_unit_id, "cli", note),
        )
        return cur.lastrowid
