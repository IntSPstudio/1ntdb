-- |==============================================================|
--
-- Run this script with a privileged user (e.g. root or admin).
-- Script include main database tables
--
-- |==============================================================|

USE `main`;
SET default_storage_engine=InnoDB;

CREATE TABLE IF NOT EXISTS location_types (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(50) NOT NULL UNIQUE,
    display_name VARCHAR(50),
    builtin_key VARCHAR(50),
    status_id INT NOT NULL DEFAULT 1
);

ALTER TABLE location_types ADD COLUMN IF NOT EXISTS display_name VARCHAR(50);
ALTER TABLE location_types ADD COLUMN IF NOT EXISTS builtin_key VARCHAR(50);
ALTER TABLE location_types ADD COLUMN IF NOT EXISTS status_id INT NOT NULL DEFAULT 1;
CREATE UNIQUE INDEX IF NOT EXISTS uq_location_types_builtin_key ON location_types(builtin_key);

UPDATE location_types AS target
LEFT JOIN location_types AS seeded ON seeded.builtin_key = target.name
SET target.builtin_key = LOWER(target.name)
WHERE target.builtin_key IS NULL AND seeded.id IS NULL
  AND target.name IN ('private', 'company', 'cov', 'attractions', 'gps_points', 'internal');

INSERT INTO location_types (name, display_name, builtin_key) VALUES
('private', 'Private', 'private'),
('company', 'Company', 'company'),
('cov', 'Cov', 'cov'),
('attractions', 'Attractions', 'attractions'),
('gps_points', 'GPS Points', 'gps_points'),
('internal', 'Internal', 'internal')
ON DUPLICATE KEY UPDATE display_name = CASE
    WHEN BINARY name = BINARY VALUES(name) AND builtin_key = VALUES(builtin_key)
         AND (display_name IS NULL OR BINARY display_name = BINARY name)
    THEN VALUES(display_name) ELSE display_name END;

UPDATE location_types SET display_name = name WHERE display_name IS NULL;

CREATE TABLE IF NOT EXISTS location_groups (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE,
    display_name VARCHAR(100),
    builtin_key VARCHAR(100)
);

ALTER TABLE location_groups ADD COLUMN IF NOT EXISTS display_name VARCHAR(100);
ALTER TABLE location_groups ADD COLUMN IF NOT EXISTS builtin_key VARCHAR(100);
CREATE UNIQUE INDEX IF NOT EXISTS uq_location_groups_builtin_key ON location_groups(builtin_key);

UPDATE location_groups AS target
LEFT JOIN location_groups AS seeded ON seeded.builtin_key = target.name
SET target.builtin_key = LOWER(target.name)
WHERE target.builtin_key IS NULL AND seeded.id IS NULL
  AND target.name IN ('family', 'friends', 'restaurants', 'fuel_stations', 'shops', 'lidl-group', 'k-group', 's-group', 'main', 'other');

INSERT INTO location_groups (name, display_name, builtin_key) VALUES
('family', 'Family', 'family'),
('friends', 'Friends', 'friends'),
('restaurants', 'Restaurants', 'restaurants'),
('fuel_stations', 'Fuel stations', 'fuel_stations'),
('shops', 'Shops', 'shops'),
('lidl-group', 'Lidl Group', 'lidl-group'),
('k-group', 'K-Group', 'k-group'),
('s-group', 'S-Group', 's-group'),
('main', 'Main', 'main'),
('other', 'Other', 'other')
ON DUPLICATE KEY UPDATE display_name = COALESCE(display_name, VALUES(display_name));

UPDATE location_groups SET display_name = name WHERE display_name IS NULL;

CREATE TABLE IF NOT EXISTS locations (
    id INT AUTO_INCREMENT PRIMARY KEY,
    status_id INT DEFAULT 1,
    show_in_search BOOLEAN NOT NULL DEFAULT TRUE,
    name VARCHAR(255) NOT NULL,
    type_id INT,
    group_id INT,
    address1 VARCHAR(255),
    address2 VARCHAR(255),
    city VARCHAR(100),
    postcode VARCHAR(20),
    country VARCHAR(50),
    country_code CHAR(4),
    lat DECIMAL(10,8),
    lon DECIMAL(11,8),
    info TEXT,
    extra_data JSON,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_location_type FOREIGN KEY (type_id) REFERENCES location_types(id),
    CONSTRAINT fk_location_group FOREIGN KEY (group_id) REFERENCES location_groups(id)
);
ALTER TABLE locations ADD COLUMN IF NOT EXISTS show_in_search BOOLEAN NOT NULL DEFAULT TRUE;

CREATE INDEX IF NOT EXISTS idx_location_city ON locations(city);
CREATE INDEX IF NOT EXISTS idx_location_group ON locations(group_id);
CREATE INDEX IF NOT EXISTS idx_location_coordinates ON locations(lat, lon);

CREATE TABLE IF NOT EXISTS location_group_memberships (
    location_id INT NOT NULL,
    group_id INT NOT NULL,
    status_id INT NOT NULL DEFAULT 1,
    PRIMARY KEY (location_id, group_id),
    FOREIGN KEY (location_id) REFERENCES locations(id),
    FOREIGN KEY (group_id) REFERENCES location_groups(id)
);

CREATE TABLE IF NOT EXISTS contacts (
    id INT AUTO_INCREMENT PRIMARY KEY,
    status_id INT NOT NULL DEFAULT 1,
    show_in_search BOOLEAN NOT NULL DEFAULT TRUE,
    kind VARCHAR(20) CHECK (kind IN ('person','organization')),
    user_id INT NOT NULL,
    type_id INT,
    name VARCHAR(150) NOT NULL,
    email VARCHAR(254),
    phone VARCHAR(50),
    note TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_contacts_user_name (user_id, name)
);
ALTER TABLE contacts ADD COLUMN IF NOT EXISTS show_in_search BOOLEAN NOT NULL DEFAULT TRUE;

ALTER TABLE contacts ADD COLUMN IF NOT EXISTS type_id INT;
ALTER TABLE contacts ADD CONSTRAINT fk_contact_type
    FOREIGN KEY IF NOT EXISTS fk_contact_type (type_id) REFERENCES location_types(id);

ALTER TABLE contacts ADD COLUMN IF NOT EXISTS kind VARCHAR(20) CHECK (kind IN ('person','organization'));

CREATE TABLE IF NOT EXISTS contact_persons (
    contact_id INT PRIMARY KEY,
    given_names VARCHAR(255),
    call_name VARCHAR(255),
    surname VARCHAR(255),
    nickname VARCHAR(255),
    birth_surname VARCHAR(255),
    former_names VARCHAR(255),
    birth_date VARCHAR(255),
    birthplace VARCHAR(255),
    name_day VARCHAR(255),
    death_date DATE,
    native_language VARCHAR(255),
    hobbies VARCHAR(255),
    occupations VARCHAR(255),
    FOREIGN KEY (contact_id) REFERENCES contacts(id)
);

CREATE TABLE IF NOT EXISTS contact_organizations (
    contact_id INT PRIMARY KEY,
    legal_name VARCHAR(255),
    organization_type VARCHAR(255),
    trading_names VARCHAR(255),
    business_id VARCHAR(255),
    website VARCHAR(255),
    iban VARCHAR(255),
    customer_reference VARCHAR(255),
    FOREIGN KEY (contact_id) REFERENCES contacts(id)
);

CREATE TABLE IF NOT EXISTS contact_context (
    contact_id INT PRIMARY KEY,
    preferred_channel VARCHAR(255),
    communication_language VARCHAR(255),
    roles VARCHAR(255),
    first_meeting VARCHAR(255),
    first_met_on DATE,
    contact_frequency VARCHAR(255),
    last_contact_on DATE,
    FOREIGN KEY (contact_id) REFERENCES contacts(id)
);

CREATE TABLE IF NOT EXISTS contact_channels (
    contact_id INT NOT NULL,
    position_index INTEGER NOT NULL,
    kind VARCHAR(255) NOT NULL,
    label VARCHAR(255),
    value VARCHAR(255) NOT NULL,
    PRIMARY KEY (contact_id, position_index),
    FOREIGN KEY (contact_id) REFERENCES contacts(id)
);

CREATE TABLE IF NOT EXISTS contact_addresses (
    contact_id INT NOT NULL,
    position_index INTEGER NOT NULL,
    location_id INT NOT NULL,
    label VARCHAR(255),
    starts_on DATE,
    ends_on DATE,
    PRIMARY KEY (contact_id, position_index),
    FOREIGN KEY (contact_id) REFERENCES contacts(id),
    FOREIGN KEY (location_id) REFERENCES locations(id)
);

CREATE TABLE IF NOT EXISTS contact_relations (
    contact_id INT NOT NULL,
    position_index INTEGER NOT NULL,
    related_id INT NOT NULL,
    kind VARCHAR(255) NOT NULL,
    label VARCHAR(255),
    starts_on DATE,
    ends_on DATE,
    PRIMARY KEY (contact_id, position_index),
    FOREIGN KEY (contact_id) REFERENCES contacts(id),
    FOREIGN KEY (related_id) REFERENCES contacts(id)
);

CREATE TABLE IF NOT EXISTS documents (
    id INT AUTO_INCREMENT PRIMARY KEY,
    status_id INT DEFAULT 1,
    title VARCHAR(255) NOT NULL,
    document_type VARCHAR(100),
    file_path VARCHAR(1000),
    source_ref VARCHAR(30),
    info TEXT,
    note TEXT,
    extra_data JSON,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_documents_source_ref ON documents(source_ref);

CREATE TABLE IF NOT EXISTS file_objects (
    document_id INTEGER PRIMARY KEY,
    user_id INTEGER NOT NULL,
    mime_type VARCHAR(32) NOT NULL,
    size_bytes BIGINT NOT NULL,
    sha256 CHAR(64) NOT NULL,
    UNIQUE (user_id, sha256),
    FOREIGN KEY (document_id) REFERENCES documents(id)
);

CREATE TABLE IF NOT EXISTS document_links (
    id INT AUTO_INCREMENT PRIMARY KEY,
    status_id INT DEFAULT 1,
    document_ref VARCHAR(30) NOT NULL,
    target_ref VARCHAR(30) NOT NULL,
    link_type VARCHAR(50),
    info VARCHAR(255),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_document_links_document_ref ON document_links(document_ref);
CREATE INDEX IF NOT EXISTS idx_document_links_target_ref ON document_links(target_ref);

CREATE TABLE IF NOT EXISTS countries (
    id INT AUTO_INCREMENT PRIMARY KEY,
    code CHAR(2) NOT NULL UNIQUE,
    name_fi VARCHAR(50) NOT NULL UNIQUE,
    name_en VARCHAR(50) NOT NULL UNIQUE
);

INSERT IGNORE INTO countries (code, name_fi, name_en) VALUES ('FI', 'Suomi', 'Finland');

CREATE TABLE IF NOT EXISTS postal_codes (
    id INT AUTO_INCREMENT PRIMARY KEY,
    country_code CHAR(2) NOT NULL,
    postcode VARCHAR(20) NOT NULL,
    city VARCHAR(100) NOT NULL,
    FOREIGN KEY (country_code) REFERENCES countries(code),
    UNIQUE (country_code, postcode)
);

CREATE TABLE IF NOT EXISTS location_postal_codes (
    location_id INT PRIMARY KEY,
    postal_code_id INT NOT NULL,
    FOREIGN KEY (location_id) REFERENCES locations(id),
    FOREIGN KEY (postal_code_id) REFERENCES postal_codes(id)
);
