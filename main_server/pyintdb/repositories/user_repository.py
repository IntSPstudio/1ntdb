from pyintapi.core.settings import get_settings
from pyintdb.core.db import DatabaseUnavailable, db_cursor


class UserRepository:
    def create_user(self, username: str, password_hash: str, role: str = "admin") -> dict:
        settings = get_settings()
        with db_cursor(settings.db_system) as cur:
            cur.execute("INSERT INTO users (username, password_hash, role) VALUES (?, ?, ?)", (username, password_hash, role))
            user_id = cur.lastrowid
            cur.execute("INSERT INTO user_preferences (user_id, time_zone) VALUES (?, 'UTC')", (user_id,))
            cur.execute("SELECT id, username, role FROM users WHERE id=?", (user_id,))
            return cur.fetchone()

    def ensure_initial_user(self) -> None:
        settings = get_settings()
        username = settings.initial_admin_username.strip()
        password = settings.initial_admin_password
        if not username or not password:
            return
        with db_cursor(settings.db_system) as cur:
            # Reconfiguring an existing single-account installation must not add another admin.
            cur.execute("SELECT id FROM users LIMIT 1")
            if cur.fetchone() is None:
                from pyintapi.core.security import hash_password
                cur.execute("INSERT INTO users (username, password_hash, role) VALUES (?, ?, 'admin')", (username, hash_password(password)))
                user_id = cur.lastrowid
                cur.execute("INSERT INTO user_preferences (user_id, time_zone) VALUES (?, 'UTC')", (user_id,))

    def get_by_username(self, username: str) -> dict | None:
        settings = get_settings()
        query = """
            SELECT id, username, password_hash, role, status_id
            FROM users
            WHERE username = ?
              AND status_id != 4
            LIMIT 1
        """
        try:
            with db_cursor(settings.db_system) as cur:
                cur.execute(query, (username,))
                return cur.fetchone()
        except DatabaseUnavailable:
            return None

    def get_profile(self, user_id: int) -> dict | None:
        settings = get_settings()
        with db_cursor(settings.db_system) as cur:
            cur.execute("""
                SELECT users.username, users.role, users.info, users.created_at,
                       user_profiles.contact_id,
                       COALESCE(user_profiles.display_name, '') AS display_name,
                       COALESCE(user_profiles.language, 'en') AS language
                FROM users LEFT JOIN user_profiles ON user_profiles.user_id = users.id
                WHERE users.id = ? AND users.status_id != 4
            """, (user_id,))
            return cur.fetchone()

    def update_profile(self, user_id: int, display_name: str | None, language: str | None,
                       *, contact_id: int | None = None, replace_contact: bool = False) -> None:
        settings = get_settings()
        if settings.db_backend.lower() == "sqlite":
            conflict = "ON CONFLICT(user_id) DO UPDATE SET"
        else:
            conflict = "ON DUPLICATE KEY UPDATE"
        with db_cursor(settings.db_system) as cur:
            cur.execute(f"""
                INSERT INTO user_profiles (user_id, display_name, language, contact_id)
                SELECT id, COALESCE(?, ''), COALESCE(?, 'en'), ?
                FROM users WHERE id = ? AND status_id != 4
                {conflict} display_name = COALESCE(?, user_profiles.display_name),
                           language = COALESCE(?, user_profiles.language),
                           contact_id = CASE WHEN ? THEN ? ELSE user_profiles.contact_id END
            """, (display_name, language, contact_id, user_id, display_name, language, replace_contact, contact_id))

    def get_preferences(self, user_id: int) -> dict:
        settings = get_settings()
        with db_cursor(settings.db_system) as cur:
            row = self._find_preferences(cur, user_id)
            if row:
                return row
            if settings.db_backend.lower() == "sqlite":
                insert = "INSERT INTO user_preferences (user_id, time_zone) VALUES (?, 'UTC') ON CONFLICT(user_id) DO NOTHING"
            else:
                insert = "INSERT INTO user_preferences (user_id, time_zone) VALUES (?, 'UTC') ON DUPLICATE KEY UPDATE user_id = user_id"
            cur.execute(insert, (user_id,))
            return self._find_preferences(cur, user_id)

    def update_preferences(
        self,
        user_id: int,
        theme: str | None = None,
        timtra_logged_in: bool | None = None,
        ui_scale: int | None = None,
        time_zone: str | None = None,
        fleet_consumption_unit: str | None = None,
        date_format: str | None = None,
        time_format: str | None = None,
        fleet_cost_unit: str | None = None,
        default_currency: str | None = None,
    ) -> dict:
        self.get_preferences(user_id)
        with db_cursor(get_settings().db_system) as cur:
            cur.execute("""
                UPDATE user_preferences SET theme = COALESCE(?, theme),
                    timtra_logged_in = COALESCE(?, timtra_logged_in), ui_scale = COALESCE(?, ui_scale),
                    date_format = COALESCE(?, date_format),
                    time_format = COALESCE(?, time_format),
                    time_zone = COALESCE(?, time_zone),
                    fleet_consumption_unit = COALESCE(?, fleet_consumption_unit),
                    fleet_cost_unit = COALESCE(?, fleet_cost_unit), default_currency = COALESCE(?, default_currency), updated_at = CURRENT_TIMESTAMP
                WHERE user_id = ?
            """, (theme, timtra_logged_in, ui_scale, date_format, time_format, time_zone, fleet_consumption_unit, fleet_cost_unit, default_currency, user_id))
            return self._find_preferences(cur, user_id)

    @staticmethod
    def _find_preferences(cur, user_id: int) -> dict | None:
        cur.execute("""
            SELECT date_format, time_format, theme, timtra_logged_in, ui_scale, time_zone, fleet_consumption_unit, fleet_cost_unit, default_currency
            FROM user_preferences WHERE user_id = ?
        """, (user_id,))
        return cur.fetchone()
