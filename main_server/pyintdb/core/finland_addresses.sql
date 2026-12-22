CREATE TABLE addresses (
    address_key TEXT NOT NULL,
    street TEXT NOT NULL,
    house TEXT NOT NULL,
    postcode TEXT NOT NULL,
    city TEXT NOT NULL,
    lat REAL NOT NULL CHECK (lat BETWEEN -90 AND 90),
    lon REAL NOT NULL CHECK (lon BETWEEN -180 AND 180),
    source TEXT NOT NULL CHECK (source IN ('node', 'building'))
);
CREATE TABLE metadata (
    name TEXT PRIMARY KEY,
    value TEXT NOT NULL
);
