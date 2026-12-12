CREATE TABLE IF NOT EXISTS notes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    status_id INTEGER DEFAULT 1,
    note_at TEXT DEFAULT CURRENT_TIMESTAMP,
    title TEXT,
    body TEXT NOT NULL,
    display_context TEXT,
    priority INTEGER DEFAULT 0,
    pinned INTEGER DEFAULT 0,
    visible_from TEXT,
    visible_until TEXT,
    source TEXT,
    tags TEXT,
    extra_data TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS task_lists (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    status_id INTEGER DEFAULT 1,
    name TEXT NOT NULL,
    display_context TEXT,
    sort_order INTEGER DEFAULT 0,
    info TEXT,
    note TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS task_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    status_id INTEGER DEFAULT 1,
    task_list_id INTEGER,
    title TEXT NOT NULL,
    body TEXT,
    due_at TEXT,
    completed_at TEXT,
    sort_order INTEGER DEFAULT 0,
    priority INTEGER DEFAULT 0,
    assigned_name TEXT,
    display_context TEXT,
    tags TEXT,
    extra_data TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);
