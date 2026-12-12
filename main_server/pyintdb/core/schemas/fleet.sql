CREATE TABLE IF NOT EXISTS energy_sources (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    unit TEXT NOT NULL DEFAULT 'l',
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS vehicle_types (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    status_id INTEGER DEFAULT 1,
    code TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    info TEXT,
    note TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS vehicle_brands (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    status_id INTEGER DEFAULT 1,
    name TEXT NOT NULL UNIQUE,
    info TEXT,
    note TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS vehicle_body_types (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    status_id INTEGER DEFAULT 1,
    code TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    info TEXT,
    note TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS vehicle_models (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    status_id INTEGER DEFAULT 1,
    brand_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    default_body_type_id INTEGER,
    default_fuel_type TEXT,
    default_engine_type TEXT,
    default_extra_data TEXT,
    info TEXT,
    note TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (brand_id, name)
);

CREATE TABLE IF NOT EXISTS vin_data (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    status_id INTEGER DEFAULT 1,
    odometer_unit TEXT NOT NULL DEFAULT 'km' CHECK (odometer_unit IN ('km','mi')),
    vin TEXT UNIQUE,
    brand_id INTEGER,
    model_id INTEGER,
    model_variant TEXT,
    model_info TEXT,
    model_year INTEGER,
    body_type_id INTEGER,
    fuel_type TEXT,
    torque TEXT,
    engine_type TEXT,
    engine_induction TEXT,
    engine_kw REAL,
    engine_hp REAL,
    engine_displacement REAL,
    engine_code TEXT,
    engine_cylinders INTEGER,
    engine_info TEXT,
    transmission_gears INTEGER,
    transmission_type TEXT,
    transmission_info TEXT,
    range_value TEXT,
    exterior_color TEXT,
    interior_color TEXT,
    info TEXT,
    note TEXT,
    length_value REAL,
    battery_capacity REAL,
    battery_type TEXT,
    charging_ac TEXT,
    charging_dc TEXT,
    motor_count INTEGER,
    motor_combined_power REAL,
    wheel_size TEXT,
    tire_size TEXT,
    extra_data TEXT,
    equipment TEXT,
    features TEXT,
    data_source TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS vehicles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    status_id INTEGER DEFAULT 1,
    public_ref TEXT UNIQUE,
    record_group TEXT,
    vehicle_type_id INTEGER,
    owner_ref TEXT,
    owner_name TEXT,
    registration_number TEXT,
    country_code TEXT DEFAULT 'FIN',
    vin_data_id INTEGER,
    vin_ref TEXT,
    starting_odometer_unit TEXT,
    starting_odometer_value INTEGER CHECK (starting_odometer_value >= 0),
    current_odometer_value INTEGER,
    current_odometer_unit TEXT DEFAULT 'km',
    current_odometer_at TEXT,
    cost_per_km_eur NUMERIC CHECK (cost_per_km_eur >= 0),
    info TEXT,
    note TEXT,
    extra_data TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS odometer_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    status_id INTEGER DEFAULT 1,
    vehicle_id INTEGER NOT NULL,
    odometer_value INTEGER NOT NULL,
    source TEXT,
    unit TEXT DEFAULT 'km',
    location_ref TEXT,
    gps_lat REAL,
    gps_lon REAL,
    project_ref TEXT,
    reason TEXT,
    note TEXT,
    recorded_at TEXT DEFAULT CURRENT_TIMESTAMP,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS fuel_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    status_id INTEGER DEFAULT 1,
    vehicle_id INTEGER NOT NULL,
    odometer_log_id INTEGER,
    location_ref TEXT,
    product_ref TEXT,
    fuel_type TEXT,
    quantity REAL,
    unit TEXT,
    full_tank INTEGER NOT NULL DEFAULT 0,
    trip_meter_unit TEXT CHECK (trip_meter_unit IN ('km','mi')),
    trip_meter_value REAL,
    reported_consumption_l_per_100km REAL,
    reported_cost_per_km_eur NUMERIC CHECK (reported_cost_per_km_eur >= 0),
    total_price REAL,
    unit_price REAL,
    currency TEXT DEFAULT 'EUR',
    document_ref TEXT,
    finance_ref TEXT,
    project_ref TEXT,
    note TEXT,
    fueled_at_utc TEXT DEFAULT CURRENT_TIMESTAMP,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TRIGGER IF NOT EXISTS fuel_log_unit_price_insert
AFTER INSERT ON fuel_log
BEGIN
    UPDATE fuel_log SET unit_price = CASE WHEN NEW.quantity > 0 THEN ROUND(NEW.total_price / NEW.quantity, 4) END
    WHERE id = NEW.id;
END;

CREATE TRIGGER IF NOT EXISTS fuel_log_unit_price_update
AFTER UPDATE OF total_price, quantity ON fuel_log
BEGIN
    UPDATE fuel_log SET unit_price = CASE WHEN NEW.quantity > 0 THEN ROUND(NEW.total_price / NEW.quantity, 4) END
    WHERE id = NEW.id;
END;

CREATE TABLE IF NOT EXISTS vehicle_services (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    status_id INTEGER DEFAULT 1,
    vehicle_id INTEGER NOT NULL,
    service_type TEXT,
    service_status TEXT,
    planned_at TEXT,
    planned_odometer INTEGER,
    completed_at TEXT,
    completed_odometer INTEGER,
    document_ref TEXT,
    finance_ref TEXT,
    project_ref TEXT,
    info TEXT,
    note TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS station_fuel_prices (
    id INTEGER PRIMARY KEY,
    address_id INT NOT NULL,
    energy_source_id INT NOT NULL,
    observed_at DATETIME NOT NULL,
    unit_price DECIMAL(12,4) NOT NULL CHECK (unit_price > 0),
    unit VARCHAR(10) NOT NULL,
    currency CHAR(3) NOT NULL,
    source VARCHAR(100) NOT NULL,
    FOREIGN KEY (energy_source_id) REFERENCES energy_sources(id)
);
