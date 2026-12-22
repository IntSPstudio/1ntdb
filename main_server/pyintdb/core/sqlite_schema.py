from __future__ import annotations

import sqlite3
from contextlib import closing
from pathlib import Path

from pyintdb.core.prefix_presets import initialize_prefixes

from pyintdb.core.system_names import compact_system_name


SEARCH_VISIBILITY = ("show_in_search", "INTEGER NOT NULL DEFAULT 1 CHECK (show_in_search IN (0, 1))")

COMPATIBLE_COLUMNS = {
    "osp": {"version_history": (("event_at", "TEXT"),)},
    "products": {
        "product_identifiers": (("sort_order", "INTEGER NOT NULL DEFAULT 999999"),),
        "categories": (("public_prefix", "CHAR(4)"), ("system_name", "VARCHAR(80)")),
        "stock_items": (("batch_number", "VARCHAR(120)"), ("serial_number", "VARCHAR(120)"),
                        ("manufactured_at", "DATE"), ("purchased_at", "DATE"), ("packaged_at", "DATE"), ("expiry_type", "VARCHAR(20)"), ("expiry_date", "DATE"), ("expiry_estimated", "BOOLEAN NOT NULL DEFAULT FALSE"), ("category_id", "INTEGER REFERENCES categories(id)"), ("class_prefix", "CHAR(4)")),
        "products": (("issued_prefix", "CHAR(4)"), ("weight_tracking", "BOOLEAN DEFAULT NULL"), ("default_shelf_life_days", "INTEGER CHECK (default_shelf_life_days >= 0)"),),
    },
    "work": {
        "journal_entries": (("user_id", "INTEGER"), ("context_ref", "TEXT"), ("detail_ref", "TEXT")),
        "note_books": (SEARCH_VISIBILITY,),
        "projects": (
            ("start_time", "TIME"),
            ("completed_time", "TIME"),
            ("expected_completion_time", "TIME"),
            ("closes_time", "TIME"),
        ),
        "project_groups": (
            ("status_id", "INT NOT NULL DEFAULT 1"),
            ("description", "VARCHAR(500)"),
            ("sort_order", "INT NOT NULL DEFAULT 0"),
        ),
        "project_classes": (
            ("status_id", "INT NOT NULL DEFAULT 1"),
            ("description", "VARCHAR(500)"),
            ("sort_order", "INT NOT NULL DEFAULT 0"),
        ),
    },
    "finance": {
        "receipts": (
            ("issued_time", "TIME"),
        ),
        "recurring_payments": (
            ("next_due_time", "TIME"),
        ),
        "budgets": (
            ("starts_time", "TIME"),
            ("ends_time", "TIME"),
        ),
        "orders": (
            ("store_name", "VARCHAR(255)"),
            ("store_address_id", "INTEGER"),
            ("party_contact_id", "INTEGER"),
            ("payment_review", "VARCHAR(16)"),
            ("revision", "INTEGER NOT NULL DEFAULT 1"),
            ("planned_time", "TIME"),
            ("ordered_time", "TIME"),
            ("handling_time", "TIME"),
            ("completed_time", "TIME"),
            ("arrived_time", "TIME"),
            ("expected_time", "TIME"),
            ("order_type", "VARCHAR(32) CHECK (order_type IN ('online_purchase', 'pickup_delivery', 'shipped_sale'))"),
            ("planned_on", "DATE"),
            ("ordered_on", "DATE"),
            ("handling_on", "DATE"),
            ("completed_on", "DATE"),
            ("arrived_on", "DATE"),
        ),
        "transaction_classes": (("class_code", "INTEGER"), ("group_name", "VARCHAR(80)"), ("info", "TEXT")),
        "accounts": (("user_id", "INTEGER"),),
        "expenses": (("card_id", "INTEGER REFERENCES payment_cards(id)"),),
        "flow": (
            ("planned_time", "TIME"),
            ("paid_time", "TIME"),
            ("due_time", "TIME"),
            ("sort_time", "TIME"),
            ("user_id", "INTEGER"),
            ("event_type", "VARCHAR(32)"),
            ("amount_minor", "BIGINT"),
            ("destination_account_id", "INTEGER REFERENCES accounts(id)"),
            ("target_contact_id", "INTEGER"),
            ("target_ref", "VARCHAR(30)"),
            ("target_name", "VARCHAR(255)"),
            ("source_name", "VARCHAR(255)"),
            ("destination_name", "VARCHAR(255)"),
            ("related_ref", "VARCHAR(30)"),
            ("group_ref", "VARCHAR(30)"),
            ("class_id", "INTEGER REFERENCES transaction_classes(id)"),
            ("budget_id", "INTEGER REFERENCES budgets(id)"),
            ("recurring_payment_id", "INTEGER REFERENCES recurring_payments(id)"),
            ("order_id", "INTEGER REFERENCES orders(id)"),
            ("receipt_id", "INTEGER REFERENCES receipts(id)"),
            ("planned_on", "DATE"),
            ("paid_on", "DATE"),
            ("due_on", "DATE"),
            ("sort_on", "DATE"),
        ),
    },
    "main": {
        "locations": (SEARCH_VISIBILITY,),
        "contacts": (SEARCH_VISIBILITY, ("kind", "TEXT CHECK (kind IN ('person','organization'))"), ("type_id", "INTEGER REFERENCES location_types(id)"),),
        "location_groups": (("display_name", "TEXT"), ("builtin_key", "TEXT")),
        "location_types": (("display_name", "TEXT"), ("builtin_key", "TEXT"), ("status_id", "INTEGER NOT NULL DEFAULT 1")),
    },
    "fleet": {
        "vin_data": (
            ("energy_source_id", "INTEGER REFERENCES energy_sources(id)"),
            ("model_variant", "TEXT"),
            ("registered_person_count", "INTEGER CHECK (registered_person_count > 0)"),
        ),
        "fuel_log": (
            ("energy_source_id", "INTEGER REFERENCES energy_sources(id)"),
            ("fuel_type", "TEXT"),
            ("full_tank", "INTEGER NOT NULL DEFAULT 0"),
            ("unit_price", "REAL"),
            ("trip_meter_value", "REAL"),
            ("trip_meter_unit", "TEXT"),
            ("reported_consumption_l_per_100km", "REAL"),
            ("reported_cost_per_km_eur", "NUMERIC CHECK (reported_cost_per_km_eur >= 0)"),
        ),
        "vehicles": (
            ("cost_per_km_eur", "NUMERIC CHECK (cost_per_km_eur >= 0)"),
            ("starting_odometer_unit", "TEXT"),
            ("starting_odometer_value", "INTEGER CHECK (starting_odometer_value >= 0)"),
        ),
        "odometer_log": (("source", "TEXT"),),
    },
    "system": {
        "portal_map_settings": (("geocoding_enabled", "BOOLEAN NOT NULL DEFAULT FALSE"),),
        "user_profiles": (("contact_id", "INTEGER"),),
        "user_preferences": (
            ("ui_scale", "INTEGER NOT NULL DEFAULT 100"),
            ("date_format", "TEXT NOT NULL DEFAULT 'dmy_dot'"),
            ("time_format", "TEXT NOT NULL DEFAULT '24h'"),
            ("time_zone", "TEXT NOT NULL DEFAULT 'UTC'"),
            ("fleet_consumption_unit", "TEXT NOT NULL DEFAULT 'l_per_100km'"),
            ("default_currency", "TEXT NOT NULL DEFAULT 'EUR'"),
            ("fleet_cost_unit", "TEXT NOT NULL DEFAULT 'cent_per_km'"),
        ),
    },
}


def _initialize_location_types(conn: sqlite3.Connection) -> None:
    conn.execute("CREATE UNIQUE INDEX IF NOT EXISTS uq_location_types_builtin_key ON location_types(builtin_key)")
    conn.execute("""
        UPDATE location_types SET builtin_key = name
        WHERE builtin_key IS NULL AND name IN ('private', 'company', 'cov', 'attractions', 'gps_points', 'internal')
          AND NOT EXISTS (SELECT 1 FROM location_types AS seeded WHERE seeded.builtin_key = location_types.name)
    """)
    conn.execute("""
        WITH defaults(name, display_name) AS (
            VALUES ('private', 'Private'), ('company', 'Company'), ('cov', 'Cov'),
                   ('attractions', 'Attractions'), ('gps_points', 'GPS Points'), ('internal', 'Internal')
        )
        INSERT INTO location_types (name, display_name, builtin_key)
        SELECT name, display_name, name FROM defaults
        WHERE NOT EXISTS (SELECT 1 FROM location_types WHERE builtin_key = defaults.name OR name = defaults.name)
    """)
    conn.execute("""
        UPDATE location_types
        SET display_name = CASE name WHEN 'gps_points' THEN 'GPS Points' ELSE upper(substr(name, 1, 1)) || substr(name, 2) END
        WHERE builtin_key = name AND (display_name IS NULL OR display_name = name)
    """)
    conn.execute("UPDATE location_types SET display_name = name WHERE display_name IS NULL")


def _initialize_location_groups(conn: sqlite3.Connection) -> None:
    defaults = (
        ('family', 'Family'),
        ('friends', 'Friends'),
        ('restaurants', 'Restaurants'),
        ('fuel_stations', 'Fuel stations'),
        ('shops', 'Shops'),
        ('lidl-group', 'Lidl Group'),
        ('k-group', 'K-Group'),
        ('s-group', 'S-Group'),
        ('main', 'Main'),
        ('other', 'Other'),
    )
    conn.execute("CREATE UNIQUE INDEX IF NOT EXISTS uq_location_groups_builtin_key ON location_groups(builtin_key)")
    for key, label in defaults:
        conn.execute("""
            UPDATE location_groups SET builtin_key = ?, display_name = COALESCE(display_name, ?)
            WHERE name = ? AND builtin_key IS NULL
              AND NOT EXISTS (SELECT 1 FROM location_groups WHERE builtin_key = ?)
        """, (key, label, key, key))
        conn.execute("""
            INSERT OR IGNORE INTO location_groups (name, display_name, builtin_key)
            SELECT ?, ?, ? WHERE NOT EXISTS (SELECT 1 FROM location_groups WHERE builtin_key = ? OR name = ?)
        """, (key, label, key, key, key))
    conn.execute("UPDATE location_groups SET display_name = name WHERE display_name IS NULL")


def initialize_sqlite_database(conn: sqlite3.Connection, database: str) -> None:
    conn.create_function("compact_system_name", 1, compact_system_name, deterministic=True)
    if database == "finance":
        timeline = conn.execute(
            "SELECT sql FROM sqlite_master WHERE type = 'view' AND name = 'order_timeline'"
        ).fetchone()
        if timeline and "pv1_time" not in timeline[0]:
            if not conn.in_transaction:
                conn.execute("BEGIN")
            conn.execute("DROP VIEW order_timeline")
    prior_system = database == "system" and conn.execute(
        "SELECT 1 FROM sqlite_master WHERE name = 'entity_prefixes'").fetchone() is not None
    schema_dir = Path(__file__).with_name("schemas")
    schemas = {path.stem: path for path in schema_dir.glob("*.sql")}
    if database in schemas:
        statement = ""
        for line in schemas[database].read_text(encoding="utf-8").splitlines(keepends=True):
            statement += line
            if sqlite3.complete_statement(statement):
                conn.execute(statement)
                statement = ""
        if statement.strip():
            raise ValueError(f"Incomplete SQLite statement in {database} schema")
    if database == "fleet":
        columns = {row[1] for row in conn.execute("PRAGMA table_info(vehicles)")}
        vin_columns = {row[1] for row in conn.execute("PRAGMA table_info(vin_data)")}
        if "odometer_unit" not in vin_columns:
            conn.execute("ALTER TABLE vin_data ADD COLUMN odometer_unit TEXT NOT NULL DEFAULT 'km' CHECK (odometer_unit IN ('km','mi'))")
            conn.execute("""UPDATE vin_data SET odometer_unit='mi' WHERE id IN
                            (SELECT vin_data_id FROM vehicles WHERE current_odometer_unit='mi')""")
        if any(row[1] == "trip_meter_km" for row in conn.execute("PRAGMA table_info(fuel_log)")):
            conn.execute("ALTER TABLE fuel_log RENAME COLUMN trip_meter_km TO trip_meter_value")
            conn.execute("ALTER TABLE fuel_log ADD COLUMN trip_meter_unit TEXT")
            conn.execute("UPDATE fuel_log SET trip_meter_unit='km' WHERE trip_meter_value IS NOT NULL")
        if "starting_odometer_km" in columns:
            conn.execute("ALTER TABLE vehicles RENAME COLUMN starting_odometer_km TO starting_odometer_value")
            conn.execute("ALTER TABLE vehicles ADD COLUMN starting_odometer_unit TEXT")
            conn.execute("UPDATE vehicles SET starting_odometer_unit='km' WHERE starting_odometer_value IS NOT NULL")
    for table, definitions in COMPATIBLE_COLUMNS.get(database, {}).items():
        columns = {row[1] for row in conn.execute(f"PRAGMA table_info({table})")}
        for name, sql_type in definitions:
            if name not in columns:
                try:
                    conn.execute(f"ALTER TABLE {table} ADD COLUMN {name} {sql_type}")
                    if database == "fleet" and table == "fuel_log" and name == "unit_price":
                        conn.execute("UPDATE fuel_log SET unit_price=ROUND(total_price / quantity, 4) WHERE quantity > 0")
                    if database == "fleet" and table == "vin_data" and name == "energy_source_id":
                        conn.execute("""INSERT OR IGNORE INTO energy_sources (name)
                                        SELECT DISTINCT trim(fuel_type) FROM vin_data WHERE trim(fuel_type) <> ''""")
                        conn.execute("""UPDATE vin_data SET energy_source_id=(
                                        SELECT id FROM energy_sources WHERE name=trim(vin_data.fuel_type))
                                        WHERE fuel_type IS NOT NULL""")
                except sqlite3.OperationalError as error:
                    if f"duplicate column name: {name}" != str(error):
                        raise
    if database == "finance":
        conn.execute("CREATE UNIQUE INDEX IF NOT EXISTS uq_transaction_classes_user_code ON transaction_classes (user_id, class_code);")
    if database == "products":
        conn.execute("CREATE UNIQUE INDEX IF NOT EXISTS uq_stock_product_serial ON stock_items(product_id, serial_number)")
        conn.execute("UPDATE categories SET system_name = 'category_' || id WHERE system_name IS NULL")
        conn.execute("CREATE UNIQUE INDEX IF NOT EXISTS uq_category_system_name ON categories(system_name)")
        conn.execute("CREATE UNIQUE INDEX IF NOT EXISTS uq_categories_public_prefix ON categories(public_prefix)")
    tables = {"products": ("brands",), "fleet": ("vehicle_brands", "vehicle_models")}
    for table in tables.get(database, ()):
        columns = {row[1] for row in conn.execute(f"PRAGMA table_xinfo({table})")}
        if "system_name" not in columns:
            conn.execute(f"ALTER TABLE {table} ADD COLUMN system_name TEXT "
                         "GENERATED ALWAYS AS (compact_system_name(name)) VIRTUAL")
        key = "brand_id, system_name" if table == "vehicle_models" else "system_name"
        try:
            conn.execute(f"CREATE UNIQUE INDEX IF NOT EXISTS uq_{table}_system_name ON {table} ({key})")
        except sqlite3.IntegrityError as exc:
            raise sqlite3.IntegrityError(
                f"Existing names in {table} share a system name. Review the conflicting records before continuing."
            ) from exc
    if database == "fleet":
        columns = {row[1] for row in conn.execute("PRAGMA table_info(fuel_log)")}
        if "fueled_at" in columns:
            marked = "fueled_at_is_utc" in columns
            condition = "WHERE fueled_at_is_utc = 0" if marked else ""
            if conn.execute(f"SELECT 1 FROM fuel_log {condition} LIMIT 1").fetchone():
                raise ValueError("Convert legacy refueling times to UTC and mark the records as UTC first.")
            conn.execute("ALTER TABLE fuel_log RENAME COLUMN fueled_at TO fueled_at_utc")
            if marked:
                conn.execute("ALTER TABLE fuel_log DROP COLUMN fueled_at_is_utc")
    if database == "fleet" and any(row[1] == "recorded_at_is_utc" for row in conn.execute("PRAGMA table_info(odometer_log)")):
        if conn.execute("SELECT 1 FROM odometer_log WHERE recorded_at_is_utc = 0 LIMIT 1").fetchone():
            raise ValueError("Convert legacy odometer times and the corresponding current_odometer_at values "
                             "to UTC using their original timezone, then mark the readings as UTC.")
        conn.execute("ALTER TABLE odometer_log DROP COLUMN recorded_at_is_utc")
    if database == "system":
        with closing(conn.cursor()) as cursor:
            initialize_prefixes(cursor, sqlite=True, prior_schema=prior_system)
    if database == "main":
        _initialize_location_types(conn)
        _initialize_location_groups(conn)
    conn.commit()
