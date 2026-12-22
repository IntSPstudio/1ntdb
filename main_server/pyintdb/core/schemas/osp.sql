CREATE TABLE IF NOT EXISTS product_groups (id INTEGER PRIMARY KEY, name TEXT);

CREATE TABLE IF NOT EXISTS product_subgroups (
    id INTEGER,
    group_id INTEGER,
    name TEXT,
    PRIMARY KEY (id, group_id)
);

CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    status_id INTEGER DEFAULT 1,
    name TEXT NOT NULL,
    group_id INTEGER,
    subgroup_id INTEGER,
    item_id INTEGER,
    code TEXT UNIQUE,
    version TEXT,
    info TEXT,
    note TEXT,
    startdate TEXT DEFAULT CURRENT_TIMESTAMP,
    created TEXT DEFAULT CURRENT_TIMESTAMP,
    updated TEXT DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (group_id, subgroup_id, item_id)
);

CREATE TABLE IF NOT EXISTS releases (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    status_id INTEGER DEFAULT 1,
    publisher TEXT,
    name TEXT,
    reference_id INTEGER NOT NULL,
    version TEXT,
    pub_type TEXT DEFAULT 'global',
    pub_target TEXT,
    pub_id TEXT UNIQUE,
    info TEXT,
    published TEXT DEFAULT CURRENT_TIMESTAMP,
    created TEXT DEFAULT CURRENT_TIMESTAMP,
    updated TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS version_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    reference_id INTEGER NOT NULL,
    reference_name TEXT,
    version TEXT,
    info TEXT,
    change_reason TEXT,
    event_at TEXT,
    created TEXT DEFAULT CURRENT_TIMESTAMP,
    updated TEXT DEFAULT CURRENT_TIMESTAMP
);
