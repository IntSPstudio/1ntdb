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

ALTER TABLE contacts ADD COLUMN IF NOT EXISTS type_id INT;
ALTER TABLE contacts ADD CONSTRAINT fk_contact_type
    FOREIGN KEY IF NOT EXISTS fk_contact_type (type_id) REFERENCES location_types(id);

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
