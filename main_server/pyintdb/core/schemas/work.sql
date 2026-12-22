CREATE TABLE IF NOT EXISTS journal_entries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    context_ref TEXT,
    detail_ref TEXT,
    status_id INTEGER DEFAULT 1,
    entry_at TEXT DEFAULT CURRENT_TIMESTAMP,
    title TEXT,
    body TEXT NOT NULL,
    project_ref TEXT,
    target_ref TEXT,
    source TEXT,
    tags TEXT,
    extra_data TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS task_groups (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    system_name TEXT NOT NULL,
    display_name TEXT NOT NULL,
    status_id INTEGER NOT NULL DEFAULT 1,
    default_for_user INTEGER UNIQUE,
    UNIQUE (user_id, system_name),
    UNIQUE (id, user_id),
    CHECK (default_for_user IS NULL OR (default_for_user = user_id AND status_id = 1))
);

CREATE TABLE IF NOT EXISTS tasks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    group_id INTEGER NOT NULL,
    body TEXT NOT NULL,
    is_done INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    legacy_created TEXT,
    legacy_key TEXT,
    UNIQUE (user_id, legacy_key),
    FOREIGN KEY (group_id, user_id) REFERENCES task_groups (id, user_id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_tasks_group_order ON tasks (group_id, user_id, created_at);

CREATE TABLE IF NOT EXISTS note_books (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    status_id INTEGER NOT NULL DEFAULT 1,
    show_in_search INTEGER NOT NULL DEFAULT 1 CHECK (show_in_search IN (0, 1)),
    name TEXT NOT NULL,
    description TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_note_books_user_status_name ON note_books (user_id, status_id, name);

CREATE TABLE IF NOT EXISTS note_pages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    book_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    status_id INTEGER NOT NULL DEFAULT 1,
    page_type TEXT NOT NULL,
    title TEXT NOT NULL,
    content TEXT,
    project_ref TEXT,
    sort_order INTEGER NOT NULL DEFAULT 0,
    is_pinned INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (id, page_type),
    FOREIGN KEY (book_id, user_id) REFERENCES note_books (id, user_id) ON DELETE RESTRICT,
    CHECK (
        (page_type = 'markdown' AND content IS NOT NULL)
        OR (page_type = 'sheet' AND content IS NULL)
    )
);

CREATE INDEX IF NOT EXISTS idx_note_pages_book_order
ON note_pages (book_id, user_id, status_id, is_pinned, sort_order);

CREATE INDEX IF NOT EXISTS idx_note_pages_user_project ON note_pages (user_id, project_ref);

CREATE TABLE IF NOT EXISTS sheet_columns (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    sheet_id INTEGER NOT NULL,
    page_type TEXT NOT NULL DEFAULT 'sheet' CHECK (page_type = 'sheet'),
    col_key TEXT NOT NULL,
    name TEXT NOT NULL,
    data_type TEXT NOT NULL DEFAULT 'text',
    formula_expr TEXT,
    sort_order INTEGER NOT NULL DEFAULT 0,
    UNIQUE (sheet_id, col_key),
    FOREIGN KEY (sheet_id, page_type) REFERENCES note_pages (id, page_type) ON DELETE CASCADE,
    CHECK (
        (data_type = 'formula' AND formula_expr IS NOT NULL AND LENGTH(TRIM(formula_expr)) > 0)
        OR (data_type IN ('text', 'number', 'date', 'checkbox') AND formula_expr IS NULL)
    )
);

CREATE INDEX IF NOT EXISTS idx_sheet_columns_sheet_order
ON sheet_columns (sheet_id, page_type, sort_order);

CREATE TABLE IF NOT EXISTS sheet_rows (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    sheet_id INTEGER NOT NULL,
    page_type TEXT NOT NULL DEFAULT 'sheet' CHECK (page_type = 'sheet'),
    row_order INTEGER NOT NULL DEFAULT 0,
    cells TEXT NOT NULL CHECK (json_type(cells) = 'object'),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (sheet_id, page_type) REFERENCES note_pages (id, page_type) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_sheet_rows_sheet_order ON sheet_rows (sheet_id, page_type, row_order);

CREATE TABLE IF NOT EXISTS project_groups (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INT NOT NULL,
    status_id INT NOT NULL DEFAULT 1,
    description VARCHAR(500),
    sort_order INT NOT NULL DEFAULT 0,
    name VARCHAR(150) NOT NULL,
    UNIQUE (user_id, name),
    UNIQUE (id, user_id)
);

CREATE TABLE IF NOT EXISTS project_classes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INT NOT NULL,
    status_id INT NOT NULL DEFAULT 1,
    group_id INT NOT NULL,
    description VARCHAR(500),
    sort_order INT NOT NULL DEFAULT 0,
    name VARCHAR(150) NOT NULL,
    UNIQUE (group_id, name),
    UNIQUE (id, group_id, user_id),
    FOREIGN KEY (group_id, user_id) REFERENCES project_groups (id, user_id)
);

CREATE TABLE IF NOT EXISTS projects (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INT NOT NULL,
    status_id INT NOT NULL DEFAULT 1,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    start_date DATE,
    start_time TIME,
    is_long_term BOOLEAN NOT NULL DEFAULT FALSE CHECK (is_long_term IN (0, 1)),
    group_id INT,
    class_id INT,
    parent_project_id INT,
    title VARCHAR(255) NOT NULL,
    client_ref VARCHAR(30),
    location VARCHAR(255),
    info TEXT,
    completed_on DATE,
    completed_time TIME,
    expected_completion_on DATE,
    expected_completion_time TIME,
    closes_on DATE,
    closes_time TIME,
    visible_in_timtra BOOLEAN NOT NULL DEFAULT FALSE CHECK (visible_in_timtra IN (0, 1)),
    UNIQUE (id, user_id),
    CHECK (class_id IS NULL OR group_id IS NOT NULL),
    FOREIGN KEY (group_id, user_id) REFERENCES project_groups (id, user_id),
    FOREIGN KEY (class_id, group_id, user_id) REFERENCES project_classes (id, group_id, user_id),
    FOREIGN KEY (parent_project_id, user_id) REFERENCES projects (id, user_id)
);

-- Timtra stores UTC timestamps. The revision serializes commands across devices.
CREATE TABLE IF NOT EXISTS timtra_revisions (
    user_id INT PRIMARY KEY,
    revision BIGINT NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS time_sessions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INT NOT NULL,
    started_at TEXT NOT NULL,
    ended_at TEXT,
    open_owner INT GENERATED ALWAYS AS (CASE WHEN ended_at IS NULL THEN user_id END) STORED,
    UNIQUE (open_owner),
    UNIQUE (id, user_id),
    CHECK (ended_at IS NULL OR ended_at >= started_at)
);

CREATE TABLE IF NOT EXISTS time_entries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INT NOT NULL,
    session_id INT NOT NULL,
    project_id INT NOT NULL,
    started_at TEXT NOT NULL,
    ended_at TEXT,
    open_owner INT GENERATED ALWAYS AS (CASE WHEN ended_at IS NULL THEN user_id END) STORED,
    UNIQUE (open_owner),
    UNIQUE (id, user_id, session_id, project_id),
    FOREIGN KEY (session_id, user_id) REFERENCES time_sessions (id, user_id),
    FOREIGN KEY (project_id, user_id) REFERENCES projects (id, user_id),
    CHECK (ended_at IS NULL OR ended_at >= started_at)
);

CREATE TABLE IF NOT EXISTS time_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INT NOT NULL,
    session_id INT NOT NULL,
    time_entry_id INT NOT NULL,
    project_id INT NOT NULL,
    event_at TEXT NOT NULL,
    info TEXT NOT NULL,
    FOREIGN KEY (time_entry_id, user_id, session_id, project_id)
        REFERENCES time_entries (id, user_id, session_id, project_id)
);

CREATE INDEX IF NOT EXISTS idx_sessions_user ON time_sessions(user_id, id);
CREATE INDEX IF NOT EXISTS idx_entries_user ON time_entries(user_id, id);
CREATE INDEX IF NOT EXISTS idx_entries_project ON time_entries(user_id, project_id, id);
CREATE INDEX IF NOT EXISTS idx_events_user ON time_events(user_id, id);
