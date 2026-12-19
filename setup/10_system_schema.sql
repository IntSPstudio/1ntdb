-- |==============================================================|
--
-- Run this script with a privileged user (e.g. root or admin).
-- Script include system tables
--
-- |==============================================================|

USE `system`;
SET default_storage_engine=InnoDB;

CREATE TABLE IF NOT EXISTS statuses (
    id INT PRIMARY KEY,
    name VARCHAR(50) NOT NULL UNIQUE,
    info VARCHAR(255)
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
ON DUPLICATE KEY UPDATE
    name = VALUES(name),
    info = VALUES(info);

CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    status_id INT DEFAULT 1,
    username VARCHAR(100) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(20) DEFAULT 'read',
    info VARCHAR(255),
    last_login_at DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (status_id) REFERENCES statuses(id)
);

CREATE TABLE IF NOT EXISTS user_logins (
    id INT AUTO_INCREMENT PRIMARY KEY,
    status_id INT DEFAULT 1,
    user_id INT NOT NULL,
    login_time DATETIME DEFAULT CURRENT_TIMESTAMP,
    success BOOLEAN DEFAULT TRUE,
    ip_address VARCHAR(50),
    user_agent VARCHAR(255),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (status_id) REFERENCES statuses(id)
);

CREATE TABLE IF NOT EXISTS portal_map_settings (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    geocoding_enabled BOOLEAN NOT NULL DEFAULT FALSE,
    provider VARCHAR(16) NOT NULL DEFAULT 'off' CHECK (provider IN ('off', 'local', 'osm'))
);

ALTER TABLE portal_map_settings ADD COLUMN IF NOT EXISTS geocoding_enabled BOOLEAN NOT NULL DEFAULT FALSE;

CREATE TABLE IF NOT EXISTS saved_views (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    view_number INT NOT NULL,
    name VARCHAR(80) NOT NULL,
    filters TEXT NOT NULL,
    sort_order INT NOT NULL DEFAULT 0,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_saved_views_owner ON saved_views(user_id, view_number, sort_order);

CREATE TABLE IF NOT EXISTS user_preferences (
    user_id INT PRIMARY KEY,
    date_format VARCHAR(16) NOT NULL DEFAULT 'dmy_dot',
    time_format VARCHAR(16) NOT NULL DEFAULT '24h',
    theme VARCHAR(10) NOT NULL DEFAULT 'light',
    timtra_logged_in BOOLEAN NOT NULL DEFAULT FALSE,
    ui_scale SMALLINT NOT NULL DEFAULT 100,
    time_zone VARCHAR(64) NOT NULL DEFAULT 'UTC',
    fleet_consumption_unit VARCHAR(20) NOT NULL DEFAULT 'l_per_100km',
    default_currency CHAR(3) NOT NULL DEFAULT 'EUR',
    fleet_cost_unit VARCHAR(20) NOT NULL DEFAULT 'cent_per_km',
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

ALTER TABLE user_preferences ADD COLUMN IF NOT EXISTS ui_scale SMALLINT NOT NULL DEFAULT 100;
ALTER TABLE user_preferences ADD COLUMN IF NOT EXISTS date_format VARCHAR(16) NOT NULL DEFAULT 'dmy_dot';
ALTER TABLE user_preferences ADD COLUMN IF NOT EXISTS time_format VARCHAR(16) NOT NULL DEFAULT '24h';
ALTER TABLE user_preferences ADD COLUMN IF NOT EXISTS time_zone VARCHAR(64) NOT NULL DEFAULT 'UTC';
ALTER TABLE user_preferences ADD COLUMN IF NOT EXISTS fleet_consumption_unit VARCHAR(20) NOT NULL DEFAULT 'l_per_100km';
ALTER TABLE user_preferences ADD COLUMN IF NOT EXISTS default_currency CHAR(3) NOT NULL DEFAULT 'EUR';
ALTER TABLE user_preferences ADD COLUMN IF NOT EXISTS fleet_cost_unit VARCHAR(20) NOT NULL DEFAULT 'cent_per_km';

CREATE INDEX IF NOT EXISTS idx_user_logins_user ON user_logins(user_id);
CREATE INDEX IF NOT EXISTS idx_user_logins_time ON user_logins(login_time);

CREATE TABLE IF NOT EXISTS user_profiles (
    user_id INT PRIMARY KEY,
    display_name VARCHAR(100) NOT NULL DEFAULT '',
    language CHAR(2) NOT NULL DEFAULT 'en',
    contact_id INT,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

ALTER TABLE user_profiles ADD COLUMN IF NOT EXISTS contact_id INT;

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
INSERT IGNORE INTO prefix_installation (id) VALUES (1);

CREATE TABLE IF NOT EXISTS entity_prefixes (
    id INT AUTO_INCREMENT PRIMARY KEY,
    status_id INT DEFAULT 1,
    prefix CHAR(4) NOT NULL UNIQUE,
    entity_name VARCHAR(100) NOT NULL,
    database_name VARCHAR(100) NOT NULL,
    table_name VARCHAR(100) NOT NULL,
    info VARCHAR(255),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (status_id) REFERENCES statuses(id),
    CHECK (prefix REGEXP '^[0-9]{4}$')
);

CREATE TABLE IF NOT EXISTS legacy_references (
    id INT AUTO_INCREMENT PRIMARY KEY,
    status_id INT DEFAULT 1,
    legacy_prefix VARCHAR(20) NOT NULL,
    legacy_id VARCHAR(50) NOT NULL,
    legacy_ref VARCHAR(80) NOT NULL,
    new_ref VARCHAR(30) NOT NULL,
    source_system VARCHAR(100),
    info VARCHAR(255),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (status_id) REFERENCES statuses(id),
    UNIQUE (legacy_ref),
    UNIQUE (new_ref, legacy_ref)
);

CREATE TABLE IF NOT EXISTS links (
    id INT AUTO_INCREMENT PRIMARY KEY,
    status_id INT DEFAULT 1,
    link_value VARCHAR(100) NOT NULL UNIQUE,
    target_ref VARCHAR(30),
    target_type VARCHAR(100),
    action_type VARCHAR(100),
    database_name VARCHAR(100),
    table_name VARCHAR(100),
    target_id INT,
    title VARCHAR(255),
    info TEXT,
    extra_data JSON,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (status_id) REFERENCES statuses(id)
);

CREATE INDEX IF NOT EXISTS idx_links_target_ref ON links(target_ref);
CREATE INDEX IF NOT EXISTS idx_links_target_type ON links(target_type);

CREATE TABLE IF NOT EXISTS extra_field_definitions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    status_id INT DEFAULT 1,
    database_name VARCHAR(100) NOT NULL,
    table_name VARCHAR(100) NOT NULL,
    json_field_name VARCHAR(100) DEFAULT 'extra_data',
    key_name VARCHAR(100) NOT NULL,
    display_name VARCHAR(150),
    data_type VARCHAR(50) NOT NULL DEFAULT 'text',
    is_required BOOLEAN DEFAULT FALSE,
    is_read_only BOOLEAN DEFAULT FALSE,
    default_value VARCHAR(255),
    allowed_values JSON,
    info TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (status_id) REFERENCES statuses(id),
    UNIQUE (database_name, table_name, json_field_name, key_name)
);

CREATE INDEX IF NOT EXISTS idx_extra_field_definitions_target
    ON extra_field_definitions(database_name, table_name, json_field_name);
