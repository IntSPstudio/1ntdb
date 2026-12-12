CREATE TABLE IF NOT EXISTS oppor_draw_games (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    status_id INTEGER DEFAULT 1,
    code TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    default_main_rows INTEGER,
    default_second_rows INTEGER,
    default_shares REAL,
    info TEXT,
    note TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS oppor_draw_tickets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    status_id INTEGER DEFAULT 1,
    location_id INTEGER,
    game_id INTEGER NOT NULL,
    purchased_at TEXT,
    barcode TEXT,
    ticket_code TEXT,
    draw_date TEXT,
    price REAL,
    main_rows INTEGER,
    second_rows INTEGER,
    shares REAL,
    reward REAL,
    info TEXT,
    note TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS oppor_draw_ticket_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    status_id INTEGER DEFAULT 1,
    ticket_id INTEGER NOT NULL,
    event_type TEXT NOT NULL,
    event_at TEXT DEFAULT CURRENT_TIMESTAMP,
    amount REAL,
    info TEXT,
    note TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);
