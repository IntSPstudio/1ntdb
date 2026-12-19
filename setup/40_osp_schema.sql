-- |==============================================================|
--
-- Run this script with a privileged user (e.g. root or admin).
-- Script include custom 05P database tables
--
-- |==============================================================|

USE `osp`;
SET default_storage_engine=InnoDB;

CREATE TABLE IF NOT EXISTS product_groups (
    id INT PRIMARY KEY,
    name VARCHAR(100)
);

CREATE TABLE IF NOT EXISTS product_subgroups (
    id INT,
    group_id INT,
    name VARCHAR(100),
    PRIMARY KEY (id, group_id),
    FOREIGN KEY (group_id) REFERENCES product_groups(id)
);

CREATE TABLE IF NOT EXISTS products (
    id INT AUTO_INCREMENT PRIMARY KEY,
    status_id INT DEFAULT 1,
    name VARCHAR(150) NOT NULL,
    group_id INT,
    subgroup_id INT,
    item_id INT,
    code CHAR(9) AS (
        CONCAT(
            LPAD(group_id, 4, '0'),
            LPAD(subgroup_id, 2, '0'),
            LPAD(item_id, 3, '0')
        )
    ) STORED UNIQUE,
    version VARCHAR(20),
    info TEXT,
    note TEXT,
    startdate DATETIME DEFAULT CURRENT_TIMESTAMP,
    created TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (group_id) REFERENCES product_groups(id),
    FOREIGN KEY (subgroup_id, group_id) REFERENCES product_subgroups(id, group_id),
    UNIQUE (group_id, subgroup_id, item_id)
);

CREATE TABLE IF NOT EXISTS releases (
    id INT AUTO_INCREMENT PRIMARY KEY,
    status_id INT DEFAULT 1,
    publisher VARCHAR(50),
    name VARCHAR(150),
    reference_id INT NOT NULL,
    version VARCHAR(20),
    pub_type VARCHAR(20) DEFAULT 'global',
    pub_target VARCHAR(30),
    pub_id VARCHAR(30) UNIQUE,
    info TEXT,
    published DATETIME DEFAULT CURRENT_TIMESTAMP,
    created TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_product_release FOREIGN KEY (reference_id) REFERENCES products(id)
);

CREATE TABLE IF NOT EXISTS version_history (
    id INT AUTO_INCREMENT PRIMARY KEY,
    reference_id INT NOT NULL,
    reference_name VARCHAR(150),
    version VARCHAR(20),
    info TEXT,
    change_reason VARCHAR(255),
    event_at DATETIME NULL,
    created TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_product_version FOREIGN KEY (reference_id) REFERENCES products(id)
);

ALTER TABLE version_history ADD COLUMN IF NOT EXISTS event_at DATETIME NULL;

CREATE INDEX IF NOT EXISTS idx_product_code ON products(code);
CREATE INDEX IF NOT EXISTS idx_versionhistory_ref ON version_history(reference_id);
CREATE INDEX IF NOT EXISTS idx_releases_ref ON releases(reference_id);
