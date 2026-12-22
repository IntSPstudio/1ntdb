import json
import re
from datetime import datetime, timezone

from pyintdb.repositories.prefix_repository import PrefixRepository
from pyintapi.core.settings import get_settings
from pyintdb.core.system_names import compact_name_sql
from pyintdb.core.db import DatabaseUnavailable, attach_database, db_cursor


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


def _utc_timestamp(value: datetime | None = None) -> str:
    utc = value.astimezone(timezone.utc) if value is not None else datetime.now(timezone.utc)
    return utc.replace(tzinfo=None).isoformat(sep=" ", timespec="seconds")


def _timestamp_with_zone(value: str | datetime) -> str:
    return str(value).replace(" ", "T") + "Z"


LOOKUP_COLUMNS = {
    "energy-sources": ("energy_sources", ("name", "unit")),
    "types": ("vehicle_types", ("name", "code")),
    "brands": ("vehicle_brands", ("name",)),
    "models": ("vehicle_models", ("name", "brand_id")),
    "body-types": ("vehicle_body_types", ("name", "code")),
}


class FleetNameConflict(ValueError):
    pass


class FleetSelectionError(ValueError):
    pass


def _vin_key(identifier: str) -> tuple[str, str | int]:
    match = re.fullmatch(rf"{PrefixRepository().vin_prefix()}-([1-9][0-9]{{0,9}})", identifier.strip())
    if match:
        return "id", int(match[1])
    return "vin", identifier.strip().upper()


class FleetRepository:
    def list_lookups(self) -> dict:
        with db_cursor(get_settings().db_fleet) as cur:
            result = {}
            for kind, (table, columns) in LOOKUP_COLUMNS.items():
                cur.execute(f"SELECT id, {', '.join(columns)} FROM {table} ORDER BY name, id")
                result[kind] = cur.fetchall()
            return result

    def save_lookup(self, kind: str, values: dict, row_id: int | None = None) -> int:
        table, columns = LOOKUP_COLUMNS[kind]
        if any(not values.get(column) for column in columns):
            raise FleetSelectionError("Complete all fields.")
        with db_cursor(get_settings().db_fleet) as cur:
            if row_id is not None:
                cur.execute(f"SELECT id FROM {table} WHERE id=?", (row_id,))
                if not cur.fetchone():
                    raise FleetSelectionError("Record no longer exists.")
            if kind == "models":
                self._require_id(cur, "vehicle_brands", values["brand_id"])
                if row_id is not None:
                    cur.execute("SELECT brand_id FROM vehicle_models WHERE id=?", (row_id,))
                    if cur.fetchone()["brand_id"] != values["brand_id"]:
                        raise FleetSelectionError("A model's brand cannot be changed.")
            if kind in ("brands", "models"):
                expression = compact_name_sql(get_settings().db_backend)
                query = f"SELECT id, name FROM {table} WHERE system_name={expression}"
                params = [values["name"]]
                if kind == "models":
                    query += " AND brand_id=?"
                    params.append(values["brand_id"])
                cur.execute(query, params)
                existing = cur.fetchone()
                if existing and existing["id"] != row_id:
                    raise FleetNameConflict(f"A record already exists under the name {existing['name']}.")
            args = tuple(values[column] for column in columns)
            if row_id is None:
                placeholders = ", ".join("?" for _ in columns)
                cur.execute(f"INSERT INTO {table} ({', '.join(columns)}) VALUES ({placeholders})", args)
                return cur.lastrowid
            assignments = ", ".join(f"{column}=?" for column in columns)
            cur.execute(f"UPDATE {table} SET {assignments}, updated_at=CURRENT_TIMESTAMP WHERE id=?", (*args, row_id))
            return row_id

    def _require_id(self, cur, table, row_id):
        cur.execute(f"SELECT id FROM {table} WHERE id=?", (row_id,))
        if not cur.fetchone():
            raise FleetSelectionError("Choose an existing Fleet settings record.")

    def _energy_source(self, cur, data: dict) -> dict | None:
        source_id = data.get("energy_source_id")
        name = data.get("fuel_type")
        if source_id is not None:
            cur.execute("SELECT id, unit FROM energy_sources WHERE id=?", (source_id,))
        elif name:
            cur.execute("SELECT id, unit FROM energy_sources WHERE name=?", (name.strip(),))
        else:
            return None
        row = cur.fetchone()
        if not row:
            raise FleetSelectionError("Choose an existing energy source from Fleet settings.")
        return row

    def record_station_prices(self, data: dict) -> int:
        observed_at = _utc_timestamp(data["observed_at"])
        with db_cursor(get_settings().db_fleet) as cur:
            for item in data["prices"]:
                source = self._energy_source(cur, item)
                cur.execute("""INSERT INTO station_fuel_prices
                               (address_id, energy_source_id, observed_at, unit_price, unit, currency, source)
                               VALUES (?, ?, ?, ?, ?, ?, ?)""",
                            (data["address_id"], source["id"], observed_at, str(item["unit_price"]),
                             source["unit"], data["currency"], data["source"]))
        return len(data["prices"])

    def list_station_prices(self) -> list[dict]:
        with db_cursor(get_settings().db_fleet) as cur:
            cur.execute("""SELECT p.address_id, p.energy_source_id, es.name AS fuel_type, p.observed_at,
                                  p.unit_price, p.unit, p.currency, p.source
                           FROM station_fuel_prices p JOIN energy_sources es ON es.id=p.energy_source_id
                           ORDER BY p.observed_at DESC, p.id DESC""")
            rows = cur.fetchall()
        for row in rows:
            row["observed_at"] = _timestamp_with_zone(row["observed_at"])
        return rows

    def list_fuel_records(self) -> list[dict]:
        settings = get_settings()
        with db_cursor(settings.db_fleet) as cur:
            cur.execute(
                """SELECT f.id, f.vehicle_id, v.registration_number, f.fueled_at_utc,
                          f.quantity, f.unit, COALESCE(es.name, f.fuel_type) AS fuel_type, f.energy_source_id, f.total_price, f.unit_price, f.currency,
                          f.location_ref, f.note, o.odometer_value, o.unit AS odometer_unit, f.full_tank,
                          f.trip_meter_unit, f.trip_meter_value, f.reported_consumption_l_per_100km, f.reported_cost_per_km_eur
                   FROM fuel_log f
                   LEFT JOIN energy_sources es ON es.id=f.energy_source_id
                   JOIN vehicles v ON v.id = f.vehicle_id
                   LEFT JOIN odometer_log o ON o.id = f.odometer_log_id
                   WHERE f.status_id != 4 AND v.status_id != 4
                   ORDER BY f.fueled_at_utc DESC, f.id DESC"""
            )
            records = cur.fetchall()
            for record in records:
                record["fueled_at_utc"] = _timestamp_with_zone(record["fueled_at_utc"])
            return records

    def _save_reading(self, cur, vehicle_id, value, recorded_at, source, note):
        cur.execute("""SELECT COALESCE(vd.odometer_unit, 'km') AS unit FROM vehicles v
                       LEFT JOIN vin_data vd ON vd.id=v.vin_data_id WHERE v.id=?""", (vehicle_id,))
        unit = cur.fetchone()["unit"]
        cur.execute("""UPDATE vehicles SET current_odometer_value=?, current_odometer_unit=?,
                          current_odometer_at=?, updated_at=CURRENT_TIMESTAMP
                       WHERE id=? AND (current_odometer_at IS NULL OR current_odometer_at < ?)
                         AND (current_odometer_value IS NULL OR current_odometer_value * CASE WHEN current_odometer_unit='mi' THEN 1.609344 ELSE 1 END
                              <= ? * CASE WHEN ?='mi' THEN 1.609344 ELSE 1 END)""",
                    (value, unit, recorded_at, vehicle_id, recorded_at, value, unit))
        cur.execute("SELECT current_odometer_at FROM vehicles WHERE id=?", (vehicle_id,))
        latest = cur.fetchone()["current_odometer_at"]
        if latest is None or datetime.fromisoformat(str(latest)) < datetime.fromisoformat(str(recorded_at)):
            raise ValueError("Odometer value cannot be lower than the latest reading.")
        cur.execute("""INSERT INTO odometer_log
                       (vehicle_id, odometer_value, unit, source, note, recorded_at)
                       VALUES (?, ?, ?, ?, ?, ?)""",
                    (vehicle_id, value, unit, source, note, recorded_at))
        return cur.lastrowid

    def list_vehicle_services(self, vehicle_id: int) -> list[dict]:
        with db_cursor(get_settings().db_fleet) as cur:
            cur.execute("""SELECT s.service_type, s.service_status, s.planned_at, s.planned_odometer,
                                  s.completed_at, s.completed_odometer, s.info, s.note
                           FROM vehicle_services s JOIN vehicles v ON v.id = s.vehicle_id
                           WHERE s.vehicle_id = ? AND s.status_id != 4 AND v.status_id != 4
                           ORDER BY COALESCE(s.completed_at, s.planned_at, s.created_at) DESC, s.id DESC""",
                        (vehicle_id,))
            return cur.fetchall()

    def list_odometer_records(self) -> list[dict]:
        with db_cursor(get_settings().db_fleet) as cur:
            cur.execute("""SELECT o.id, o.vehicle_id, v.registration_number, o.odometer_value,
                                  o.unit, o.source, o.note, o.recorded_at
                           FROM odometer_log o JOIN vehicles v ON v.id = o.vehicle_id
                           WHERE o.status_id != 4 AND v.status_id != 4
                           ORDER BY o.recorded_at DESC, o.id DESC""")
            rows = cur.fetchall()
            for row in rows:
                row["recorded_at"] = _timestamp_with_zone(row["recorded_at"])
            return rows

    def record_odometer(self, registration_number: str, odometer_value: int, note: str | None = None,
                        recorded_at_utc: datetime | None = None) -> dict:
        settings = get_settings()
        recorded_at = _utc_timestamp(recorded_at_utc)
        with db_cursor(settings.db_fleet) as cur:
            cur.execute("SELECT id FROM vehicles WHERE upper(registration_number)=upper(?) AND status_id != 4 LIMIT 1", (registration_number,))
            vehicle = cur.fetchone()
            if vehicle is None:
                cur.execute("INSERT INTO vehicles (registration_number) VALUES (?)", (registration_number,))
                vehicle_id = cur.lastrowid
                cur.execute("UPDATE vehicles SET public_ref=? WHERE id=?", (f"{PrefixRepository().entity_prefix('vehicle')}-{vehicle_id}", vehicle_id))
            else:
                vehicle_id = vehicle["id"]
            reading_id = self._save_reading(cur, vehicle_id, odometer_value, recorded_at, "log", note)
            return {"id": reading_id, "vehicle_id": vehicle_id, "registration_number": registration_number,
                    "odometer_value": odometer_value, "recorded_at": _timestamp_with_zone(recorded_at)}

    def record_fuel(self, data: dict, review: dict | None = None) -> dict:
        settings = get_settings()
        fueled_at = _utc_timestamp(data.get("fueled_at_utc"))
        if review and settings.db_backend.lower() == "sqlite":
            # Initialize the finance schema before attaching its file.
            with db_cursor(settings.db_finance):
                pass
        with db_cursor(settings.db_fleet) as cur:
            if review:
                finance = attach_database(cur, settings.db_finance)
            cur.execute("SELECT id, current_odometer_value FROM vehicles WHERE upper(registration_number)=upper(?) AND status_id != 4 LIMIT 1", (data["registration_number"],))
            vehicle = cur.fetchone()
            if vehicle is None:
                cur.execute("INSERT INTO vehicles (registration_number, public_ref) VALUES (?, NULL)", (data["registration_number"],))
                vehicle_id = cur.lastrowid
                cur.execute("UPDATE vehicles SET public_ref=? WHERE id=?", (f"{PrefixRepository().entity_prefix('vehicle')}-{vehicle_id}", vehicle_id))
            else:
                vehicle_id = vehicle["id"]
            cur.execute("""SELECT vd.energy_source_id, vd.fuel_type, COALESCE(vd.odometer_unit, 'km') AS odometer_unit FROM vehicles v
                           LEFT JOIN vin_data vd ON vd.id=v.vin_data_id WHERE v.id=?""", (vehicle_id,))
            defaults = cur.fetchone()
            source = self._energy_source(cur, data) or self._energy_source(cur, defaults)
            source_id = source["id"] if source else None
            unit = source["unit"] if source else data.get("unit") or "l"
            odo_log_id = None
            if data.get("odometer_value") is not None:
                odo_log_id = self._save_reading(cur, vehicle_id, data["odometer_value"], fueled_at,
                                                "refueling", "Fuel record")
            cur.execute(
                """INSERT INTO fuel_log (vehicle_id, odometer_log_id, fueled_at_utc, quantity, unit,
                       energy_source_id, total_price, currency, location_ref, note, full_tank,
                       trip_meter_value, trip_meter_unit, reported_consumption_l_per_100km, reported_cost_per_km_eur)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                (vehicle_id, odo_log_id, fueled_at, data.get("quantity"), unit, source_id,
                 data.get("total_price"), data.get("currency") or "EUR", data.get("location_ref"),
                 data.get("note"), data["full_tank"], data.get("trip_meter_value"),
                 defaults["odometer_unit"] if data.get("trip_meter_value") is not None else None,
                 data.get("reported_consumption_l_per_100km"), data.get("reported_cost_per_km_eur")),
            )
            fuel_id = cur.lastrowid
            if review:
                cur.execute(f"""INSERT INTO {finance}.expenses
                            (user_id,kind,title,paid_on,paid_time,amount_minor,currency,venue,address_id)
                            VALUES (?,'vehicle',?,?,?,?,?,?,?)""",
                            (review["user_id"], data["registration_number"][:255], fueled_at[:10],
                             fueled_at[11:16], review["amount_minor"], data["currency"],
                             review["venue"], review["address_id"]))
                expense_id = cur.lastrowid
                cur.execute(f"""INSERT INTO {finance}.refueling_expenses
                            (expense_id,fuel_id,vehicle_ref,fueled_at_utc)
                            SELECT ?,?,public_ref,? FROM vehicles WHERE id=?""",
                            (expense_id, fuel_id, fueled_at, vehicle_id))
            return {"id": fuel_id}

    def list_vin_data(self) -> list[dict]:
        settings = get_settings()
        query = """SELECT vd.id, vd.vin, vd.odometer_unit, vd.model_year, vd.model_variant, vd.registered_person_count, COALESCE(es.name, vd.fuel_type) AS fuel_type, vd.energy_source_id, vd.engine_type,
                   vd.engine_kw, vd.engine_hp, vd.data_source, vb.name AS brand, vm.name AS model,
                   vbt.name AS body_type
                   FROM vin_data vd LEFT JOIN energy_sources es ON es.id=vd.energy_source_id LEFT JOIN vehicle_brands vb ON vb.id = vd.brand_id
                   LEFT JOIN vehicle_models vm ON vm.id = vd.model_id
                   LEFT JOIN vehicle_body_types vbt ON vbt.id = vd.body_type_id
                   WHERE vd.status_id != 4 ORDER BY vd.vin"""
        try:
            with db_cursor(settings.db_fleet) as cur:
                cur.execute(query)
                rows = cur.fetchall()
                prefix = PrefixRepository().vin_prefix() if rows else None
                return [dict(row, vin_ref=f"{prefix}-{row['id']}") for row in rows]
        except DatabaseUnavailable:
            return []

    def list_vehicles(self) -> list[dict]:
        settings = get_settings()
        query = """
            SELECT
                v.id,
                v.vehicle_type_id, vd.body_type_id,
                v.public_ref,
                v.registration_number,
                v.owner_name,
                v.owner_ref,
                v.vin_ref, v.vin_data_id,
                CASE WHEN v.current_odometer_unit='mi' AND COALESCE(vd.odometer_unit,'km')='km' THEN ROUND(v.current_odometer_value * 1.609344)
                     WHEN COALESCE(v.current_odometer_unit,'km')='km' AND vd.odometer_unit='mi' THEN ROUND(v.current_odometer_value / 1.609344)
                     ELSE v.current_odometer_value END AS current_odometer_value,
                COALESCE(vd.odometer_unit,'km') AS current_odometer_unit,
                CASE WHEN v.starting_odometer_unit='mi' AND COALESCE(vd.odometer_unit,'km')='km' THEN ROUND(v.starting_odometer_value * 1.609344)
                     WHEN COALESCE(v.starting_odometer_unit,'km')='km' AND vd.odometer_unit='mi' THEN ROUND(v.starting_odometer_value / 1.609344)
                     ELSE v.starting_odometer_value END AS starting_odometer_value, COALESCE(vd.odometer_unit,'km') AS starting_odometer_unit,
                v.status_id,
                v.note,
                v.extra_data,
                vd.vin,
                COALESCE(es.name, vd.fuel_type) AS fuel_type, vd.energy_source_id,
                vb.name AS brand,
                vm.name AS model
            FROM vehicles v
            LEFT JOIN vin_data vd ON vd.id = v.vin_data_id
            LEFT JOIN energy_sources es ON es.id=vd.energy_source_id
            LEFT JOIN vehicle_brands vb ON vb.id = vd.brand_id
            LEFT JOIN vehicle_models vm ON vm.id = vd.model_id
            WHERE v.status_id != 4
            ORDER BY v.registration_number, v.id
        """
        try:
            with db_cursor(settings.db_fleet) as cur:
                cur.execute(query)
                rows = cur.fetchall()
                for row in rows:
                    row["extra_data"] = _decode_extra_data(row.get("extra_data"))
                return rows
        except DatabaseUnavailable:
            return []

    def get_vehicle(self, vehicle_id: int) -> dict | None:
        settings = get_settings()
        query = """
            SELECT
                v.id,
                v.vehicle_type_id, vd.body_type_id,
                v.public_ref,
                v.registration_number,
                v.owner_name,
                v.owner_ref,
                v.vin_ref, v.vin_data_id,
                CASE WHEN v.current_odometer_unit='mi' AND COALESCE(vd.odometer_unit,'km')='km' THEN ROUND(v.current_odometer_value * 1.609344)
                     WHEN COALESCE(v.current_odometer_unit,'km')='km' AND vd.odometer_unit='mi' THEN ROUND(v.current_odometer_value / 1.609344)
                     ELSE v.current_odometer_value END AS current_odometer_value,
                COALESCE(vd.odometer_unit,'km') AS current_odometer_unit,
                CASE WHEN v.starting_odometer_unit='mi' AND COALESCE(vd.odometer_unit,'km')='km' THEN ROUND(v.starting_odometer_value * 1.609344)
                     WHEN COALESCE(v.starting_odometer_unit,'km')='km' AND vd.odometer_unit='mi' THEN ROUND(v.starting_odometer_value / 1.609344)
                     ELSE v.starting_odometer_value END AS starting_odometer_value, COALESCE(vd.odometer_unit,'km') AS starting_odometer_unit,
                v.status_id,
                v.note,
                v.extra_data,
                vd.vin,
                COALESCE(es.name, vd.fuel_type) AS fuel_type, vd.energy_source_id,
                vb.name AS brand,
                vm.name AS model
            FROM vehicles v
            LEFT JOIN vin_data vd ON vd.id = v.vin_data_id
            LEFT JOIN energy_sources es ON es.id=vd.energy_source_id
            LEFT JOIN vehicle_brands vb ON vb.id = vd.brand_id
            LEFT JOIN vehicle_models vm ON vm.id = vd.model_id
            WHERE v.id = ?
              AND v.status_id != 4
            LIMIT 1
        """
        with db_cursor(settings.db_fleet) as cur:
            cur.execute(query, (vehicle_id,))
            row = cur.fetchone()
            if row is not None:
                row["extra_data"] = _decode_extra_data(row.get("extra_data"))
            return row

    def get_vin(self, vin: str) -> dict | None:
        settings = get_settings()
        column, key = _vin_key(vin)
        query = f"""
            SELECT
                vd.*,
                vd.data_source,
                vbt.name AS body_type,
                vb.name AS brand,
                vm.name AS model,
                v.public_ref AS vehicle_public_ref,
                v.registration_number
            FROM vin_data vd
            LEFT JOIN vehicle_brands vb ON vb.id = vd.brand_id
            LEFT JOIN vehicle_models vm ON vm.id = vd.model_id
            LEFT JOIN vehicle_body_types vbt ON vbt.id = vd.body_type_id
            LEFT JOIN vehicles v ON v.vin_data_id = vd.id AND v.status_id != 4
            WHERE vd.{column} = ?
              AND vd.status_id != 4
            LIMIT 1
        """
        try:
            with db_cursor(settings.db_fleet) as cur:
                cur.execute(query, (key,))
                row = cur.fetchone()
                if row and row["energy_source_id"]:
                    cur.execute("SELECT name FROM energy_sources WHERE id=?", (row["energy_source_id"],))
                    row["fuel_type"] = cur.fetchone()["name"]
                return dict(row, vin_ref=f"{PrefixRepository().vin_prefix()}-{row['id']}") if row else None
        except DatabaseUnavailable:
            return None

    def save_vin_data(self, data: dict, identifier: str | None = None) -> dict:
        vin_prefix = PrefixRepository().vin_prefix()
        settings = get_settings()
        vin = (data.get("vin") or "").strip().upper() or None
        if not vin or _vin_key(vin)[0] == "id":
            raise FleetSelectionError("Enter a VIN or generate a temporary identifier.")
        if vin.startswith("TEMP-") and not re.fullmatch(r"TEMP-[0-9]{10}", vin):
            raise FleetSelectionError("A temporary identifier requires TEMP- and ten digits.")
        with db_cursor(settings.db_fleet) as cur:
            brand_id = self._lookup_brand(cur, data.get("brand"))
            model_id = self._lookup_model(cur, brand_id, data.get("model"))
            body_type_id = data.get("body_type_id")
            if body_type_id is not None:
                self._require_id(cur, "vehicle_body_types", body_type_id)
            else:
                body_type_id = self._lookup_body_type(cur, data.get("body_type"))
            column, key = _vin_key(identifier or vin or "")
            cur.execute(f"SELECT id, vin FROM vin_data WHERE {column}=? AND status_id != 4", (key,))
            existing = cur.fetchone()
            if identifier and not existing:
                raise FleetSelectionError("VIN record was not found.")
            if existing and not identifier:
                raise FleetSelectionError("This identifier already exists. Open its VIN record or generate a new identifier.")
            if existing and existing["vin"] != vin:
                previous = existing["vin"]
                if previous and not re.fullmatch(r"TEMP-[0-9]{10}", previous):
                    raise FleetSelectionError("An assigned VIN cannot be changed.")
                cur.execute("SELECT id FROM vin_data WHERE vin=?", (vin,))
                if cur.fetchone():
                    raise FleetSelectionError("This VIN already belongs to another record.")
                cur.execute(
                    "UPDATE vin_data SET vin=? WHERE id=? AND (vin=? OR vin IS NULL)",
                    (vin, existing["id"], previous),
                )
                if cur.rowcount != 1:
                    raise FleetSelectionError("VIN record changed. Reopen the record.")
            if existing:
                cur.execute(
                    """UPDATE vin_data SET brand_id=?, model_id=?, model_year=?, fuel_type=?,
                       body_type_id=?, engine_type=?, engine_kw=?, engine_hp=?, torque=?, engine_induction=?,
                       engine_displacement=?, engine_code=?, engine_cylinders=?, engine_info=?,
                       transmission_gears=?, transmission_type=?, transmission_info=?, range_value=?,
                       exterior_color=?, interior_color=?, length_value=?, battery_capacity=?,
                       battery_type=?, charging_ac=?, charging_dc=?, motor_count=?,
                       motor_combined_power=?, wheel_size=?, tire_size=?, equipment=?, features=?,
                       info=?, model_info=?, data_source=?, note=?, updated_at=CURRENT_TIMESTAMP WHERE id=?""",
                    (brand_id, model_id, data.get("model_year"), data.get("fuel_type"),
                     body_type_id,
                     data.get("engine_type"), data.get("engine_kw"), data.get("engine_hp"),
                     data.get("torque"), data.get("engine_induction"), data.get("engine_displacement"),
                     data.get("engine_code"), data.get("engine_cylinders"), data.get("engine_info"),
                     data.get("transmission_gears"), data.get("transmission_type"), data.get("transmission_info"),
                     data.get("range_value"), data.get("exterior_color"), data.get("interior_color"),
                     data.get("length_value"), data.get("battery_capacity"), data.get("battery_type"),
                     data.get("charging_ac"), data.get("charging_dc"), data.get("motor_count"),
                     data.get("motor_combined_power"), data.get("wheel_size"), data.get("tire_size"),
                     data.get("equipment"), data.get("features"), data.get("info"), data.get("model_info"),
                     data.get("data_source") or "manual", data.get("note"), existing["id"]),
                )
            else:
                cur.execute(
                    """INSERT INTO vin_data
                       (vin, brand_id, model_id, model_year, fuel_type, engine_type,
                        engine_kw, engine_hp, body_type_id, torque, engine_induction, engine_displacement,
                        engine_code, engine_cylinders, engine_info, transmission_gears,
                        transmission_type, transmission_info, range_value, exterior_color,
                        interior_color, length_value, battery_capacity, battery_type, charging_ac,
                        charging_dc, motor_count, motor_combined_power, wheel_size, tire_size,
                        equipment, features, info, model_info, data_source, note)
                       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                    (vin, brand_id, model_id, data.get("model_year"), data.get("fuel_type"),
                     data.get("engine_type"), data.get("engine_kw"), data.get("engine_hp"), body_type_id,
                     data.get("torque"), data.get("engine_induction"), data.get("engine_displacement"),
                     data.get("engine_code"), data.get("engine_cylinders"), data.get("engine_info"),
                     data.get("transmission_gears"), data.get("transmission_type"), data.get("transmission_info"),
                     data.get("range_value"), data.get("exterior_color"), data.get("interior_color"),
                     data.get("length_value"), data.get("battery_capacity"), data.get("battery_type"),
                     data.get("charging_ac"), data.get("charging_dc"), data.get("motor_count"),
                     data.get("motor_combined_power"), data.get("wheel_size"), data.get("tire_size"),
                     data.get("equipment"), data.get("features"), data.get("info"), data.get("model_info"),
                     data.get("data_source") or "manual", data.get("note")),
                )
            record_id = existing["id"] if existing else cur.lastrowid
            source = self._energy_source(cur, data)
            source_id = source["id"] if source else None
            if "odometer_unit" in data:
                cur.execute("UPDATE vin_data SET odometer_unit=? WHERE id=?", (data["odometer_unit"], record_id))
            if "model_variant" in data:
                cur.execute("UPDATE vin_data SET model_variant=? WHERE id=?", (data["model_variant"], record_id))
            if "registered_person_count" in data:
                cur.execute("UPDATE vin_data SET energy_source_id=?, registered_person_count=? WHERE id=?",
                            (source_id, data["registered_person_count"], record_id))
            else:
                cur.execute("UPDATE vin_data SET energy_source_id=? WHERE id=?", (source_id, record_id))
        return self.get_vin(f"{vin_prefix}-{record_id}")

    def create_vehicle(self, data: dict) -> dict:
        settings = get_settings()
        with db_cursor(settings.db_fleet) as cur:
            vin_data_id = self._vehicle_vin_link(cur, data)
            cur.execute("SELECT odometer_unit FROM vin_data WHERE id=?", (vin_data_id,))
            meter_unit = cur.fetchone()["odometer_unit"]
            cur.execute(
                """
                INSERT INTO vehicles (
                    vehicle_type_id, public_ref, registration_number, owner_name, owner_ref, vin_data_id,
                    vin_ref, current_odometer_value, current_odometer_unit, starting_odometer_value, starting_odometer_unit,
                    note, extra_data
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    data.get("vehicle_type_id"),
                    data.get("public_ref"),
                    data.get("registration_number"),
                    data.get("owner_name"),
                    data.get("owner_ref"),
                    vin_data_id,
                    f"{PrefixRepository().vin_prefix()}-{vin_data_id}",
                    data.get("current_odometer_value"),
                    meter_unit,
                    data.get("starting_odometer_value"),
                    meter_unit,
                    data.get("note"),
                    _encode_extra_data(data.get("extra_data")),
                ),
            )
            vehicle_id = cur.lastrowid
            if not data.get("public_ref"):
                cur.execute(
                    "UPDATE vehicles SET public_ref = ? WHERE id = ?",
                    (f"{PrefixRepository().entity_prefix('vehicle')}-{vehicle_id}", vehicle_id),
                )
        return self.get_vehicle(vehicle_id)

    def update_vehicle(self, vehicle_id: int, data: dict) -> dict | None:
        settings = get_settings()
        with db_cursor(settings.db_fleet) as cur:
            cur.execute("SELECT vin_data_id, current_odometer_unit FROM vehicles WHERE id=? AND status_id != 4", (vehicle_id,))
            current = cur.fetchone()
            if not current:
                return None
            vin_data_id = self._vehicle_vin_link(cur, data, current["vin_data_id"])
            cur.execute("SELECT odometer_unit FROM vin_data WHERE id=?", (vin_data_id,))
            meter_unit = cur.fetchone()["odometer_unit"]
            cur.execute(
                """
                UPDATE vehicles
                SET vehicle_type_id = CASE WHEN ? THEN ? ELSE vehicle_type_id END,
                    public_ref = COALESCE(?, public_ref),
                    registration_number = ?,
                    owner_name = ?,
                    owner_ref = CASE WHEN ? THEN ? ELSE owner_ref END,
                    vin_data_id = ?,
                    vin_ref = ?,
                    current_odometer_value = CASE WHEN ? THEN ? ELSE current_odometer_value END,
                    current_odometer_unit = CASE WHEN ? THEN ? ELSE current_odometer_unit END,
                    starting_odometer_unit = CASE WHEN ? THEN ? ELSE starting_odometer_unit END,
                    starting_odometer_value = CASE WHEN ? THEN ? ELSE starting_odometer_value END,
                    note = ?,
                    extra_data = ?,
                    updated_at = CURRENT_TIMESTAMP
                WHERE id = ?
                  AND status_id != 4
                """,
                (
                    "vehicle_type_id" in data, data.get("vehicle_type_id"),
                    data.get("public_ref"),
                    data.get("registration_number"),
                    data.get("owner_name"),
                    "owner_ref" in data,
                    data.get("owner_ref"),
                    vin_data_id,
                    f"{PrefixRepository().vin_prefix()}-{vin_data_id}",
                    "current_odometer_value" in data, data.get("current_odometer_value"),
                    "current_odometer_value" in data, meter_unit,
                    "starting_odometer_value" in data, meter_unit,
                    "starting_odometer_value" in data,
                    data.get("starting_odometer_value"),
                    data.get("note"),
                    _encode_extra_data(data.get("extra_data")),
                    vehicle_id,
                ),
            )
        return self.get_vehicle(vehicle_id)

    def delete_vehicle(self, vehicle_id: int) -> bool:
        settings = get_settings()
        with db_cursor(settings.db_fleet) as cur:
            cur.execute(
                "UPDATE vehicles SET status_id = 4, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND status_id != 4",
                (vehicle_id,),
            )
            return cur.rowcount > 0

    def _vehicle_vin_link(self, cur, data: dict, current_id: int | None = None) -> int:
        if data.get("vehicle_type_id"):
            self._require_id(cur, "vehicle_types", data["vehicle_type_id"])
        if any(data.get(key) is not None for key in ("brand", "model", "body_type_id")):
            raise FleetSelectionError("Set vehicle specifications in the VIN database.")
        linked_id = current_id
        for identifier in (data.get("vin"), data.get("vin_ref")):
            if not identifier:
                continue
            column, key = _vin_key(identifier)
            cur.execute(f"SELECT id, vin FROM vin_data WHERE {column}=? AND status_id != 4", (key,))
            row = cur.fetchone()
            if not row:
                raise FleetSelectionError("VIN record was not found. Create it in the VIN database first.")
            if linked_id is None and not row["vin"]:
                raise FleetSelectionError("Assign a VIN or TEMP identifier in the VIN database first.")
            if linked_id is not None and linked_id != row["id"]:
                raise FleetSelectionError("This vehicle is already linked to another VIN record.")
            linked_id = row["id"]
        if linked_id is None:
            raise FleetSelectionError("Select an existing VIN or TEMP identifier from the VIN database.")
        return linked_id

    def _lookup_body_type(self, cur, name: str | None) -> int | None:
        if not name or not name.strip():
            return None
        clean = name.strip()
        code = "".join(char if char.isalnum() else "_" for char in clean.upper()).strip("_")[:50]
        cur.execute("SELECT id FROM vehicle_body_types WHERE code=? OR lower(name)=lower(?) LIMIT 1", (code, clean))
        row = cur.fetchone()
        if row:
            return row["id"]
        raise FleetSelectionError("Choose a body type from Fleet settings.")

    def _lookup_brand(self, cur, name: str | None) -> int | None:
        if not name:
            return None
        expression = compact_name_sql(get_settings().db_backend)
        cur.execute(f"SELECT id FROM vehicle_brands WHERE system_name = {expression} LIMIT 1", (name,))
        row = cur.fetchone()
        if row:
            return row["id"]
        raise FleetSelectionError("Choose a brand from Fleet settings.")

    def _lookup_model(self, cur, brand_id: int | None, name: str | None) -> int | None:
        if not name:
            return None
        cur.execute(
            f"SELECT id FROM vehicle_models WHERE brand_id = ? AND system_name = {compact_name_sql(get_settings().db_backend)} LIMIT 1",
            (brand_id, name),
        )
        row = cur.fetchone()
        if row:
            return row["id"]
        raise FleetSelectionError("Choose a model belonging to the selected brand.")

