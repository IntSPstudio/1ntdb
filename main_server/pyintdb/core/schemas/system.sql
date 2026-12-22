CREATE TABLE IF NOT EXISTS statuses (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    info TEXT
);

INSERT INTO statuses (id, name, info) VALUES
(0, 'inactive', 'Not active'),
(1, 'active', 'Default active state'),
(2, 'in_use', 'Currently in use'),
(3, 'on_hold', 'Temporarily paused'),
(4, 'deleted', 'Soft deleted'),
(6, 'expired', 'Expired item'),
(12, 'refund', 'Refunded'),
(13, 'sold', 'Sold'),
(15, 'gifted', 'Given as gift'),
(16, 'consumed', 'Used up')
ON CONFLICT(id) DO UPDATE SET
    name = excluded.name,
    info = excluded.info;

CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    status_id INTEGER DEFAULT 1,
    username TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role TEXT DEFAULT 'read',
    info TEXT,
    last_login_at TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS user_logins (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    status_id INTEGER DEFAULT 1,
    user_id INTEGER NOT NULL,
    login_time TEXT DEFAULT CURRENT_TIMESTAMP,
    success INTEGER DEFAULT 1,
    ip_address TEXT,
    user_agent TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS portal_map_settings (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    geocoding_enabled BOOLEAN NOT NULL DEFAULT FALSE,
    provider VARCHAR(16) NOT NULL DEFAULT 'off' CHECK (provider IN ('off', 'local', 'osm'))
);

CREATE TABLE IF NOT EXISTS saved_views (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    view_number INTEGER NOT NULL,
    name VARCHAR(80) NOT NULL,
    filters TEXT NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_saved_views_owner ON saved_views(user_id, view_number, sort_order);

CREATE TABLE IF NOT EXISTS user_preferences (
    user_id INTEGER PRIMARY KEY,
    date_format TEXT NOT NULL DEFAULT 'dmy_dot',
    time_format TEXT NOT NULL DEFAULT '24h',
    theme TEXT NOT NULL DEFAULT 'light',
    timtra_logged_in INTEGER NOT NULL DEFAULT 0,
    ui_scale INTEGER NOT NULL DEFAULT 100,
    time_zone TEXT NOT NULL DEFAULT 'UTC',
    fleet_consumption_unit TEXT NOT NULL DEFAULT 'l_per_100km',
    default_currency TEXT NOT NULL DEFAULT 'EUR',
    fleet_cost_unit TEXT NOT NULL DEFAULT 'cent_per_km',
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS user_profiles (
    user_id INTEGER PRIMARY KEY,
    display_name TEXT NOT NULL DEFAULT '',
    language TEXT NOT NULL DEFAULT 'en',
    contact_id INTEGER,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS prefix_installation (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    preset VARCHAR(20),
    version INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS plugin_registry (
    plugin_uuid CHAR(36) NOT NULL PRIMARY KEY,
    namespace_key VARCHAR(31) NOT NULL UNIQUE,
    active_version VARCHAR(40)
);
CREATE TABLE IF NOT EXISTS plugin_activations (
    plugin_id VARCHAR(31) PRIMARY KEY,
    active_version VARCHAR(40)
);
CREATE TABLE IF NOT EXISTS prefix_extensions (
    extension_key VARCHAR(64) PRIMARY KEY,
    block_start INTEGER NOT NULL UNIQUE
);
INSERT OR IGNORE INTO prefix_installation (id) VALUES (1);

CREATE TABLE IF NOT EXISTS entity_prefixes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    status_id INTEGER DEFAULT 1,
    prefix TEXT NOT NULL UNIQUE,
    entity_name TEXT NOT NULL,
    database_name TEXT NOT NULL,
    table_name TEXT NOT NULL,
    info TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
    CHECK (prefix GLOB '[0-9][0-9][0-9][0-9]')
);

CREATE TABLE IF NOT EXISTS legacy_references (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    status_id INTEGER DEFAULT 1,
    legacy_prefix TEXT NOT NULL,
    legacy_id TEXT NOT NULL,
    legacy_ref TEXT NOT NULL UNIQUE,
    new_ref TEXT NOT NULL,
    source_system TEXT,
    info TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (new_ref, legacy_ref)
);

CREATE TABLE IF NOT EXISTS links (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    status_id INTEGER DEFAULT 1,
    link_value TEXT NOT NULL UNIQUE,
    target_ref TEXT,
    target_type TEXT,
    action_type TEXT,
    database_name TEXT,
    table_name TEXT,
    target_id INTEGER,
    title TEXT,
    info TEXT,
    extra_data TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_links_target_ref ON links(target_ref);

CREATE INDEX IF NOT EXISTS idx_links_target_type ON links(target_type);

CREATE TABLE IF NOT EXISTS extra_field_definitions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    status_id INTEGER DEFAULT 1,
    database_name TEXT NOT NULL,
    table_name TEXT NOT NULL,
    json_field_name TEXT DEFAULT 'extra_data',
    key_name TEXT NOT NULL,
    display_name TEXT,
    data_type TEXT NOT NULL DEFAULT 'text',
    is_required INTEGER DEFAULT 0,
    is_read_only INTEGER DEFAULT 0,
    default_value TEXT,
    allowed_values TEXT,
    info TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (database_name, table_name, json_field_name, key_name)
);

CREATE INDEX IF NOT EXISTS idx_extra_field_definitions_target
    ON extra_field_definitions(database_name, table_name, json_field_name);
