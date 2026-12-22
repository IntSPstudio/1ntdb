CREATE TABLE IF NOT EXISTS brands (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    status_id INTEGER DEFAULT 1,
    name TEXT NOT NULL UNIQUE,
    brand_type TEXT,
    location_ref TEXT,
    info TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_brand_location_ref ON brands(location_ref);

CREATE TABLE IF NOT EXISTS categories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    public_prefix CHAR(4),
    system_name VARCHAR(80),
    status_id INTEGER DEFAULT 1,
    code TEXT UNIQUE,
    name TEXT,
    parent_id INTEGER,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (parent_id) REFERENCES categories(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS units (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    status_id INTEGER DEFAULT 1,
    name TEXT NOT NULL UNIQUE,
    symbol TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    issued_prefix CHAR(4),
    status_id INTEGER DEFAULT 1,
    name TEXT NOT NULL,
    brand_id INTEGER,
    category_id INTEGER,
    weight_tracking BOOLEAN DEFAULT NULL,
    default_shelf_life_days INTEGER CHECK (default_shelf_life_days >= 0),
    qty_value REAL,
    unit_id INTEGER,
    default_manufacturer_brand_id INTEGER,
    default_budget_ref TEXT,
    made_in TEXT,
    info TEXT,
    note TEXT,
    extra_data TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (brand_id) REFERENCES brands(id) ON DELETE SET NULL,
    FOREIGN KEY (default_manufacturer_brand_id) REFERENCES brands(id) ON DELETE SET NULL,
    FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL,
    FOREIGN KEY (unit_id) REFERENCES units(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_product_default_budget_ref ON products(default_budget_ref);

CREATE TABLE IF NOT EXISTS product_category_links (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    status_id INTEGER DEFAULT 1,
    product_id INTEGER NOT NULL,
    category_id INTEGER NOT NULL,
    relation_type TEXT DEFAULT 'category',
    is_primary INTEGER DEFAULT 0,
    info TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
    FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE CASCADE,
    UNIQUE (product_id, category_id, relation_type)
);

CREATE INDEX IF NOT EXISTS idx_product_category_links_product ON product_category_links(product_id);

CREATE INDEX IF NOT EXISTS idx_product_category_links_category ON product_category_links(category_id);

CREATE TABLE IF NOT EXISTS product_manufacturers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    status_id INTEGER DEFAULT 1,
    product_id INTEGER NOT NULL,
    brand_id INTEGER NOT NULL,
    manufacturer_role TEXT DEFAULT 'manufacturer',
    is_default INTEGER DEFAULT 0,
    info TEXT,
    note TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
    FOREIGN KEY (brand_id) REFERENCES brands(id) ON DELETE CASCADE,
    UNIQUE (product_id, brand_id, manufacturer_role)
);

CREATE TABLE IF NOT EXISTS product_identifiers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    status_id INTEGER DEFAULT 1,
    product_id INTEGER NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 999999,
    identifier TEXT NOT NULL,
    type TEXT,
    info TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
    UNIQUE (identifier)
);

CREATE TABLE IF NOT EXISTS product_prices (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    status_id INTEGER DEFAULT 1,
    product_id INTEGER NOT NULL,
    location_ref TEXT,
    price REAL NOT NULL,
    currency TEXT DEFAULT 'EUR',
    quantity_value REAL,
    unit_id INTEGER,
    price_date TEXT DEFAULT CURRENT_TIMESTAMP,
    source_type TEXT,
    source_ref TEXT,
    document_ref TEXT,
    finance_ref TEXT,
    order_ref TEXT,
    info TEXT,
    note TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS stock_locations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    status_id INTEGER DEFAULT 1,
    name TEXT NOT NULL,
    parent_ref TEXT,
    location_ref TEXT,
    info TEXT,
    note TEXT,
    extra_data TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS stock_items (
    category_id INTEGER REFERENCES categories(id),
    class_prefix CHAR(4),
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    status_id INTEGER DEFAULT 1,
    product_id INTEGER NOT NULL,
    stock_location_id INTEGER,
    manufacturer_brand_id INTEGER,
    current_quantity REAL,
    quantity_unit_id INTEGER,
    measured_weight REAL,
    weight_unit_id INTEGER,
    batch_number VARCHAR(120),
    serial_number VARCHAR(120),
    manufactured_at DATE,
    purchased_at DATE,
    packaged_at DATE,
    expiry_type VARCHAR(20),
    expiry_date DATE,
    expiry_estimated BOOLEAN NOT NULL DEFAULT FALSE,
    condition_name TEXT,
    info TEXT,
    note TEXT,
    extra_data TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
    FOREIGN KEY (manufacturer_brand_id) REFERENCES brands(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS stock_status_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    stock_item_id INT NOT NULL,
    status_id INT NOT NULL,
    changed_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (stock_item_id) REFERENCES stock_items(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_stock_status_log_item ON stock_status_log(stock_item_id, id);


CREATE TABLE IF NOT EXISTS stock_quantity_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    status_id INTEGER DEFAULT 1,
    stock_item_id INTEGER NOT NULL,
    quantity REAL NOT NULL,
    unit_id INTEGER,
    quantity_event_type TEXT DEFAULT 'measurement',
    measured_at TEXT DEFAULT CURRENT_TIMESTAMP,
    source TEXT,
    note TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (stock_item_id) REFERENCES stock_items(id) ON DELETE CASCADE,
    FOREIGN KEY (unit_id) REFERENCES units(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_stock_quantity_log_item ON stock_quantity_log(stock_item_id);

CREATE INDEX IF NOT EXISTS idx_stock_quantity_log_measured_at ON stock_quantity_log(measured_at);

CREATE TABLE IF NOT EXISTS stock_weight_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    status_id INTEGER DEFAULT 1,
    stock_item_id INTEGER NOT NULL,
    measured_weight REAL NOT NULL,
    weight_unit_id INTEGER,
    measured_at TEXT DEFAULT CURRENT_TIMESTAMP,
    source TEXT,
    note TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (stock_item_id) REFERENCES stock_items(id) ON DELETE CASCADE,
    FOREIGN KEY (weight_unit_id) REFERENCES units(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_stock_weight_log_item ON stock_weight_log(stock_item_id);

CREATE INDEX IF NOT EXISTS idx_stock_weight_log_measured_at ON stock_weight_log(measured_at);

CREATE TABLE IF NOT EXISTS stock_movements (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    status_id INTEGER DEFAULT 1,
    product_id INTEGER NOT NULL,
    stock_item_id INTEGER,
    movement_type TEXT NOT NULL,
    quantity REAL NOT NULL,
    unit_id INTEGER,
    from_location_id INTEGER,
    to_location_id INTEGER,
    project_ref TEXT,
    budget_ref TEXT,
    source_ref TEXT,
    document_ref TEXT,
    finance_ref TEXT,
    reason TEXT,
    note TEXT,
    happened_at TEXT DEFAULT CURRENT_TIMESTAMP,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_stock_movements_budget_ref ON stock_movements(budget_ref);

CREATE INDEX IF NOT EXISTS idx_identifier_value ON product_identifiers(identifier);

INSERT INTO units (name, symbol) VALUES
('gram', 'g'), ('kilogram', 'kg'), ('milliliter', 'ml'),
('desiliter', 'dl'), ('liter', 'l'), ('piece', 'pcs'),
('meter', 'm'), ('centimeter', 'cm'), ('millimeter', 'mm'), ('milligram', 'mg'), ('pound', 'lb'), ('ounce', 'oz'),
('bag', 'bag'), ('set', 'set')
ON CONFLICT(name) DO UPDATE SET symbol = excluded.symbol;

CREATE TABLE IF NOT EXISTS category_library (
    entity_name VARCHAR(80) PRIMARY KEY,
    version INT NOT NULL
);

CREATE TABLE IF NOT EXISTS category_translations (
    category_id INT NOT NULL,
    language_code CHAR(2) NOT NULL,
    name VARCHAR(150),
    PRIMARY KEY (category_id, language_code),
    FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS deposit_types (
    system_name VARCHAR(50) PRIMARY KEY,
    name_en VARCHAR(100) NOT NULL,
    name_fi VARCHAR(100) NOT NULL,
    amount_cents INT NOT NULL CHECK (amount_cents > 0),
    currency CHAR(3) NOT NULL
);

INSERT OR IGNORE INTO deposit_types (system_name, name_en, name_fi, amount_cents, currency) VALUES
    ('glass_bottle', 'Glass bottle', 'Lasipullo', 10, 'EUR'),
    ('aluminium_can', 'Aluminium can', 'Alumiinitölkki', 15, 'EUR'),
    ('plastic_bottle_small', 'Small plastic bottle', 'Pieni muovipullo', 10, 'EUR'),
    ('plastic_bottle_medium', 'Medium plastic bottle', 'Keskikokoinen muovipullo', 20, 'EUR'),
    ('plastic_bottle_large', 'Large plastic bottle', 'Suuri muovipullo', 40, 'EUR');

CREATE TABLE IF NOT EXISTS product_deposits (
    status_id INT NOT NULL DEFAULT 1,
    product_id INT PRIMARY KEY,
    deposit_type VARCHAR(50) NOT NULL,
    quantity INT NOT NULL CHECK (quantity BETWEEN 1 AND 100000),
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
    FOREIGN KEY (deposit_type) REFERENCES deposit_types(system_name)
);

CREATE TABLE IF NOT EXISTS product_property_types (
    system_name VARCHAR(50) PRIMARY KEY,
    name_en VARCHAR(100) NOT NULL,
    name_fi VARCHAR(100) NOT NULL
);

INSERT OR IGNORE INTO product_property_types (system_name, name_en, name_fi) VALUES
    ('sugar_free', 'Sugar free', 'Sokeriton'),
    ('carbonated', 'Carbonated', 'Hiilihapotettu'),
    ('caffeine_free', 'Caffeine free', 'Kofeiiniton'),
    ('vegan', 'Vegan', 'Vegaaninen'),
    ('vegetarian', 'Vegetarian', 'Kasvisruoka'),
    ('lactose_free', 'Lactose free', 'Laktoositon'),
    ('gluten_free', 'Gluten free', 'Gluteeniton'),
    ('organic', 'Organic', 'Luomu'),
    ('reusable', 'Reusable', 'Uudelleenkäytettävä'),
    ('rechargeable', 'Rechargeable', 'Ladattava'),
    ('wireless', 'Wireless', 'Langaton'),
    ('waterproof', 'Waterproof', 'Vedenpitävä');

CREATE TABLE IF NOT EXISTS product_properties (
    status_id INT NOT NULL DEFAULT 1,
    product_id INT NOT NULL,
    property_key VARCHAR(50) NOT NULL,
    PRIMARY KEY (product_id, property_key),
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
    FOREIGN KEY (property_key) REFERENCES product_property_types(system_name)
);

CREATE TABLE IF NOT EXISTS product_nutrition (
    status_id INT NOT NULL DEFAULT 1,
    product_id INT PRIMARY KEY,
    basis VARCHAR(5) NOT NULL CHECK (basis IN ('100ml', '100g')),
    caffeine_mg DECIMAL(9,3) CHECK (caffeine_mg >= 0),
    sugars_g DECIMAL(9,3) CHECK (sugars_g >= 0),
    energy_kcal DECIMAL(9,3) CHECK (energy_kcal >= 0),
    protein_g DECIMAL(9,3) CHECK (protein_g >= 0),
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
);
