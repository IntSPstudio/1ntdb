-- |==============================================================|
--
-- Run this script with a privileged user (e.g. root or admin).
-- Script include finance database tables
--
-- |==============================================================|

USE `finance`;
SET default_storage_engine=InnoDB;

CREATE TABLE IF NOT EXISTS accounts (
    id INTEGER PRIMARY KEY AUTO_INCREMENT,
    user_id INTEGER NOT NULL,
    status_id INTEGER DEFAULT 1,
    name VARCHAR(160) NOT NULL,
    account_type VARCHAR(60),
    currency CHAR(3) DEFAULT 'EUR',
    info TEXT,
    note TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS payment_cards (
    id INTEGER PRIMARY KEY AUTO_INCREMENT,
    user_id INTEGER NOT NULL,
    status_id INTEGER NOT NULL DEFAULT 1,
    name VARCHAR(160) NOT NULL,
    card_type VARCHAR(16) NOT NULL CHECK (card_type IN ('debit','credit')),
    last_four CHAR(4),
    account_id INTEGER NOT NULL,
    FOREIGN KEY (account_id) REFERENCES accounts(id)
);
CREATE INDEX IF NOT EXISTS idx_cards_owner ON payment_cards(user_id, account_id);

CREATE TABLE IF NOT EXISTS transaction_class_defaults (
    class_code INTEGER PRIMARY KEY,
    group_name VARCHAR(80) NOT NULL,
    name VARCHAR(160) NOT NULL,
    info TEXT
);

INSERT INTO transaction_class_defaults (class_code, group_name, name, info) VALUES
(1, 'System', 'Reserve', NULL),
(2, 'System', 'Service', NULL),
(3, 'Main', 'Transfers between own accounts', 'Record the amount moved from one account to another'),
(4, 'Main', 'Primary payments', 'Rent, phone plan'),
(5, 'Main', 'Bank transfers to others', 'For example, a payment to an individual'),
(6, 'Main', 'Secondary payments and transfers', 'Deposits, lottery payments'),
(7, 'Main', 'Loans / installments / financing', 'High priority'),
(8, 'Main', 'Loans / installments / financing', 'Other'),
(10, 'Service', 'CoFi', 'Expenses'),
(11, 'Service', 'CoFi', 'Calculated income'),
(12, 'Service', 'CoFi', 'Income taken into account'),
(15, 'Service', 'C115', 'Subscription service'),
(52, 'Income', 'Salary', 'Income from regular employment'),
(54, 'Income', 'Pay', 'Income from independent work'),
(58, 'Income', 'Cash', 'Cash received'),
(59, 'Income', 'Cash', 'Cash deposited into an account'),
(61, 'Income', 'Refunds', 'Products and contracts'),
(62, 'Income', 'Bottle deposit refunds', 'Returnable bottles'),
(64, 'Income', 'Loyalty bonus', 'For example, an S Group bonus'),
(70, 'Costs', 'Purchases pending review', 'Review later'),
(71, 'Costs', 'Purchase total', 'Entire receipt'),
(72, 'Costs', 'Retail purchases', 'Everyday goods and other shopping'),
(74, 'Costs', 'Groceries', 'Includes treats'),
(76, 'Costs', 'Dining out', 'Restaurant expenses, with delivery fees classified separately'),
(78, 'Costs', 'Delivery fees', 'Online purchases'),
(81, 'Costs', 'Entertainment', 'Movies, events and similar purchases'),
(86, 'Costs', 'Vehicle refueling / charging', NULL),
(91, 'Costs', 'Credit costs', 'Credit cards'),
(200, 'Masters', 'FiCo group class', NULL),
(510, 'Budget', 'Provisional budget estimate', NULL)
ON DUPLICATE KEY UPDATE class_code = VALUES(class_code);

CREATE TABLE IF NOT EXISTS transaction_classes (
    id INTEGER PRIMARY KEY AUTO_INCREMENT,
    user_id INTEGER NOT NULL,
    status_id INTEGER DEFAULT 1,
    class_code INTEGER,
    group_name VARCHAR(80),
    info TEXT,
    name VARCHAR(160) NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE transaction_classes
    ADD COLUMN IF NOT EXISTS class_code INTEGER,
    ADD COLUMN IF NOT EXISTS group_name VARCHAR(80),
    ADD COLUMN IF NOT EXISTS info TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS uq_transaction_classes_user_code ON transaction_classes (user_id, class_code);

CREATE TABLE IF NOT EXISTS budgets (
    id INTEGER PRIMARY KEY AUTO_INCREMENT,
    user_id INTEGER NOT NULL,
    status_id INTEGER DEFAULT 1,
    name VARCHAR(160) NOT NULL,
    starts_on DATE,
    starts_time TIME,
    ends_on DATE,
    ends_time TIME,
    currency CHAR(3) DEFAULT 'EUR',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE budgets
    ADD COLUMN IF NOT EXISTS starts_time TIME,
    ADD COLUMN IF NOT EXISTS ends_time TIME;

CREATE TABLE IF NOT EXISTS budget_categories (
    id INTEGER PRIMARY KEY AUTO_INCREMENT,
    user_id INTEGER NOT NULL,
    status_id INTEGER DEFAULT 1,
    name VARCHAR(160) NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS budget_allocations (
    id INTEGER PRIMARY KEY AUTO_INCREMENT,
    user_id INTEGER NOT NULL,
    status_id INTEGER DEFAULT 1,
    budget_id INTEGER NOT NULL,
    category_id INTEGER NOT NULL,
    amount_minor BIGINT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (budget_id) REFERENCES budgets(id),
    FOREIGN KEY (category_id) REFERENCES budget_categories(id)
);

CREATE TABLE IF NOT EXISTS recurring_payments (
    id INTEGER PRIMARY KEY AUTO_INCREMENT,
    user_id INTEGER NOT NULL,
    status_id INTEGER DEFAULT 1,
    title VARCHAR(255) NOT NULL,
    account_id INTEGER,
    amount_minor BIGINT NOT NULL,
    currency CHAR(3) DEFAULT 'EUR',
    next_due_on DATE,
    next_due_time TIME,
    schedule_note TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (account_id) REFERENCES accounts(id)
);

ALTER TABLE recurring_payments
    ADD COLUMN IF NOT EXISTS next_due_time TIME;

CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTO_INCREMENT,
    user_id INTEGER NOT NULL,
    status_id INTEGER DEFAULT 1,
    title VARCHAR(255) NOT NULL,
    counterparty VARCHAR(255),
    order_type VARCHAR(32) CHECK (order_type IN ('online_purchase', 'pickup_delivery', 'shipped_sale')),
    planned_on DATE,
    planned_time TIME,
    ordered_on DATE,
    ordered_time TIME,
    handling_on DATE,
    handling_time TIME,
    completed_on DATE,
    completed_time TIME,
    arrived_on DATE,
    arrived_time TIME,
    expected_on DATE,
    expected_time TIME,
    note TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE orders
    ADD COLUMN IF NOT EXISTS store_name VARCHAR(255),
    ADD COLUMN IF NOT EXISTS store_address_id INTEGER,
    ADD COLUMN IF NOT EXISTS party_contact_id INTEGER,
    ADD COLUMN IF NOT EXISTS payment_review VARCHAR(16),
    ADD COLUMN IF NOT EXISTS revision INTEGER NOT NULL DEFAULT 1,
    ADD COLUMN IF NOT EXISTS planned_time TIME,
    ADD COLUMN IF NOT EXISTS ordered_time TIME,
    ADD COLUMN IF NOT EXISTS handling_time TIME,
    ADD COLUMN IF NOT EXISTS completed_time TIME,
    ADD COLUMN IF NOT EXISTS arrived_time TIME,
    ADD COLUMN IF NOT EXISTS expected_time TIME;

ALTER TABLE orders
    ADD COLUMN IF NOT EXISTS order_type VARCHAR(32) CHECK (order_type IN ('online_purchase', 'pickup_delivery', 'shipped_sale')),
    ADD COLUMN IF NOT EXISTS planned_on DATE,
    ADD COLUMN IF NOT EXISTS ordered_on DATE,
    ADD COLUMN IF NOT EXISTS handling_on DATE,
    ADD COLUMN IF NOT EXISTS completed_on DATE,
    ADD COLUMN IF NOT EXISTS arrived_on DATE;

CREATE OR REPLACE SQL SECURITY INVOKER VIEW order_timeline AS
SELECT id, user_id, status_id, order_type, title, counterparty, note,
       COALESCE(planned_on, DATE(created_at)) AS pv1,
       ordered_on AS pv2,
       handling_on AS pv3,
       completed_on AS pv4,
       CASE WHEN order_type = 'shipped_sale' THEN arrived_on ELSE expected_on END AS pv5,
       CASE WHEN planned_on IS NULL THEN TIME(created_at) ELSE planned_time END AS pv1_time,
       ordered_time AS pv2_time,
       handling_time AS pv3_time,
       completed_time AS pv4_time,
       CASE WHEN order_type = 'shipped_sale' THEN arrived_time ELSE expected_time END AS pv5_time
FROM orders;

CREATE TABLE IF NOT EXISTS order_items (
    id INTEGER PRIMARY KEY AUTO_INCREMENT,
    user_id INTEGER NOT NULL,
    status_id INTEGER DEFAULT 1,
    order_id INTEGER NOT NULL,
    description VARCHAR(255) NOT NULL,
    product_ref VARCHAR(30),
    quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity > 0),
    unit_price_minor BIGINT,
    currency CHAR(3) DEFAULT 'EUR',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (order_id) REFERENCES orders(id)
);

CREATE TABLE IF NOT EXISTS order_tracking (
    id INTEGER PRIMARY KEY AUTO_INCREMENT,
    user_id INTEGER NOT NULL,
    status_id INTEGER DEFAULT 1,
    order_id INTEGER NOT NULL,
    carrier VARCHAR(160),
    tracking_number VARCHAR(160),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (order_id) REFERENCES orders(id)
);

CREATE TABLE IF NOT EXISTS order_events (
    id INTEGER PRIMARY KEY AUTO_INCREMENT,
    user_id INTEGER NOT NULL,
    status_id INTEGER DEFAULT 1,
    order_id INTEGER NOT NULL,
    event_type VARCHAR(60) NOT NULL,
    event_at DATETIME NOT NULL,
    note TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (order_id) REFERENCES orders(id)
);

CREATE TABLE IF NOT EXISTS receipts (
    id INTEGER PRIMARY KEY AUTO_INCREMENT,
    user_id INTEGER NOT NULL,
    status_id INTEGER DEFAULT 1,
    document_ref VARCHAR(30),
    title VARCHAR(255) NOT NULL,
    issued_on DATE,
    issued_time TIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE receipts
    ADD COLUMN IF NOT EXISTS issued_time TIME;

CREATE TABLE IF NOT EXISTS order_documents (
    order_id INTEGER NOT NULL,
    document_id INTEGER NOT NULL,
    PRIMARY KEY (order_id, document_id),
    FOREIGN KEY (order_id) REFERENCES orders(id)
);

CREATE TABLE IF NOT EXISTS receipt_documents (
    receipt_id INTEGER NOT NULL,
    document_id INTEGER NOT NULL,
    PRIMARY KEY (receipt_id, document_id),
    FOREIGN KEY (receipt_id) REFERENCES receipts(id)
);

CREATE TABLE IF NOT EXISTS flow (
    id INTEGER PRIMARY KEY AUTO_INCREMENT,
    user_id INTEGER NOT NULL,
    status_id INTEGER DEFAULT 1,
    account_id INTEGER,
    event_at DATETIME,
    amount DECIMAL(19,4),
    currency CHAR(3) DEFAULT 'EUR',
    title VARCHAR(255),
    info TEXT,
    note TEXT,
    event_type VARCHAR(32),
    amount_minor BIGINT,
    destination_account_id INTEGER,
    target_contact_id INTEGER,
    -- Target ID: public reference of the contact in main.contacts.
    target_ref VARCHAR(30),
    target_name VARCHAR(255),
    -- From: person, organization or bank sending the payment.
    source_name VARCHAR(255),
    -- Where: person, organization or bank receiving the payment.
    destination_name VARCHAR(255),
    -- DC: public reference of the subject, e.g. the vehicle being refueled.
    related_ref VARCHAR(30),
    -- Group: public reference of the project in work.projects.
    group_ref VARCHAR(30),
    class_id INTEGER,
    -- Budget: local foreign key to finance.budgets.
    budget_id INTEGER,
    recurring_payment_id INTEGER,
    order_id INTEGER,
    receipt_id INTEGER,
    planned_on DATE,
    planned_time TIME,
    paid_on DATE,
    paid_time TIME,
    due_on DATE,
    due_time TIME,
    sort_on DATE,
    sort_time TIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (account_id) REFERENCES accounts(id),
    FOREIGN KEY (destination_account_id) REFERENCES accounts(id),
    FOREIGN KEY (class_id) REFERENCES transaction_classes(id),
    FOREIGN KEY (budget_id) REFERENCES budgets(id),
    FOREIGN KEY (recurring_payment_id) REFERENCES recurring_payments(id),
    FOREIGN KEY (order_id) REFERENCES orders(id),
    FOREIGN KEY (receipt_id) REFERENCES receipts(id)
);

ALTER TABLE flow
    ADD COLUMN IF NOT EXISTS planned_time TIME,
    ADD COLUMN IF NOT EXISTS paid_time TIME,
    ADD COLUMN IF NOT EXISTS due_time TIME,
    ADD COLUMN IF NOT EXISTS sort_time TIME;

CREATE TABLE IF NOT EXISTS expenses (
    id INTEGER PRIMARY KEY AUTO_INCREMENT,
    user_id INTEGER NOT NULL,
    revision INTEGER NOT NULL DEFAULT 1,
    flow_id INTEGER UNIQUE,
    kind VARCHAR(32) NOT NULL,
    title VARCHAR(255),
    paid_on DATE NOT NULL,
    paid_time VARCHAR(5),
    amount_minor BIGINT NOT NULL CHECK (amount_minor > 0),
    currency CHAR(3) NOT NULL,
    charged_minor BIGINT,
    tip_minor BIGINT,
    persons INTEGER,
    activity VARCHAR(255),
    venue VARCHAR(255),
    address_id INTEGER,
    payment_method VARCHAR(40),
    card_id INTEGER,
    account_id INTEGER,
    class_id INTEGER,
    budget_id INTEGER,
    project_id INTEGER,
    receipt_id INTEGER,
    note TEXT,
    FOREIGN KEY (flow_id) REFERENCES flow(id)
);
CREATE INDEX IF NOT EXISTS idx_expenses_owner ON expenses(user_id, paid_on, id);
ALTER TABLE expenses ADD COLUMN IF NOT EXISTS card_id INTEGER;

CREATE TABLE IF NOT EXISTS refueling_expenses (
    expense_id INTEGER PRIMARY KEY,
    fuel_id INTEGER NOT NULL UNIQUE,
    vehicle_ref VARCHAR(30),
    fueled_at_utc DATETIME NOT NULL,
    FOREIGN KEY (expense_id) REFERENCES expenses(id)
);

CREATE TABLE IF NOT EXISTS expense_items (
    id INTEGER PRIMARY KEY AUTO_INCREMENT,
    expense_id INTEGER NOT NULL,
    description VARCHAR(255) NOT NULL,
    product_id INTEGER,
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    unit_price_minor BIGINT,
    FOREIGN KEY (expense_id) REFERENCES expenses(id)
);
CREATE INDEX IF NOT EXISTS idx_expense_items ON expense_items(expense_id, id);

CREATE INDEX IF NOT EXISTS idx_order_tracking_lookup
    ON order_tracking (order_id, user_id, status_id, id);
CREATE INDEX IF NOT EXISTS idx_order_progress_lookup
    ON order_events (order_id, user_id, event_type, status_id, event_at, id);

CREATE OR REPLACE SQL SECURITY INVOKER VIEW order_overview AS
SELECT o.*, t.carrier, t.tracking_number,
       e.note AS progress_note, e.event_at AS progress_at
FROM order_timeline o
LEFT JOIN order_tracking t ON t.id = (
    SELECT tr.id FROM order_tracking tr
    WHERE tr.order_id = o.id AND tr.user_id = o.user_id AND tr.status_id = 1
    ORDER BY tr.id DESC LIMIT 1
)
LEFT JOIN order_events e ON e.id = (
    SELECT ev.id FROM order_events ev
    WHERE ev.order_id = o.id AND ev.user_id = o.user_id
      AND ev.status_id = 1 AND ev.event_type = 'progress'
    ORDER BY ev.event_at DESC, ev.id DESC LIMIT 1
);

ALTER TABLE flow ADD COLUMN IF NOT EXISTS target_contact_id INTEGER;
