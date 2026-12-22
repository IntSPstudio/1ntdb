import sqlite3
from contextlib import contextmanager
from datetime import date, timedelta
from decimal import Decimal, ROUND_HALF_UP

from pyintapi.core.settings import get_settings
from pyintdb.repositories.product_repository import ProductRepository, _decode_extra_data, _encode_extra_data, resolve_weight_tracking
from pyintdb.repositories.prefix_repository import PrefixRepository
from pyintdb.core.weights import GRAMS_PER_UNIT
from pyintdb.core.db import DatabaseUnavailable, db_cursor, mariadb




def _weight_in_unit(value, source: str, target: str) -> float:
    weight = Decimal(str(value))
    if not weight.is_finite() or weight < 0:
        raise ValueError("Weight must be finite and nonnegative.")
    if source != target:
        if source not in GRAMS_PER_UNIT or target not in GRAMS_PER_UNIT:
            raise ValueError(f"Cannot convert weight from {source} to {target}.")
        weight = weight * GRAMS_PER_UNIT[source] / GRAMS_PER_UNIT[target]
    if weight >= Decimal("999999999.9995"):
        raise ValueError("Weight exceeds the supported range.")
    return float(weight.quantize(Decimal("0.001"), rounding=ROUND_HALF_UP))


class DuplicateSerialNumber(Exception):
    pass


@contextmanager
def stock_write(database):
    errors = (sqlite3.IntegrityError, mariadb.IntegrityError) if mariadb else (sqlite3.IntegrityError,)
    try:
        with db_cursor(database) as cur:
            yield cur
    except errors as exc:
        if "stock_items.serial_number" in str(exc) or "uq_stock_product_serial" in str(exc):
            raise DuplicateSerialNumber("This product already has an item with that serial number.") from exc
        raise


class StockLocationNotFound(RuntimeError):
    pass


class StockEditConflict(RuntimeError):
    pass


def require_weight_tracking(cur, product_id):
    cur.execute("SELECT weight_tracking FROM products WHERE id=?", (product_id,))
    row = cur.fetchone()
    if not row or row["weight_tracking"] == 0:
        raise ValueError("Enable weight tracking in the catalog before recording weights.")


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
    value = location_ref[5:] if "-" in location_ref and location_ref.startswith(PrefixRepository().entity_prefix("location") + "-") else location_ref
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
            cur.execute(query + " AND location_ref IN (?, ?) ORDER BY id" + lock, (name, str(address_id), f"{PrefixRepository().entity_prefix('location')}-{address_id}"))
        else:
            cur.execute(query + " AND COALESCE(location_ref, '') = ? ORDER BY id" + lock, (name, location_ref or ""))
        return cur.fetchall()

    def update_status(self, stock_item_id: int, status_id: int, details=None) -> dict:
        settings = get_settings()
        with stock_write(settings.db_products) as cur:
            lock = self._start_location_write(cur, settings.db_backend.lower() == "sqlite")
            cur.execute("SELECT * FROM stock_items WHERE id = ? AND status_id != 4" + lock, (stock_item_id,))
            item = cur.fetchone()
            if item is None:
                raise ValueError("Inventory item was not found.")
            if details is not None:
                if "tare_weight" in details:
                    require_weight_tracking(cur, item["product_id"])
                if "expiry_date" in details and details["expiry_date"] != str(item["expiry_date"] or ""):
                    item["expiry_estimated"] = False
                if "manufacturer" in details:
                    item["manufacturer_brand_id"] = ProductRepository()._get_or_create_brand(cur, details["manufacturer"])
                item.update(details)
                extra = _decode_extra_data(item["extra_data"]) or {}
                for field in ("tare_weight", "made_in", "raw_material_countries"):
                    if field in details:
                        extra[field] = details[field]
                cur.execute("""UPDATE stock_items SET info=?, note=?, batch_number=?, serial_number=?,
                               manufactured_at=?, purchased_at=?, extra_data=?, packaged_at=?, expiry_type=?,
                               condition_name=?, manufacturer_brand_id=?, expiry_date=?, expiry_estimated=? WHERE id=?""",
                            (item["info"], item["note"], item["batch_number"], item["serial_number"],
                             item["manufactured_at"], item["purchased_at"], _encode_extra_data(extra),
                             item["packaged_at"], item["expiry_type"], item["condition_name"], item["manufacturer_brand_id"],
                             item["expiry_date"], item["expiry_estimated"], stock_item_id))
            if item["status_id"] != status_id:
                cur.execute("UPDATE stock_items SET status_id = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?", (status_id, stock_item_id))
                cur.execute("INSERT INTO stock_status_log (stock_item_id, status_id) VALUES (?, ?)", (stock_item_id, status_id))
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
            self._move_item(cur, stock_item_id, item, location_id)
            return {"id": stock_item_id, "stock_location_id": location_id, "location": location["name"]}

    @staticmethod
    def _move_item(cur, item_id, item, location_id):
        cur.execute("UPDATE stock_items SET stock_location_id=?, updated_at=CURRENT_TIMESTAMP WHERE id=?", (location_id, item_id))
        cur.execute("""INSERT INTO stock_movements (product_id, stock_item_id, movement_type, quantity,
                       from_location_id, to_location_id, reason) VALUES (?, ?, 'location_update', 0, ?, ?, 'Location changed')""",
                    (item["product_id"], item_id, item.get("stock_location_id"), location_id))

    def edit_cells(self, rows: list[dict]) -> None:
        settings = get_settings()
        editable = {"current_quantity", "measured_weight", "stock_location_id", "expiry_date",
                    "batch_number", "serial_number", "condition_name", "note"}
        with stock_write(settings.db_products) as cur:
            lock = self._start_location_write(cur, settings.db_backend.lower() == "sqlite")
            for row in sorted(rows, key=lambda entry: entry["id"]):
                item_id = row["id"]
                cur.execute("""SELECT s.*, q.symbol AS quantity_unit, w.symbol AS weight_unit
                               FROM stock_items s LEFT JOIN units q ON q.id=s.quantity_unit_id
                               LEFT JOIN units w ON w.id=s.weight_unit_id
                               WHERE s.id=? AND s.status_id <> 4""" + lock, (item_id,))
                item = cur.fetchone()
                if not item:
                    raise StockEditConflict(f"Inventory item {item_id} is unavailable. Refresh the table.")
                changes = {}
                for key, value in row["after"].items():
                    if key not in editable:
                        raise ValueError("Unsupported inventory column.")
                    current = item[key]
                    unit = {"current_quantity": "quantity_unit", "measured_weight": "weight_unit"}.get(key)
                    if unit and current is not None:
                        current = Decimal(str(current))
                    if key == "expiry_date" and current:
                        current = date.fromisoformat(str(current))
                    if current != row["before"][key] or (unit and item[unit] != row.get(unit)):
                        raise StockEditConflict(f"Item {item_id}: {key} changed. Refresh before editing again.")
                    if value != current:
                        changes[key] = value
                if "stock_location_id" in changes:
                    target = changes.pop("stock_location_id")
                    if not self._get_location(cur, target, lock):
                        raise ValueError("Stock location was not found.")
                    self._move_item(cur, item_id, item, target)
                if not changes:
                    continue
                if "expiry_date" in changes:
                    changes["expiry_estimated"] = False
                if "current_quantity" in changes:
                    changes["current_quantity"] = float(changes["current_quantity"])
                    self._insert_quantity_log(cur, item_id, changes["current_quantity"], item["quantity_unit_id"],
                                              "measurement", None, source="portal")
                if "measured_weight" in changes:
                    require_weight_tracking(cur, item["product_id"])
                    if not item["weight_unit_id"]:
                        raise ValueError("Set the weight unit in the inventory item first.")
                    changes["measured_weight"] = float(changes["measured_weight"])
                    self._insert_weight_log(cur, item_id, changes["measured_weight"], item["weight_unit_id"],
                                            None, source="portal")
                assignments = ", ".join(f"{key}=?" for key in changes)
                values = [v.isoformat() if isinstance(v, date) else v for v in changes.values()]
                cur.execute(f"UPDATE stock_items SET {assignments}, updated_at=CURRENT_TIMESTAMP WHERE id=?",
                            (*values, item_id))

    def list_items(self) -> list[dict]:
        settings = get_settings()
        query = """
            SELECT
                si.id,
                si.status_id, si.class_prefix, si.category_id, cat.name AS category,
                si.product_id, si.batch_number, si.serial_number, si.manufactured_at, si.purchased_at, si.packaged_at, si.expiry_type,
                p.name AS product_name, p.weight_tracking,
                b.name AS manufacturer,
                si.stock_location_id,
                sl.name AS stock_location,
                si.current_quantity,
                qu.symbol AS quantity_unit,
                si.measured_weight,
                u.symbol AS weight_unit,
                latest.measured_weight AS last_weighed_value,
                latest_unit.symbol AS last_weighed_unit,
                si.expiry_date, si.expiry_estimated,
                si.condition_name,
                si.info, si.extra_data, p.made_in AS catalog_country, p.extra_data AS catalog_extra,
                si.note
            FROM stock_items si
            LEFT JOIN categories cat ON cat.id = si.category_id
            JOIN products p ON p.id = si.product_id
            LEFT JOIN brands b ON b.id = si.manufacturer_brand_id
            LEFT JOIN stock_locations sl ON sl.id = si.stock_location_id
            LEFT JOIN units qu ON qu.id = si.quantity_unit_id
            LEFT JOIN units u ON u.id = si.weight_unit_id
            LEFT JOIN stock_weight_log latest ON latest.id = (
                SELECT log.id FROM stock_weight_log log
                WHERE log.stock_item_id = si.id AND log.status_id != 4
                ORDER BY log.measured_at DESC, log.id DESC LIMIT 1
            )
            LEFT JOIN units latest_unit ON latest_unit.id = latest.weight_unit_id
            WHERE si.status_id != 4
            ORDER BY si.id DESC
        """
        try:
            with db_cursor(settings.db_products) as cur:
                cur.execute(query)
                items = cur.fetchall()
                resolve_weight_tracking(cur, items, "product_id", "catalog_extra")
                for item in items:
                    origins = _decode_extra_data(item.pop("extra_data")) or {}
                    catalog = _decode_extra_data(item.pop("catalog_extra")) or {}
                    tare = origins.get("tare_weight")
                    item["tare_weight"] = tare
                    gross = item["measured_weight"]
                    item["contents_weight"] = round(float(gross) - float(tare), 3) if item["weight_tracking"] and gross is not None and tare is not None else None
                    item["made_in"] = origins.get("made_in", item.pop("catalog_country"))
                    item["raw_material_countries"] = origins.get("raw_material_countries", catalog.get("raw_material_countries", []))
                return items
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
        class_prefix: str | None = None,
        subcategory: str | None = None,
        expiry_date: date | None = None,
        tare_weight: float | None = None,
        inherit_tare: bool = True,
        metadata: dict | None = None,
        batch_number=None, serial_number=None, manufactured_at=None, purchased_at=None,
    ) -> dict:
        settings = get_settings()
        stock_prefix = PrefixRepository().entity_prefix("stock_item")
        product_id = parse_public_ref_id(product_ref)
        try:
            with stock_write(settings.db_products) as cur:
                product = self._get_product_defaults(cur, product_id)
                if product is None:
                    raise ValueError(f"Product was not found: {product_ref}")
                prefix = product["issued_prefix"] or PrefixRepository().product_prefix()
                parse_public_ref_id(product_ref, prefix)
                if stock_location_id is not None and self._get_location(cur, stock_location_id) is None:
                    raise StockLocationNotFound("Stock location was not found.")

                category_id = product["category_id"]
                if not class_prefix:
                    ancestor_id = category_id
                    seen = set()
                    while ancestor_id is not None and ancestor_id not in seen:
                        seen.add(ancestor_id)
                        cur.execute("SELECT public_prefix, parent_id FROM categories WHERE id = ?", (ancestor_id,))
                        ancestor = cur.fetchone()
                        if ancestor is None:
                            break
                        if ancestor["public_prefix"]:
                            class_prefix = ancestor["public_prefix"]
                            break
                        ancestor_id = ancestor["parent_id"]
                else:
                    category_id = ProductRepository.classification(cur, class_prefix, subcategory)
                days = product["default_shelf_life_days"]
                estimated = expiry_date is None and days is not None
                if estimated:
                    try:
                        expiry_date = date.today() + timedelta(days=days)
                    except OverflowError as exc:
                        raise ValueError("Shelf life exceeds the supported date range.") from exc
                stored_expiry = expiry_date.isoformat() if expiry_date else None
                selected_manufacturer_id = (
                    manufacturer_brand_id or product.get("default_manufacturer_brand_id")
                )
                metadata = metadata or {}
                status_id = metadata.get("status_id", 1)
                if "manufacturer" in metadata:
                    selected_manufacturer_id = ProductRepository()._get_or_create_brand(cur, metadata["manufacturer"])
                selected_quantity = (
                    quantity if quantity is not None else product.get("qty_value")
                )
                selected_quantity_unit_id = self._resolve_unit_id(
                    cur,
                    quantity_unit,
                    fallback_id=product.get("unit_id"),
                )
                defaults = _decode_extra_data(product["extra_data"]) or {}
                if product["weight_tracking"] == 0:
                    if measured_weight is not None or tare_weight is not None:
                        raise ValueError("Enable weight tracking in the catalog before recording weights.")
                    defaults = {k: v for k, v in defaults.items() if k not in ("gross_weight", "tare_weight")}
                default_unit = defaults.get("gross_weight_unit") or product["unit_symbol"]
                if default_unit not in GRAMS_PER_UNIT:
                    default_unit = "g"
                weight_unit = (weight_unit or default_unit).strip().lower()
                if weight_unit == "lbs":
                    weight_unit = "lb"
                if measured_weight is None and defaults.get("gross_weight") is not None:
                    measured_weight = _weight_in_unit(defaults["gross_weight"], default_unit, weight_unit)
                weight_unit_id = self._resolve_unit_id(cur, weight_unit)
                origins = {"made_in": product["made_in"], "raw_material_countries": defaults.get("raw_material_countries", [])}
                if tare_weight is None and inherit_tare and defaults.get("tare_weight") is not None:
                    tare_weight = _weight_in_unit(defaults["tare_weight"], default_unit, weight_unit)
                elif tare_weight is not None:
                    tare_weight = _weight_in_unit(tare_weight, weight_unit, weight_unit)
                for field in ("made_in", "raw_material_countries"):
                    if field in metadata:
                        origins[field] = metadata[field]
                origins["tare_weight"] = tare_weight
                cur.execute(
                    """
                    INSERT INTO stock_items (
                        category_id, class_prefix, product_id,
                        stock_location_id,
                        manufacturer_brand_id,
                        current_quantity,
                        quantity_unit_id,
                        measured_weight,
                        weight_unit_id,
                        expiry_date, expiry_estimated,
                        condition_name,
                        note, extra_data, batch_number, serial_number, manufactured_at, purchased_at,
                        packaged_at, expiry_type, info, status_id
                    )
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        category_id, class_prefix or prefix, product_id,
                        stock_location_id,
                        selected_manufacturer_id,
                        selected_quantity,
                        selected_quantity_unit_id,
                        measured_weight,
                        weight_unit_id,
                        stored_expiry, estimated,
                        condition_name,
                        note, _encode_extra_data(origins), batch_number, serial_number,
                        manufactured_at.isoformat() if manufactured_at else None,
                        purchased_at.isoformat() if purchased_at else None,
                        metadata.get("packaged_at"), metadata.get("expiry_type"), metadata.get("info"), status_id,
                    ),
                )
                stock_item_id = cur.lastrowid
                cur.execute("INSERT INTO stock_status_log (stock_item_id, status_id) VALUES (?, ?)", (stock_item_id, status_id))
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
            "ref": f"{stock_prefix}-{stock_item_id}" if stock_item_id is not None else None,
            "product_ref": f"{prefix}-{product_id}",
            "expiry_date": stored_expiry,
            "expiry_estimated": estimated,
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
        log_prefix = PrefixRepository().entity_prefix("stock_quantity_log")
        stock_prefix = PrefixRepository().entity_prefix("stock_item")
        stock_item_id = parse_public_ref_id(stock_item_ref, stock_prefix)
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
            "ref": f"{log_prefix}-{quantity_log_id}" if quantity_log_id is not None else None,
            "stock_item_ref": f"{stock_prefix}-{stock_item_id}",
            "quantity": quantity,
            "unit": unit,
            "event_type": event_type,
        }

    def quantity_history(self, stock_item_ref: str) -> list[dict]:
        settings = get_settings()
        stock_prefix = PrefixRepository().entity_prefix("stock_item")
        stock_item_id = parse_public_ref_id(stock_item_ref, stock_prefix)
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
        log_prefix = PrefixRepository().entity_prefix("stock_weight_log")
        stock_prefix = PrefixRepository().entity_prefix("stock_item")
        stock_item_id = parse_public_ref_id(stock_item_ref, stock_prefix)
        try:
            with db_cursor(settings.db_products) as cur:
                cur.execute("SELECT product_id FROM stock_items WHERE id=?", (stock_item_id,))
                stock = cur.fetchone()
                if not stock:
                    raise ValueError("Inventory item was not found.")
                require_weight_tracking(cur, stock["product_id"])
                supplied = (weight_unit or "").strip().lower()
                if supplied == "lbs":
                    supplied = "lb"
                supplied_id = self._resolve_unit_id(cur, supplied or "g")
                # The first measurement establishes the unit for older items without one.
                cur.execute("UPDATE stock_items SET weight_unit_id = COALESCE(weight_unit_id, ?) WHERE id = ?",
                            (supplied_id, stock_item_id))
                cur.execute("""SELECT si.weight_unit_id, fixed.symbol AS fixed_unit, supplied.symbol AS input_unit
                               FROM stock_items si JOIN units fixed ON fixed.id = si.weight_unit_id
                               JOIN units supplied ON supplied.id = ? WHERE si.id = ?""",
                            (supplied_id, stock_item_id))
                item = cur.fetchone()
                if item is None:
                    raise ValueError("Inventory item was not found.")
                weight_unit_id = item["weight_unit_id"]
                weight_unit = item["fixed_unit"]
                measured_weight = _weight_in_unit(measured_weight, item["input_unit"] if supplied else weight_unit, weight_unit)
                cur.execute("UPDATE stock_items SET measured_weight = ? WHERE id = ?", (measured_weight, stock_item_id))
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
            "ref": f"{log_prefix}-{weight_log_id}" if weight_log_id is not None else None,
            "stock_item_ref": f"{stock_prefix}-{stock_item_id}",
            "measured_weight": measured_weight,
            "weight_unit": weight_unit,
        }

    def weight_history(self, stock_item_ref: str) -> list[dict]:
        settings = get_settings()
        stock_prefix = PrefixRepository().entity_prefix("stock_item")
        stock_item_id = parse_public_ref_id(stock_item_ref, stock_prefix)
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
            SELECT id, category_id, issued_prefix, default_manufacturer_brand_id, default_shelf_life_days, qty_value, unit_id, made_in, extra_data, weight_tracking,
                   (SELECT symbol FROM units WHERE units.id = products.unit_id) AS unit_symbol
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
        *, source: str = "cli",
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
            (stock_item_id, quantity, unit_id, event_type, source, note),
        )
        return cur.lastrowid

    def _insert_weight_log(
        self,
        cur,
        stock_item_id: int | None,
        measured_weight: float,
        weight_unit_id: int | None,
        note: str | None,
        *, source: str = "cli",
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
            (stock_item_id, measured_weight, weight_unit_id, source, note),
        )
        return cur.lastrowid
