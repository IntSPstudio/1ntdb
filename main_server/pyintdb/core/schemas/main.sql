CREATE TABLE IF NOT EXISTS location_types (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    display_name TEXT,
    builtin_key TEXT,
    status_id INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS location_groups (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    display_name TEXT,
    builtin_key TEXT
);

CREATE TABLE IF NOT EXISTS locations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    status_id INTEGER DEFAULT 1,
    show_in_search INTEGER NOT NULL DEFAULT 1 CHECK (show_in_search IN (0, 1)),
    name TEXT NOT NULL,
    type_id INTEGER,
    group_id INTEGER,
    address1 TEXT,
    address2 TEXT,
    city TEXT,
    postcode TEXT,
    country TEXT,
    country_code TEXT,
    lat REAL,
    lon REAL,
    info TEXT,
    extra_data TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS location_group_memberships (
    location_id INTEGER NOT NULL REFERENCES locations(id),
    group_id INTEGER NOT NULL REFERENCES location_groups(id),
    status_id INTEGER NOT NULL DEFAULT 1,
    PRIMARY KEY (location_id, group_id)
);

CREATE TABLE IF NOT EXISTS contacts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    status_id INTEGER NOT NULL DEFAULT 1,
    show_in_search INTEGER NOT NULL DEFAULT 1 CHECK (show_in_search IN (0, 1)),
    kind VARCHAR(20) CHECK (kind IN ('person','organization')),
    user_id INTEGER NOT NULL,
    type_id INTEGER REFERENCES location_types(id),
    name TEXT NOT NULL,
    email TEXT,
    phone TEXT,
    note TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_contacts_user_name ON contacts(user_id, name);

CREATE TABLE IF NOT EXISTS contact_persons (
    contact_id INTEGER PRIMARY KEY,
    given_names TEXT,
    call_name TEXT,
    surname TEXT,
    nickname TEXT,
    birth_surname TEXT,
    former_names TEXT,
    birth_date TEXT,
    birthplace TEXT,
    name_day TEXT,
    death_date DATE,
    native_language TEXT,
    hobbies TEXT,
    occupations TEXT,
    FOREIGN KEY (contact_id) REFERENCES contacts(id)
);

CREATE TABLE IF NOT EXISTS contact_organizations (
    contact_id INTEGER PRIMARY KEY,
    legal_name TEXT,
    organization_type TEXT,
    trading_names TEXT,
    business_id TEXT,
    website TEXT,
    iban TEXT,
    customer_reference TEXT,
    FOREIGN KEY (contact_id) REFERENCES contacts(id)
);

CREATE TABLE IF NOT EXISTS contact_context (
    contact_id INTEGER PRIMARY KEY,
    preferred_channel TEXT,
    communication_language TEXT,
    roles TEXT,
    first_meeting TEXT,
    first_met_on DATE,
    contact_frequency TEXT,
    last_contact_on DATE,
    FOREIGN KEY (contact_id) REFERENCES contacts(id)
);

CREATE TABLE IF NOT EXISTS contact_channels (
    contact_id INTEGER NOT NULL,
    position_index INTEGER NOT NULL,
    kind TEXT NOT NULL,
    label TEXT,
    value TEXT NOT NULL,
    PRIMARY KEY (contact_id, position_index),
    FOREIGN KEY (contact_id) REFERENCES contacts(id)
);

CREATE TABLE IF NOT EXISTS contact_addresses (
    contact_id INTEGER NOT NULL,
    position_index INTEGER NOT NULL,
    location_id INTEGER NOT NULL,
    label TEXT,
    starts_on DATE,
    ends_on DATE,
    PRIMARY KEY (contact_id, position_index),
    FOREIGN KEY (contact_id) REFERENCES contacts(id),
    FOREIGN KEY (location_id) REFERENCES locations(id)
);

CREATE TABLE IF NOT EXISTS contact_relations (
    contact_id INTEGER NOT NULL,
    position_index INTEGER NOT NULL,
    related_id INTEGER NOT NULL,
    kind TEXT NOT NULL,
    label TEXT,
    starts_on DATE,
    ends_on DATE,
    PRIMARY KEY (contact_id, position_index),
    FOREIGN KEY (contact_id) REFERENCES contacts(id),
    FOREIGN KEY (related_id) REFERENCES contacts(id)
);

CREATE TABLE IF NOT EXISTS documents (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    status_id INTEGER DEFAULT 1,
    title TEXT NOT NULL,
    document_type TEXT,
    file_path TEXT,
    source_ref TEXT,
    info TEXT,
    note TEXT,
    extra_data TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);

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
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    status_id INTEGER DEFAULT 1,
    document_ref TEXT NOT NULL,
    target_ref TEXT NOT NULL,
    link_type TEXT,
    info TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS countries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code CHAR(2) NOT NULL UNIQUE,
    name_fi VARCHAR(50) NOT NULL UNIQUE,
    name_en VARCHAR(50) NOT NULL UNIQUE
);

INSERT OR IGNORE INTO countries (code, name_fi, name_en) VALUES ('FI', 'Suomi', 'Finland');

CREATE TABLE IF NOT EXISTS postal_codes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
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
