-- |==============================================================|
--
-- Run this script with a privileged user (e.g. root or admin).
-- Script include other database tables
--
-- |==============================================================|

USE `observations`;
SET default_storage_engine=InnoDB;

CREATE TABLE IF NOT EXISTS oppor_draw_games (
    id INT AUTO_INCREMENT PRIMARY KEY,
    status_id INT DEFAULT 1,
    code VARCHAR(50) NOT NULL UNIQUE,
    name VARCHAR(150) NOT NULL,
    default_main_rows INT,
    default_second_rows INT,
    default_shares DECIMAL(10,3),
    info TEXT,
    note TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS oppor_draw_tickets (
    id INT AUTO_INCREMENT PRIMARY KEY,
    status_id INT DEFAULT 1,
    location_id INT,
    game_id INT NOT NULL,
    purchased_at DATETIME,
    barcode VARCHAR(100),
    ticket_code VARCHAR(100),
    draw_date DATE,
    price DECIMAL(10,2),
    main_rows INT,
    second_rows INT,
    shares DECIMAL(10,3),
    reward DECIMAL(10,2),
    info TEXT,
    note TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (game_id) REFERENCES oppor_draw_games(id)
);

CREATE INDEX IF NOT EXISTS idx_oppor_draw_tickets_game ON oppor_draw_tickets(game_id);
CREATE INDEX IF NOT EXISTS idx_oppor_draw_tickets_draw_date ON oppor_draw_tickets(draw_date);
CREATE INDEX IF NOT EXISTS idx_oppor_draw_tickets_barcode ON oppor_draw_tickets(barcode);

CREATE TABLE IF NOT EXISTS oppor_draw_ticket_events (
    id INT AUTO_INCREMENT PRIMARY KEY,
    status_id INT DEFAULT 1,
    ticket_id INT NOT NULL,
    event_type VARCHAR(50) NOT NULL,
    event_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    amount DECIMAL(10,2),
    info TEXT,
    note TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (ticket_id) REFERENCES oppor_draw_tickets(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_oppor_draw_ticket_events_ticket ON oppor_draw_ticket_events(ticket_id);
CREATE INDEX IF NOT EXISTS idx_oppor_draw_ticket_events_type ON oppor_draw_ticket_events(event_type);
