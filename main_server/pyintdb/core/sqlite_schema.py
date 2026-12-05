from __future__ import annotations

import sqlite3

from pyintdb.core.system_names import compact_system_name


COMMON_STATUS_SQL = """
CREATE TABLE IF NOT EXISTS statuses (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    info TEXT
);
"""

STATUS_SEED_SQL = """
INSERT INTO statuses (id, name, info) VALUES
(0, 'inactive', 'Not active'),
(1, 'active', 'Default active state'),
(2, 'in_use', 'Currently in use'),
(3, 'on_hold', 'Temporarily paused'),
(4, 'deleted', 'Soft deleted'),
(6, 'expired', 'Expired item'),
(12, 'refund', 'Refunded'),
(13, 'sold', 'Sold'),
(15, 'gifted', 'Given as gift')
ON CONFLICT(id) DO UPDATE SET
    name = excluded.name,
    info = excluded.info;
"""

SCHEMAS: dict[str, list[str]] = {
    "system": [
        COMMON_STATUS_SQL,
        STATUS_SEED_SQL,
        """
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            status_id INTEGER DEFAULT 1,
            username TEXT NOT NULL UNIQUE,
            password_hash TEXT NOT NULL,
            role TEXT DEFAULT 'read',
            info TEXT,
            last_login_at TEXT,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            updated_at TEXT DEFAULT CURRENT_TIMESTAMP
        );
        """,
        """
        CREATE TABLE IF NOT EXISTS user_logins (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            status_id INTEGER DEFAULT 1,
            user_id INTEGER NOT NULL,
            login_time TEXT DEFAULT CURRENT_TIMESTAMP,
            success INTEGER DEFAULT 1,
            ip_address TEXT,
            user_agent TEXT,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id)
        );
        """,
        """
        CREATE TABLE IF NOT EXISTS user_preferences (
            user_id INTEGER PRIMARY KEY,
            theme TEXT NOT NULL DEFAULT 'light',
            timtra_logged_in INTEGER NOT NULL DEFAULT 0,
            ui_scale INTEGER NOT NULL DEFAULT 100,
            time_zone TEXT NOT NULL DEFAULT 'local',
            fleet_consumption_unit TEXT NOT NULL DEFAULT 'l_per_100km',
            fleet_cost_unit TEXT NOT NULL DEFAULT 'cent_per_km',
            updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        );
        """,
        """
        CREATE TABLE IF NOT EXISTS user_profiles (
            user_id INTEGER PRIMARY KEY,
            display_name TEXT NOT NULL DEFAULT '',
            language TEXT NOT NULL DEFAULT 'en',
            contact_id INTEGER,
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        );
        """,
        """
        CREATE TABLE IF NOT EXISTS entity_prefixes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            status_id INTEGER DEFAULT 1,
            prefix TEXT NOT NULL UNIQUE,
            entity_name TEXT NOT NULL,
            database_name TEXT NOT NULL,
            table_name TEXT NOT NULL,
            info TEXT,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
            CHECK (length(prefix) = 4)
        );
        """,
        """
        CREATE TABLE IF NOT EXISTS legacy_references (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            status_id INTEGER DEFAULT 1,
            legacy_prefix TEXT NOT NULL,
            legacy_id TEXT NOT NULL,
            legacy_ref TEXT NOT NULL UNIQUE,
            new_ref TEXT NOT NULL,
            source_system TEXT,
            info TEXT,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
            UNIQUE (new_ref, legacy_ref)
        );
        """,
        """
        CREATE TABLE IF NOT EXISTS links (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            status_id INTEGER DEFAULT 1,
            link_value TEXT NOT NULL UNIQUE,
            target_ref TEXT,
            target_type TEXT,
            action_type TEXT,
            database_name TEXT,
            table_name TEXT,
            target_id INTEGER,
            title TEXT,
            info TEXT,
            extra_data TEXT,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            updated_at TEXT DEFAULT CURRENT_TIMESTAMP
        );
        """,
        "CREATE INDEX IF NOT EXISTS idx_links_target_ref ON links(target_ref);",
        "CREATE INDEX IF NOT EXISTS idx_links_target_type ON links(target_type);",
        """
        CREATE TABLE IF NOT EXISTS extra_field_definitions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            status_id INTEGER DEFAULT 1,
            database_name TEXT NOT NULL,
            table_name TEXT NOT NULL,
            json_field_name TEXT DEFAULT 'extra_data',
            key_name TEXT NOT NULL,
            display_name TEXT,
            data_type TEXT NOT NULL DEFAULT 'text',
            is_required INTEGER DEFAULT 0,
            is_read_only INTEGER DEFAULT 0,
            default_value TEXT,
            allowed_values TEXT,
            info TEXT,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
            UNIQUE (database_name, table_name, json_field_name, key_name)
        );
        """,
        """
        CREATE INDEX IF NOT EXISTS idx_extra_field_definitions_target
            ON extra_field_definitions(database_name, table_name, json_field_name);
        """,
    ],
    "products": [
        """
        CREATE TABLE IF NOT EXISTS brands (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            status_id INTEGER DEFAULT 1,
            name TEXT NOT NULL UNIQUE,
            brand_type TEXT,
            location_ref TEXT,
            info TEXT,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            updated_at TEXT DEFAULT CURRENT_TIMESTAMP
        );
        """,
        "CREATE INDEX IF NOT EXISTS idx_brand_location_ref ON brands(location_ref);",
        """
        CREATE TABLE IF NOT EXISTS categories (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            status_id INTEGER DEFAULT 1,
            code TEXT UNIQUE,
            name TEXT,
            parent_id INTEGER,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (parent_id) REFERENCES categories(id) ON DELETE SET NULL
        );
        """,
        """
        CREATE TABLE IF NOT EXISTS units (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            status_id INTEGER DEFAULT 1,
            name TEXT NOT NULL UNIQUE,
            symbol TEXT,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            updated_at TEXT DEFAULT CURRENT_TIMESTAMP
        );
        """,
        """
        CREATE TABLE IF NOT EXISTS products (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            status_id INTEGER DEFAULT 1,
            name TEXT NOT NULL,
            brand_id INTEGER,
            category_id INTEGER,
            qty_value REAL,
            unit_id INTEGER,
            default_manufacturer_brand_id INTEGER,
            default_budget_ref TEXT,
            made_in TEXT,
            info TEXT,
            note TEXT,
            extra_data TEXT,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (brand_id) REFERENCES brands(id) ON DELETE SET NULL,
            FOREIGN KEY (default_manufacturer_brand_id) REFERENCES brands(id) ON DELETE SET NULL,
            FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL,
            FOREIGN KEY (unit_id) REFERENCES units(id) ON DELETE SET NULL
        );
        """,
        "CREATE INDEX IF NOT EXISTS idx_product_default_budget_ref ON products(default_budget_ref);",
        """
        CREATE TABLE IF NOT EXISTS product_category_links (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            status_id INTEGER DEFAULT 1,
            product_id INTEGER NOT NULL,
            category_id INTEGER NOT NULL,
            relation_type TEXT DEFAULT 'category',
            is_primary INTEGER DEFAULT 0,
            info TEXT,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
            FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE CASCADE,
            UNIQUE (product_id, category_id, relation_type)
        );
        """,
        "CREATE INDEX IF NOT EXISTS idx_product_category_links_product ON product_category_links(product_id);",
        "CREATE INDEX IF NOT EXISTS idx_product_category_links_category ON product_category_links(category_id);",
        """
        CREATE TABLE IF NOT EXISTS product_manufacturers (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            status_id INTEGER DEFAULT 1,
            product_id INTEGER NOT NULL,
            brand_id INTEGER NOT NULL,
            manufacturer_role TEXT DEFAULT 'manufacturer',
            is_default INTEGER DEFAULT 0,
            info TEXT,
            note TEXT,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
            FOREIGN KEY (brand_id) REFERENCES brands(id) ON DELETE CASCADE,
            UNIQUE (product_id, brand_id, manufacturer_role)
        );
        """,
        """
        CREATE TABLE IF NOT EXISTS product_identifiers (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            status_id INTEGER DEFAULT 1,
            product_id INTEGER NOT NULL,
            identifier TEXT NOT NULL,
            type TEXT,
            info TEXT,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
            UNIQUE (identifier, type)
        );
        """,
        """
        CREATE TABLE IF NOT EXISTS product_prices (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            status_id INTEGER DEFAULT 1,
            product_id INTEGER NOT NULL,
            location_ref TEXT,
            price REAL NOT NULL,
            currency TEXT DEFAULT 'EUR',
            quantity_value REAL,
            unit_id INTEGER,
            price_date TEXT DEFAULT CURRENT_TIMESTAMP,
            source_type TEXT,
            source_ref TEXT,
            document_ref TEXT,
            finance_ref TEXT,
            order_ref TEXT,
            info TEXT,
            note TEXT,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
        );
        """,
        """
        CREATE TABLE IF NOT EXISTS stock_locations (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            status_id INTEGER DEFAULT 1,
            name TEXT NOT NULL,
            parent_ref TEXT,
            location_ref TEXT,
            info TEXT,
            note TEXT,
            extra_data TEXT,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            updated_at TEXT DEFAULT CURRENT_TIMESTAMP
        );
        """,
        """
        CREATE TABLE IF NOT EXISTS stock_items (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            status_id INTEGER DEFAULT 1,
            product_id INTEGER NOT NULL,
            stock_location_id INTEGER,
            manufacturer_brand_id INTEGER,
            current_quantity REAL,
            quantity_unit_id INTEGER,
            measured_weight REAL,
            weight_unit_id INTEGER,
            condition_name TEXT,
            info TEXT,
            note TEXT,
            extra_data TEXT,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
            FOREIGN KEY (manufacturer_brand_id) REFERENCES brands(id) ON DELETE SET NULL
        );
        """,
        """
        CREATE TABLE IF NOT EXISTS stock_quantity_log (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            status_id INTEGER DEFAULT 1,
            stock_item_id INTEGER NOT NULL,
            quantity REAL NOT NULL,
            unit_id INTEGER,
            quantity_event_type TEXT DEFAULT 'measurement',
            measured_at TEXT DEFAULT CURRENT_TIMESTAMP,
            source TEXT,
            note TEXT,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (stock_item_id) REFERENCES stock_items(id) ON DELETE CASCADE,
            FOREIGN KEY (unit_id) REFERENCES units(id) ON DELETE SET NULL
        );
        """,
        "CREATE INDEX IF NOT EXISTS idx_stock_quantity_log_item ON stock_quantity_log(stock_item_id);",
        "CREATE INDEX IF NOT EXISTS idx_stock_quantity_log_measured_at ON stock_quantity_log(measured_at);",
        """
        CREATE TABLE IF NOT EXISTS stock_weight_log (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            status_id INTEGER DEFAULT 1,
            stock_item_id INTEGER NOT NULL,
            measured_weight REAL NOT NULL,
            weight_unit_id INTEGER,
            measured_at TEXT DEFAULT CURRENT_TIMESTAMP,
            source TEXT,
            note TEXT,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (stock_item_id) REFERENCES stock_items(id) ON DELETE CASCADE,
            FOREIGN KEY (weight_unit_id) REFERENCES units(id) ON DELETE SET NULL
        );
        """,
        "CREATE INDEX IF NOT EXISTS idx_stock_weight_log_item ON stock_weight_log(stock_item_id);",
        "CREATE INDEX IF NOT EXISTS idx_stock_weight_log_measured_at ON stock_weight_log(measured_at);",
        """
        CREATE TABLE IF NOT EXISTS stock_movements (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            status_id INTEGER DEFAULT 1,
            product_id INTEGER NOT NULL,
            stock_item_id INTEGER,
            movement_type TEXT NOT NULL,
            quantity REAL NOT NULL,
            unit_id INTEGER,
            from_location_id INTEGER,
            to_location_id INTEGER,
            project_ref TEXT,
            budget_ref TEXT,
            source_ref TEXT,
            document_ref TEXT,
            finance_ref TEXT,
            reason TEXT,
            note TEXT,
            happened_at TEXT DEFAULT CURRENT_TIMESTAMP,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
        );
        """,
        "CREATE INDEX IF NOT EXISTS idx_stock_movements_budget_ref ON stock_movements(budget_ref);",
        "CREATE INDEX IF NOT EXISTS idx_identifier_value ON product_identifiers(identifier);",
        """
        INSERT INTO units (name, symbol) VALUES
        ('gram', 'g'), ('kilogram', 'kg'), ('milliliter', 'ml'),
        ('desiliter', 'dl'), ('liter', 'l'), ('piece', 'pcs'),
        ('meter', 'm'), ('centimeter', 'cm'), ('millimeter', 'mm')
        ON CONFLICT(name) DO UPDATE SET symbol = excluded.symbol;
        """,
    ],
    "main": [
        """
        CREATE TABLE IF NOT EXISTS location_types (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL UNIQUE,
            display_name TEXT,
            builtin_key TEXT,
            status_id INTEGER NOT NULL DEFAULT 1
        );
        """,
        """
        CREATE TABLE IF NOT EXISTS location_groups (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL UNIQUE,
            display_name TEXT,
            builtin_key TEXT
        );
        """,
        """
        CREATE TABLE IF NOT EXISTS locations (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            status_id INTEGER DEFAULT 1,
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
        """,
        """
        CREATE TABLE IF NOT EXISTS location_group_memberships (
            location_id INTEGER NOT NULL REFERENCES locations(id),
            group_id INTEGER NOT NULL REFERENCES location_groups(id),
            status_id INTEGER NOT NULL DEFAULT 1,
            PRIMARY KEY (location_id, group_id)
        );
        """,
        """
        CREATE TABLE IF NOT EXISTS contacts (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            status_id INTEGER NOT NULL DEFAULT 1,
            user_id INTEGER NOT NULL,
            type_id INTEGER REFERENCES location_types(id),
            name TEXT NOT NULL,
            email TEXT,
            phone TEXT,
            note TEXT,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            updated_at TEXT DEFAULT CURRENT_TIMESTAMP
        );
        """,
        "CREATE INDEX IF NOT EXISTS idx_contacts_user_name ON contacts(user_id, name);",
        """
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
        """,
        """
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
        """,
    ],
    "work": [
        """
        CREATE TABLE IF NOT EXISTS journal_entries (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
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
        """,
        """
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
        """,
        """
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
        """,
        "CREATE INDEX IF NOT EXISTS idx_tasks_group_order ON tasks (group_id, user_id, created_at);",
        """
        CREATE TABLE IF NOT EXISTS note_books (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            status_id INTEGER NOT NULL DEFAULT 1,
            name TEXT NOT NULL,
            description TEXT,
            created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
            updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
            UNIQUE (id, user_id)
        );
        """,
        "CREATE INDEX IF NOT EXISTS idx_note_books_user_status_name ON note_books (user_id, status_id, name);",
        """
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
        """,
        """
        CREATE INDEX IF NOT EXISTS idx_note_pages_book_order
        ON note_pages (book_id, user_id, status_id, is_pinned, sort_order);
        """,
        "CREATE INDEX IF NOT EXISTS idx_note_pages_user_project ON note_pages (user_id, project_ref);",
        """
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
        """,
        """
        CREATE INDEX IF NOT EXISTS idx_sheet_columns_sheet_order
        ON sheet_columns (sheet_id, page_type, sort_order);
        """,
        """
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
        """,
        """
        CREATE INDEX IF NOT EXISTS idx_sheet_rows_sheet_order ON sheet_rows (sheet_id, page_type, row_order);
        """,
    ],
    "osp": [
        "CREATE TABLE IF NOT EXISTS product_groups (id INTEGER PRIMARY KEY, name TEXT);",
        """
        CREATE TABLE IF NOT EXISTS product_subgroups (
            id INTEGER,
            group_id INTEGER,
            name TEXT,
            PRIMARY KEY (id, group_id)
        );
        """,
        """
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
        """,
        """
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
        """,
        """
        CREATE TABLE IF NOT EXISTS version_history (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            reference_id INTEGER NOT NULL,
            reference_name TEXT,
            version TEXT,
            info TEXT,
            change_reason TEXT,
            created TEXT DEFAULT CURRENT_TIMESTAMP,
            updated TEXT DEFAULT CURRENT_TIMESTAMP
        );
        """,
    ],
    "finance": [
        """
        CREATE TABLE IF NOT EXISTS accounts (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            status_id INTEGER DEFAULT 1,
            name TEXT NOT NULL,
            account_type TEXT,
            currency TEXT DEFAULT 'EUR',
            info TEXT,
            note TEXT,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            updated_at TEXT DEFAULT CURRENT_TIMESTAMP
        );
        """,
        """
        CREATE TABLE IF NOT EXISTS flow (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            status_id INTEGER DEFAULT 1,
            account_id INTEGER,
            event_at TEXT,
            amount REAL,
            currency TEXT DEFAULT 'EUR',
            title TEXT,
            info TEXT,
            note TEXT,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            updated_at TEXT DEFAULT CURRENT_TIMESTAMP
        );
        """,
    ],
    "fleet": [
        """
        CREATE TABLE IF NOT EXISTS energy_sources (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL UNIQUE,
            unit TEXT NOT NULL DEFAULT 'l',
            updated_at TEXT DEFAULT CURRENT_TIMESTAMP
        );
        """,
        """
        CREATE TABLE IF NOT EXISTS vehicle_types (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            status_id INTEGER DEFAULT 1,
            code TEXT NOT NULL UNIQUE,
            name TEXT NOT NULL,
            info TEXT,
            note TEXT,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            updated_at TEXT DEFAULT CURRENT_TIMESTAMP
        );
        """,
        """
        CREATE TABLE IF NOT EXISTS vehicle_brands (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            status_id INTEGER DEFAULT 1,
            name TEXT NOT NULL UNIQUE,
            info TEXT,
            note TEXT,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            updated_at TEXT DEFAULT CURRENT_TIMESTAMP
        );
        """,
        """
        CREATE TABLE IF NOT EXISTS vehicle_body_types (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            status_id INTEGER DEFAULT 1,
            code TEXT NOT NULL UNIQUE,
            name TEXT NOT NULL,
            info TEXT,
            note TEXT,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            updated_at TEXT DEFAULT CURRENT_TIMESTAMP
        );
        """,
        """
        CREATE TABLE IF NOT EXISTS vehicle_models (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            status_id INTEGER DEFAULT 1,
            brand_id INTEGER NOT NULL,
            name TEXT NOT NULL,
            default_body_type_id INTEGER,
            default_fuel_type TEXT,
            default_engine_type TEXT,
            default_extra_data TEXT,
            info TEXT,
            note TEXT,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
            UNIQUE (brand_id, name)
        );
        """,
        """
        CREATE TABLE IF NOT EXISTS vin_data (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            status_id INTEGER DEFAULT 1,
            vin TEXT UNIQUE,
            brand_id INTEGER,
            model_id INTEGER,
            model_info TEXT,
            model_year INTEGER,
            body_type_id INTEGER,
            fuel_type TEXT,
            torque TEXT,
            engine_type TEXT,
            engine_induction TEXT,
            engine_kw REAL,
            engine_hp REAL,
            engine_displacement REAL,
            engine_code TEXT,
            engine_cylinders INTEGER,
            engine_info TEXT,
            transmission_gears INTEGER,
            transmission_type TEXT,
            transmission_info TEXT,
            range_value TEXT,
            exterior_color TEXT,
            interior_color TEXT,
            info TEXT,
            note TEXT,
            length_value REAL,
            battery_capacity REAL,
            battery_type TEXT,
            charging_ac TEXT,
            charging_dc TEXT,
            motor_count INTEGER,
            motor_combined_power REAL,
            wheel_size TEXT,
            tire_size TEXT,
            extra_data TEXT,
            equipment TEXT,
            features TEXT,
            data_source TEXT,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            updated_at TEXT DEFAULT CURRENT_TIMESTAMP
        );
        """,
        """
        CREATE TABLE IF NOT EXISTS vehicles (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            status_id INTEGER DEFAULT 1,
            public_ref TEXT UNIQUE,
            record_group TEXT,
            vehicle_type_id INTEGER,
            owner_ref TEXT,
            owner_name TEXT,
            registration_number TEXT,
            country_code TEXT DEFAULT 'FIN',
            vin_data_id INTEGER,
            vin_ref TEXT,
            current_odometer_value INTEGER,
            current_odometer_unit TEXT DEFAULT 'km',
            current_odometer_at TEXT,
            cost_per_km_eur NUMERIC CHECK (cost_per_km_eur >= 0),
            info TEXT,
            note TEXT,
            extra_data TEXT,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            updated_at TEXT DEFAULT CURRENT_TIMESTAMP
        );
        """,
        """
        CREATE TABLE IF NOT EXISTS odometer_log (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            status_id INTEGER DEFAULT 1,
            vehicle_id INTEGER NOT NULL,
            odometer_value INTEGER NOT NULL,
            source TEXT,
            unit TEXT DEFAULT 'km',
            location_ref TEXT,
            gps_lat REAL,
            gps_lon REAL,
            project_ref TEXT,
            reason TEXT,
            note TEXT,
            recorded_at TEXT DEFAULT CURRENT_TIMESTAMP,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            updated_at TEXT DEFAULT CURRENT_TIMESTAMP
        );
        """,
        """
        CREATE TABLE IF NOT EXISTS fuel_log (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            status_id INTEGER DEFAULT 1,
            vehicle_id INTEGER NOT NULL,
            odometer_log_id INTEGER,
            location_ref TEXT,
            product_ref TEXT,
            fuel_type TEXT,
            quantity REAL,
            unit TEXT,
            full_tank INTEGER NOT NULL DEFAULT 0,
            trip_distance_km REAL,
            consumption_l_per_100km REAL,
            cost_per_km_eur NUMERIC CHECK (cost_per_km_eur >= 0),
            total_price REAL,
            currency TEXT DEFAULT 'EUR',
            document_ref TEXT,
            finance_ref TEXT,
            project_ref TEXT,
            note TEXT,
            fueled_at TEXT DEFAULT CURRENT_TIMESTAMP,
            fueled_at_is_utc INTEGER NOT NULL DEFAULT 0,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            updated_at TEXT DEFAULT CURRENT_TIMESTAMP
        );
        """,
        """
        CREATE TABLE IF NOT EXISTS vehicle_services (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            status_id INTEGER DEFAULT 1,
            vehicle_id INTEGER NOT NULL,
            service_type TEXT,
            service_status TEXT,
            planned_at TEXT,
            planned_odometer INTEGER,
            completed_at TEXT,
            completed_odometer INTEGER,
            document_ref TEXT,
            finance_ref TEXT,
            project_ref TEXT,
            info TEXT,
            note TEXT,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            updated_at TEXT DEFAULT CURRENT_TIMESTAMP
        );
        """,
    ],
    "miscellaneous": [
        """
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
        """,
        """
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
        """,
        """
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
        """,
    ],
    "observations": [
        """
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
        """,
        """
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
        """,
        """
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
        """,
    ],
}


COMPATIBLE_COLUMNS = {
    "main": {
        "contacts": (("type_id", "INTEGER REFERENCES location_types(id)"),),
        "location_groups": (("display_name", "TEXT"), ("builtin_key", "TEXT")),
        "location_types": (("display_name", "TEXT"), ("builtin_key", "TEXT"), ("status_id", "INTEGER NOT NULL DEFAULT 1")),
    },
    "fleet": {
        "vin_data": (
            ("energy_source_id", "INTEGER REFERENCES energy_sources(id)"),
            ("registered_person_count", "INTEGER CHECK (registered_person_count > 0)"),
        ),
        "fuel_log": (
            ("energy_source_id", "INTEGER REFERENCES energy_sources(id)"),
            ("fuel_type", "TEXT"),
            ("full_tank", "INTEGER NOT NULL DEFAULT 0"),
            ("trip_distance_km", "REAL"),
            ("consumption_l_per_100km", "REAL"),
            ("cost_per_km_eur", "NUMERIC CHECK (cost_per_km_eur >= 0)"),
            ("fueled_at_is_utc", "INTEGER NOT NULL DEFAULT 0"),
        ),
        "vehicles": (("cost_per_km_eur", "NUMERIC CHECK (cost_per_km_eur >= 0)"),),
        "odometer_log": (("source", "TEXT"),),
    },
    "system": {
        "user_profiles": (("contact_id", "INTEGER"),),
        "user_preferences": (
            ("ui_scale", "INTEGER NOT NULL DEFAULT 100"),
            ("time_zone", "TEXT NOT NULL DEFAULT 'local'"),
            ("fleet_consumption_unit", "TEXT NOT NULL DEFAULT 'l_per_100km'"),
            ("fleet_cost_unit", "TEXT NOT NULL DEFAULT 'cent_per_km'"),
        ),
    },
}


def _initialize_location_types(conn: sqlite3.Connection) -> None:
    conn.execute("CREATE UNIQUE INDEX IF NOT EXISTS uq_location_types_builtin_key ON location_types(builtin_key)")
    conn.execute("""
        UPDATE location_types SET builtin_key = name
        WHERE builtin_key IS NULL AND name IN ('private', 'company', 'cov', 'attractions', 'gps_points', 'internal')
          AND NOT EXISTS (SELECT 1 FROM location_types AS seeded WHERE seeded.builtin_key = location_types.name)
    """)
    conn.execute("""
        WITH defaults(name, display_name) AS (
            VALUES ('private', 'Private'), ('company', 'Company'), ('cov', 'Cov'),
                   ('attractions', 'Attractions'), ('gps_points', 'GPS Points'), ('internal', 'Internal')
        )
        INSERT INTO location_types (name, display_name, builtin_key)
        SELECT name, display_name, name FROM defaults
        WHERE NOT EXISTS (SELECT 1 FROM location_types WHERE builtin_key = defaults.name OR name = defaults.name)
    """)
    conn.execute("""
        UPDATE location_types
        SET display_name = CASE name WHEN 'gps_points' THEN 'GPS Points' ELSE upper(substr(name, 1, 1)) || substr(name, 2) END
        WHERE builtin_key = name AND (display_name IS NULL OR display_name = name)
    """)
    conn.execute("UPDATE location_types SET display_name = name WHERE display_name IS NULL")


def _initialize_location_groups(conn: sqlite3.Connection) -> None:
    defaults = (
        ('family', 'Family'),
        ('friends', 'Friends'),
        ('restaurants', 'Restaurants'),
        ('fuel_stations', 'Fuel stations'),
        ('shops', 'Shops'),
        ('lidl-group', 'Lidl Group'),
        ('k-group', 'K-Group'),
        ('s-group', 'S-Group'),
        ('main', 'Main'),
        ('other', 'Other'),
    )
    conn.execute("CREATE UNIQUE INDEX IF NOT EXISTS uq_location_groups_builtin_key ON location_groups(builtin_key)")
    for key, label in defaults:
        conn.execute("""
            UPDATE location_groups SET builtin_key = ?, display_name = COALESCE(display_name, ?)
            WHERE name = ? AND builtin_key IS NULL
              AND NOT EXISTS (SELECT 1 FROM location_groups WHERE builtin_key = ?)
        """, (key, label, key, key))
        conn.execute("""
            INSERT OR IGNORE INTO location_groups (name, display_name, builtin_key)
            SELECT ?, ?, ? WHERE NOT EXISTS (SELECT 1 FROM location_groups WHERE builtin_key = ? OR name = ?)
        """, (key, label, key, key, key))
    conn.execute("UPDATE location_groups SET display_name = name WHERE display_name IS NULL")


def initialize_sqlite_database(conn: sqlite3.Connection, database: str) -> None:
    conn.create_function("compact_system_name", 1, compact_system_name, deterministic=True)
    for statement in SCHEMAS.get(database, []):
        conn.execute(statement)
    for table, definitions in COMPATIBLE_COLUMNS.get(database, {}).items():
        columns = {row[1] for row in conn.execute(f"PRAGMA table_info({table})")}
        for name, sql_type in definitions:
            if name not in columns:
                try:
                    conn.execute(f"ALTER TABLE {table} ADD COLUMN {name} {sql_type}")
                    if database == "fleet" and table == "vin_data" and name == "energy_source_id":
                        conn.execute("""INSERT OR IGNORE INTO energy_sources (name)
                                        SELECT DISTINCT trim(fuel_type) FROM vin_data WHERE trim(fuel_type) <> ''""")
                        conn.execute("""UPDATE vin_data SET energy_source_id=(
                                        SELECT id FROM energy_sources WHERE name=trim(vin_data.fuel_type))
                                        WHERE fuel_type IS NOT NULL""")
                except sqlite3.OperationalError as error:
                    if f"duplicate column name: {name}" != str(error):
                        raise
    tables = {"products": ("brands",), "fleet": ("vehicle_brands", "vehicle_models")}
    for table in tables.get(database, ()):
        columns = {row[1] for row in conn.execute(f"PRAGMA table_xinfo({table})")}
        if "system_name" not in columns:
            conn.execute(f"ALTER TABLE {table} ADD COLUMN system_name TEXT "
                         "GENERATED ALWAYS AS (compact_system_name(name)) VIRTUAL")
        key = "brand_id, system_name" if table == "vehicle_models" else "system_name"
        try:
            conn.execute(f"CREATE UNIQUE INDEX IF NOT EXISTS uq_{table}_system_name ON {table} ({key})")
        except sqlite3.IntegrityError as exc:
            raise sqlite3.IntegrityError(
                f"Existing names in {table} share a system name. Review the conflicting records before continuing."
            ) from exc
    if database == "fleet" and any(row[1] == "recorded_at_is_utc" for row in conn.execute("PRAGMA table_info(odometer_log)")):
        if conn.execute("SELECT 1 FROM odometer_log WHERE recorded_at_is_utc = 0 LIMIT 1").fetchone():
            raise ValueError("Convert legacy odometer times and the corresponding current_odometer_at values "
                             "to UTC using their original timezone, then mark the readings as UTC.")
        conn.execute("ALTER TABLE odometer_log DROP COLUMN recorded_at_is_utc")
    if database == "main":
        _initialize_location_types(conn)
        _initialize_location_groups(conn)
    conn.commit()
