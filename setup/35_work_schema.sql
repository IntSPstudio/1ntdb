-- |==============================================================|
--
-- Run this script with a privileged user (e.g. root or admin).
-- Script include work related tables
--
-- |==============================================================|

USE `work`;
SET default_storage_engine=InnoDB;

CREATE TABLE IF NOT EXISTS journal_entries (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT,
    context_ref VARCHAR(30),
    detail_ref VARCHAR(30),
    status_id INT DEFAULT 1,
    entry_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    title VARCHAR(255),
    body TEXT NOT NULL,
    project_ref VARCHAR(30),
    target_ref VARCHAR(30),
    source VARCHAR(50),
    tags JSON,
    extra_data JSON,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);


ALTER TABLE journal_entries
    ADD COLUMN IF NOT EXISTS user_id INT,
    ADD COLUMN IF NOT EXISTS context_ref VARCHAR(30),
    ADD COLUMN IF NOT EXISTS detail_ref VARCHAR(30);
CREATE INDEX IF NOT EXISTS idx_journal_owner ON journal_entries(user_id, id);
CREATE INDEX IF NOT EXISTS idx_journal_entries_entry_at ON journal_entries(entry_at);
CREATE INDEX IF NOT EXISTS idx_journal_entries_project_ref ON journal_entries(project_ref);
CREATE INDEX IF NOT EXISTS idx_journal_entries_target_ref ON journal_entries(target_ref);

CREATE TABLE IF NOT EXISTS task_groups (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    system_name VARCHAR(50) NOT NULL,
    display_name VARCHAR(50) NOT NULL,
    show_on_home BOOLEAN NOT NULL DEFAULT FALSE,
    status_id INT NOT NULL DEFAULT 1,
    default_for_user INT UNIQUE,
    UNIQUE KEY uq_task_groups_owner_name (user_id, system_name),
    UNIQUE KEY uq_task_groups_id_owner (id, user_id),
    CONSTRAINT chk_task_groups_default_owner CHECK (
        default_for_user IS NULL OR (default_for_user = user_id AND status_id = 1)
    )
);

ALTER TABLE task_groups ADD COLUMN IF NOT EXISTS show_on_home BOOLEAN NOT NULL DEFAULT FALSE;

CREATE TABLE IF NOT EXISTS tasks (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    group_id INT NOT NULL,
    body MEDIUMTEXT NOT NULL,
    is_done BOOLEAN NOT NULL DEFAULT FALSE,
    created_at DATETIME NOT NULL,
    legacy_created VARCHAR(80),
    legacy_key CHAR(64),
    UNIQUE KEY uq_tasks_owner_legacy_key (user_id, legacy_key),
    INDEX idx_tasks_group_order (group_id, user_id, created_at),
    CONSTRAINT fk_tasks_group_owner FOREIGN KEY (group_id, user_id)
        REFERENCES task_groups (id, user_id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS note_books (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    status_id INT NOT NULL DEFAULT 1,
    show_in_search BOOLEAN NOT NULL DEFAULT TRUE,
    name VARCHAR(120) NOT NULL,
    description VARCHAR(255),
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_note_books_id_user (id, user_id),
    INDEX idx_note_books_user_status_name (user_id, status_id, name)
);
ALTER TABLE note_books ADD COLUMN IF NOT EXISTS show_in_search BOOLEAN NOT NULL DEFAULT TRUE;

CREATE TABLE IF NOT EXISTS note_pages (
    id INT AUTO_INCREMENT PRIMARY KEY,
    book_id INT NOT NULL,
    user_id INT NOT NULL,
    status_id INT NOT NULL DEFAULT 1,
    page_type VARCHAR(8) NOT NULL,
    title VARCHAR(255) NOT NULL,
    content LONGTEXT,
    project_ref VARCHAR(30),
    sort_order INT NOT NULL DEFAULT 0,
    is_pinned BOOLEAN NOT NULL DEFAULT FALSE,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_note_pages_id_type (id, page_type),
    INDEX idx_note_pages_book_order (book_id, user_id, status_id, is_pinned, sort_order),
    INDEX idx_note_pages_user_project (user_id, project_ref),
    CONSTRAINT fk_note_pages_book_owner FOREIGN KEY (book_id, user_id)
        REFERENCES note_books (id, user_id) ON DELETE RESTRICT,
    CONSTRAINT chk_note_pages_type_content CHECK (
        (page_type = 'markdown' AND content IS NOT NULL)
        OR (page_type = 'sheet' AND content IS NULL)
    )
);


CREATE TABLE IF NOT EXISTS sheet_columns (
    id INT AUTO_INCREMENT PRIMARY KEY,
    sheet_id INT NOT NULL,
    page_type VARCHAR(8) NOT NULL DEFAULT 'sheet',
    col_key VARCHAR(50) NOT NULL,
    name VARCHAR(100) NOT NULL,
    data_type VARCHAR(8) NOT NULL DEFAULT 'text',
    formula_expr VARCHAR(255),
    sort_order INT NOT NULL DEFAULT 0,
    UNIQUE KEY uq_sheet_columns_key (sheet_id, col_key),
    INDEX idx_sheet_columns_sheet_order (sheet_id, page_type, sort_order),
    CONSTRAINT fk_sheet_columns_page FOREIGN KEY (sheet_id, page_type)
        REFERENCES note_pages (id, page_type) ON DELETE CASCADE,
    CONSTRAINT chk_sheet_columns_page_type CHECK (page_type = 'sheet'),
    CONSTRAINT chk_sheet_columns_formula CHECK (
        (data_type = 'formula' AND formula_expr IS NOT NULL AND LENGTH(TRIM(formula_expr)) > 0)
        OR (data_type IN ('text', 'number', 'date', 'checkbox') AND formula_expr IS NULL)
    )
);

CREATE TABLE IF NOT EXISTS sheet_rows (
    id INT AUTO_INCREMENT PRIMARY KEY,
    sheet_id INT NOT NULL,
    page_type VARCHAR(8) NOT NULL DEFAULT 'sheet',
    row_order INT NOT NULL DEFAULT 0,
    cells JSON NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_sheet_rows_sheet_order (sheet_id, page_type, row_order),
    CONSTRAINT fk_sheet_rows_page FOREIGN KEY (sheet_id, page_type)
        REFERENCES note_pages (id, page_type) ON DELETE CASCADE,
    CONSTRAINT chk_sheet_rows_page_type CHECK (page_type = 'sheet'),
    CONSTRAINT chk_sheet_rows_cells_object CHECK (JSON_TYPE(cells) = 'OBJECT')
);

CREATE TABLE IF NOT EXISTS project_groups (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    status_id INT NOT NULL DEFAULT 1,
    description VARCHAR(500),
    sort_order INT NOT NULL DEFAULT 0,
    name VARCHAR(150) NOT NULL,
    UNIQUE (user_id, name),
    UNIQUE (id, user_id)
);

CREATE TABLE IF NOT EXISTS project_classes (
    id INT AUTO_INCREMENT PRIMARY KEY,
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
    id INT AUTO_INCREMENT PRIMARY KEY,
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


CREATE TABLE IF NOT EXISTS timtra_revisions (
    user_id INT PRIMARY KEY,
    revision BIGINT NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS time_sessions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    started_at DATETIME(6) NOT NULL,
    ended_at DATETIME(6),
    open_owner INT GENERATED ALWAYS AS (CASE WHEN ended_at IS NULL THEN user_id END) STORED,
    UNIQUE (open_owner),
    UNIQUE (id, user_id),
    CHECK (ended_at IS NULL OR ended_at >= started_at)
);

CREATE TABLE IF NOT EXISTS time_entries (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    session_id INT NOT NULL,
    project_id INT NOT NULL,
    started_at DATETIME(6) NOT NULL,
    ended_at DATETIME(6),
    open_owner INT GENERATED ALWAYS AS (CASE WHEN ended_at IS NULL THEN user_id END) STORED,
    UNIQUE (open_owner),
    UNIQUE (id, user_id, session_id, project_id),
    FOREIGN KEY (session_id, user_id) REFERENCES time_sessions (id, user_id),
    FOREIGN KEY (project_id, user_id) REFERENCES projects (id, user_id),
    CHECK (ended_at IS NULL OR ended_at >= started_at)
);

CREATE TABLE IF NOT EXISTS time_events (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    session_id INT NOT NULL,
    time_entry_id INT NOT NULL,
    project_id INT NOT NULL,
    event_at DATETIME(6) NOT NULL,
    info TEXT NOT NULL,
    FOREIGN KEY (time_entry_id, user_id, session_id, project_id)
        REFERENCES time_entries (id, user_id, session_id, project_id)
);

CREATE INDEX IF NOT EXISTS idx_sessions_user ON time_sessions(user_id, id);
CREATE INDEX IF NOT EXISTS idx_entries_user ON time_entries(user_id, id);
CREATE INDEX IF NOT EXISTS idx_entries_project ON time_entries(user_id, project_id, id);
CREATE INDEX IF NOT EXISTS idx_events_user ON time_events(user_id, id);

ALTER TABLE projects
    ADD COLUMN IF NOT EXISTS start_time TIME,
    ADD COLUMN IF NOT EXISTS completed_time TIME,
    ADD COLUMN IF NOT EXISTS expected_completion_time TIME,
    ADD COLUMN IF NOT EXISTS closes_time TIME;

ALTER TABLE project_groups ADD COLUMN IF NOT EXISTS status_id INT NOT NULL DEFAULT 1;
ALTER TABLE project_classes ADD COLUMN IF NOT EXISTS status_id INT NOT NULL DEFAULT 1;

ALTER TABLE project_groups
    ADD COLUMN IF NOT EXISTS description VARCHAR(500),
    ADD COLUMN IF NOT EXISTS sort_order INT NOT NULL DEFAULT 0;

ALTER TABLE project_classes
    ADD COLUMN IF NOT EXISTS description VARCHAR(500),
    ADD COLUMN IF NOT EXISTS sort_order INT NOT NULL DEFAULT 0;
