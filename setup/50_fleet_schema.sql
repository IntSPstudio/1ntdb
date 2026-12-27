-- |==============================================================|
--
-- Run this script with a privileged user (e.g. root or admin).
-- Script include fleet database tables
--
-- |==============================================================|

USE `fleet`;
SET default_storage_engine=InnoDB;

CREATE TABLE IF NOT EXISTS energy_sources (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(150) NOT NULL UNIQUE,
    unit VARCHAR(10) NOT NULL DEFAULT 'l',
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS vehicle_types (
    id INT AUTO_INCREMENT PRIMARY KEY,
    status_id INT DEFAULT 1,
    code VARCHAR(50) NOT NULL UNIQUE,
    name VARCHAR(150) NOT NULL,
    info TEXT,
    note TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS vehicle_brands (
    id INT AUTO_INCREMENT PRIMARY KEY,
    status_id INT DEFAULT 1,
    name VARCHAR(150) NOT NULL UNIQUE,
    system_name VARCHAR(150) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin
        GENERATED ALWAYS AS (REGEXP_REPLACE(LOWER(name), '[^[:alnum:]]', '')) VIRTUAL,
    info TEXT,
    note TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS vehicle_body_types (
    id INT AUTO_INCREMENT PRIMARY KEY,
    status_id INT DEFAULT 1,
    code VARCHAR(50) NOT NULL UNIQUE,
    name VARCHAR(150) NOT NULL,
    info TEXT,
    note TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS vehicle_models (
    id INT AUTO_INCREMENT PRIMARY KEY,
    status_id INT DEFAULT 1,
    brand_id INT NOT NULL,
    name VARCHAR(150) NOT NULL,
    system_name VARCHAR(150) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin
        GENERATED ALWAYS AS (REGEXP_REPLACE(LOWER(name), '[^[:alnum:]]', '')) VIRTUAL,
    default_body_type_id INT,
    default_fuel_type VARCHAR(100),
    default_engine_type VARCHAR(100),
    default_extra_data JSON,
    info TEXT,
    note TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (brand_id) REFERENCES vehicle_brands(id),
    FOREIGN KEY (default_body_type_id) REFERENCES vehicle_body_types(id),
    UNIQUE (brand_id, name)
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_vehicle_brands_system_name ON vehicle_brands (system_name);

CREATE UNIQUE INDEX IF NOT EXISTS uq_vehicle_models_system_name ON vehicle_models (brand_id, system_name);

-- Keep assigned numbers unavailable after a permanent identifier replaces them.
CREATE TABLE IF NOT EXISTS issued_internal_identifiers (
    identifier VARCHAR(10) PRIMARY KEY NOT NULL
);

CREATE TABLE IF NOT EXISTS vin_data (
    id INT AUTO_INCREMENT PRIMARY KEY,
    status_id INT DEFAULT 1,
    odometer_unit VARCHAR(2) NOT NULL DEFAULT 'km' CHECK (odometer_unit IN ('km','mi','h')),
    vin VARCHAR(50) UNIQUE,
    identifier_type VARCHAR(24) NOT NULL DEFAULT 'vin' CHECK (identifier_type IN ('vin','internal','temporary','manufacturer_number','serial_number','frame_number')),
    brand_id INT,
    model_id INT,
    model_variant VARCHAR(255),
    model_info VARCHAR(255),
    model_year INT,
    body_type_id INT,
    fuel_type VARCHAR(100),
    energy_source_id INT,
    registered_person_count INT CHECK (registered_person_count > 0),
    torque VARCHAR(100),
    engine_type VARCHAR(100),
    engine_induction VARCHAR(100),
    engine_kw DECIMAL(10,2),
    engine_hp DECIMAL(10,2),
    engine_displacement DECIMAL(10,3),
    engine_code VARCHAR(100),
    engine_cylinders INT,
    engine_info TEXT,
    transmission_gears INT,
    transmission_type VARCHAR(100),
    transmission_info TEXT,
    range_value VARCHAR(100),
    exterior_color VARCHAR(100),
    interior_color VARCHAR(100),
    info TEXT,
    note TEXT,
    length_value DECIMAL(10,2),
    battery_capacity DECIMAL(10,2),
    battery_type VARCHAR(100),
    charging_ac VARCHAR(100),
    charging_dc VARCHAR(100),
    motor_count INT,
    motor_combined_power DECIMAL(10,2),
    wheel_size VARCHAR(100),
    tire_size VARCHAR(100),
    extra_data JSON,
    equipment JSON,
    features JSON,
    data_source VARCHAR(255),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (brand_id) REFERENCES vehicle_brands(id),
    FOREIGN KEY (model_id) REFERENCES vehicle_models(id),
    FOREIGN KEY (body_type_id) REFERENCES vehicle_body_types(id),
    FOREIGN KEY (energy_source_id) REFERENCES energy_sources(id)
);

CREATE TABLE IF NOT EXISTS vehicles (
    id INT AUTO_INCREMENT PRIMARY KEY,
    status_id INT DEFAULT 1,
    public_ref VARCHAR(30) UNIQUE,
    record_group VARCHAR(100),
    vehicle_type_id INT,
    owner_ref VARCHAR(30),
    owner_name VARCHAR(255),
    registration_number VARCHAR(30),
    country_code CHAR(4) DEFAULT 'FIN',
    vin_data_id INT,
    vin_ref VARCHAR(30),
    starting_odometer_unit VARCHAR(10),
    starting_odometer_value DECIMAL(12,2) CHECK (starting_odometer_value >= 0),
    current_odometer_value DECIMAL(12,2),
    current_odometer_unit VARCHAR(10) DEFAULT 'km',
    current_odometer_at DATETIME,
    cost_per_km_eur DECIMAL(10,4) CHECK (cost_per_km_eur >= 0),
    info TEXT,
    note TEXT,
    extra_data JSON,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (vehicle_type_id) REFERENCES vehicle_types(id),
    FOREIGN KEY (vin_data_id) REFERENCES vin_data(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_vehicles_registration ON vehicles(registration_number, country_code);
CREATE INDEX IF NOT EXISTS idx_vehicles_owner_ref ON vehicles(owner_ref);
CREATE INDEX IF NOT EXISTS idx_vehicles_vin_ref ON vehicles(vin_ref);
CREATE INDEX IF NOT EXISTS idx_vehicles_vin_data ON vehicles(vin_data_id);

CREATE TABLE IF NOT EXISTS product_uses (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(150) NOT NULL UNIQUE,
    status_id INT NOT NULL DEFAULT 1 CHECK (status_id IN (0, 1)),
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS vehicle_product_requirements (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    vehicle_id INT NOT NULL,
    vin_data_id INT,
    user_id INT,
    owner_at_service VARCHAR(255),
    prior_ownership INT NOT NULL DEFAULT 0,
    odometer_unit VARCHAR(2) CHECK (odometer_unit IN ('km','mi','h')),
    product_use_id INT NOT NULL,
    position_label VARCHAR(100) NOT NULL DEFAULT '',
    required_quantity DECIMAL(12,3) CHECK (required_quantity > 0),
    unit_id INT,
    specification VARCHAR(500),
    oem_number VARCHAR(100),
    note TEXT,
    status_id INT NOT NULL DEFAULT 1 CHECK (status_id IN (1, 4)),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (vehicle_id) REFERENCES vehicles(id),
    FOREIGN KEY (product_use_id) REFERENCES product_uses(id),
    CHECK ((required_quantity IS NULL) = (unit_id IS NULL))
);

CREATE INDEX IF NOT EXISTS idx_vehicle_requirements ON vehicle_product_requirements(user_id, vehicle_id, status_id);

CREATE TABLE IF NOT EXISTS odometer_log (
    id INT AUTO_INCREMENT PRIMARY KEY,
    status_id INT DEFAULT 1,
    vehicle_id INT NOT NULL,
    odometer_value DECIMAL(12,2) NOT NULL,
    source VARCHAR(20),
    unit VARCHAR(10) DEFAULT 'km',
    location_ref VARCHAR(30),
    gps_lat DECIMAL(10,8),
    gps_lon DECIMAL(11,8),
    project_ref VARCHAR(30),
    reason VARCHAR(100),
    note TEXT,
    recorded_at DATETIME DEFAULT (UTC_TIMESTAMP()),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (vehicle_id) REFERENCES vehicles(id) ON DELETE CASCADE,
    FOREIGN KEY (vin_data_id) REFERENCES vin_data(id)
);

CREATE INDEX IF NOT EXISTS idx_odometer_vehicle ON odometer_log(vehicle_id);
CREATE INDEX IF NOT EXISTS idx_odometer_recorded ON odometer_log(recorded_at);
CREATE INDEX IF NOT EXISTS idx_odometer_project_ref ON odometer_log(project_ref);

CREATE TABLE IF NOT EXISTS fuel_log (
    id INT AUTO_INCREMENT PRIMARY KEY,
    status_id INT DEFAULT 1,
    vehicle_id INT NOT NULL,
    odometer_log_id INT,
    location_ref VARCHAR(30),
    product_ref VARCHAR(30),
    fuel_type VARCHAR(50),
    energy_source_id INT,
    quantity DECIMAL(12,3),
    unit VARCHAR(10),
    full_tank TINYINT(1) NOT NULL DEFAULT 0,
    trip_meter_unit VARCHAR(2) CHECK (trip_meter_unit IN ('km','mi','h')),
    trip_meter_value DECIMAL(10,2),
    reported_consumption_l_per_100km DECIMAL(8,3),
    reported_cost_per_km_eur DECIMAL(10,4) CHECK (reported_cost_per_km_eur >= 0),
    total_price DECIMAL(10,2),
    unit_price DECIMAL(18,4) GENERATED ALWAYS AS (CASE WHEN quantity > 0 THEN ROUND(total_price / quantity, 4) END) STORED,
    currency VARCHAR(10) DEFAULT 'EUR',
    document_ref VARCHAR(30),
    finance_ref VARCHAR(30),
    project_ref VARCHAR(30),
    note TEXT,
    fueled_at_utc DATETIME NOT NULL DEFAULT (UTC_TIMESTAMP()),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (vehicle_id) REFERENCES vehicles(id) ON DELETE CASCADE,
    FOREIGN KEY (odometer_log_id) REFERENCES odometer_log(id) ON DELETE SET NULL,
    FOREIGN KEY (energy_source_id) REFERENCES energy_sources(id)
);

INSERT IGNORE INTO energy_sources (name)
SELECT DISTINCT TRIM(fuel_type) FROM vin_data WHERE energy_source_id IS NULL AND TRIM(fuel_type) <> '';
UPDATE vin_data v JOIN energy_sources es ON es.name=TRIM(v.fuel_type)
SET v.energy_source_id=es.id WHERE v.energy_source_id IS NULL;

CREATE INDEX IF NOT EXISTS idx_fuel_vehicle ON fuel_log(vehicle_id);
CREATE INDEX IF NOT EXISTS idx_fuel_fueled_at ON fuel_log(fueled_at_utc);
CREATE INDEX IF NOT EXISTS idx_fuel_project_ref ON fuel_log(project_ref);

CREATE TABLE IF NOT EXISTS service_types (
    category VARCHAR(150),
    subcategory VARCHAR(150),
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(150) NOT NULL UNIQUE,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS service_type_installation (
    id INT PRIMARY KEY CHECK (id = 1),
    catalog_version INT NOT NULL DEFAULT 1,
    preset VARCHAR(10) NOT NULL
);

CREATE TABLE IF NOT EXISTS vin_service_intervals (
    vin_data_id INT NOT NULL,
    service_type_id INT NOT NULL,
    interval_months INT CHECK (interval_months > 0),
    interval_distance DECIMAL(12,2) CHECK (interval_distance > 0),
    distance_unit VARCHAR(2) NOT NULL CHECK (distance_unit IN ('km', 'mi', 'h')),
    status_id INT NOT NULL DEFAULT 1 CHECK (status_id IN (1, 4)),
    PRIMARY KEY (vin_data_id, service_type_id),
    CHECK (interval_months IS NOT NULL OR interval_distance IS NOT NULL),
    FOREIGN KEY (vin_data_id) REFERENCES vin_data(id),
    FOREIGN KEY (service_type_id) REFERENCES service_types(id)
);

CREATE TABLE IF NOT EXISTS vehicle_services (
    address_id INT,
    performer VARCHAR(12),
    performer_contact_id INT,
    estimate_minor BIGINT,
    total_minor BIGINT,
    currency CHAR(3),
    finance_mode VARCHAR(10),
    revision INT NOT NULL DEFAULT 1,
    work_type VARCHAR(40),
    work_reason VARCHAR(40),
    id INT AUTO_INCREMENT PRIMARY KEY,
    status_id INT DEFAULT 1,
    vehicle_id INT NOT NULL,
    service_type VARCHAR(100),
    service_status VARCHAR(30),
    planned_at DATETIME,
    planned_odometer DECIMAL(12,2),
    completed_at DATETIME,
    completed_odometer DECIMAL(12,2),
    document_ref VARCHAR(30),
    finance_ref VARCHAR(30),
    project_ref VARCHAR(30),
    info TEXT,
    note TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (vehicle_id) REFERENCES vehicles(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_vehicle_services_vin ON vehicle_services(vin_data_id);
CREATE INDEX IF NOT EXISTS idx_vehicle_services_vehicle ON vehicle_services(vehicle_id);
CREATE INDEX IF NOT EXISTS idx_vehicle_services_project_ref ON vehicle_services(project_ref);

CREATE TABLE IF NOT EXISTS vehicle_service_items (
    detail_note VARCHAR(500),
    action_code VARCHAR(40),
    position_label VARCHAR(100),
    service_id INT NOT NULL,
    service_type_id INT NOT NULL,
    status_id INT NOT NULL DEFAULT 1 CHECK (status_id IN (1, 4)),
    PRIMARY KEY (service_id, service_type_id),
    FOREIGN KEY (service_id) REFERENCES vehicle_services(id) ON DELETE CASCADE,
    FOREIGN KEY (service_type_id) REFERENCES service_types(id)
);

UPDATE vin_data SET identifier_type='temporary'
WHERE identifier_type='vin' AND vin REGEXP '^TEMP-[0-9]{10}$';

CREATE TABLE IF NOT EXISTS station_fuel_prices (
    id INT AUTO_INCREMENT PRIMARY KEY,
    address_id INT NOT NULL,
    energy_source_id INT NOT NULL,
    observed_at DATETIME NOT NULL,
    unit_price DECIMAL(12,4) NOT NULL CHECK (unit_price > 0),
    unit VARCHAR(10) NOT NULL,
    currency CHAR(3) NOT NULL,
    source VARCHAR(100) NOT NULL,
    FOREIGN KEY (energy_source_id) REFERENCES energy_sources(id)
);