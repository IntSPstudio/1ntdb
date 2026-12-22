from pyintapi.core.settings import get_settings
from pyintdb.core.db import db_cursor
from pyintdb.core.system_names import make_system_name
from pyintdb.repositories.contact_card import read_card, write_card


FUEL_STATION_GROUP = "fuel_stations"
CONTACT_FIELDS = """
    SELECT c.id, c.show_in_search, c.kind, c.name, p.given_names, p.call_name, p.surname, p.nickname, p.birth_surname, p.former_names, o.legal_name, o.trading_names, c.email, c.phone, c.note, c.type_id,
           COALESCE(t.display_name, t.name) AS contact_type
    FROM contacts AS c LEFT JOIN location_types AS t ON t.id = c.type_id
    LEFT JOIN contact_persons p ON p.contact_id=c.id
    LEFT JOIN contact_organizations o ON o.contact_id=c.id
"""


def _with_visibility(row: dict | None) -> dict | None:
    if row is not None:
        row["show_in_search"] = bool(row["show_in_search"])
    return row


class RegistryRepository:
    def get_contact(self, user_id: int, contact_id: int) -> dict | None:
        with db_cursor(get_settings().db_main) as cur:
            cur.execute(CONTACT_FIELDS + "WHERE c.id = ? AND c.user_id = ? AND c.status_id <> 4", (contact_id, user_id))
            return _with_visibility(cur.fetchone())

    def contact_card(self, user_id: int, contact_id: int) -> dict | None:
        with db_cursor(get_settings().db_main) as cur:
            cur.execute(CONTACT_FIELDS + "WHERE c.id=? AND c.user_id=? AND c.status_id<>4", (contact_id, user_id))
            row = cur.fetchone()
            return _with_visibility(read_card(cur, row, user_id)) if row else None

    def list_contacts(self, user_id: int) -> list[dict]:
        with db_cursor(get_settings().db_main) as cur:
            cur.execute(CONTACT_FIELDS + "WHERE c.user_id = ? AND c.status_id != 4 ORDER BY c.name, c.id", (user_id,))
            return [_with_visibility(row) for row in cur.fetchall()]

    def save_contact(
        self, user_id: int, name: str, email: str | None, phone: str | None, note: str | None,
        type_id: int | None = None, *, contact_id: int | None = None, replace_type: bool = True,
        kind: str | None = None, sections: dict | None = None, show_in_search: bool | None = None,
    ) -> dict | None:
        settings = get_settings()
        with db_cursor(settings.db_main) as cur:
            if type_id is not None:
                self._require_type(cur, type_id, settings.db_backend.lower() == "sqlite")
            creating = contact_id is None
            if creating:
                cur.execute("INSERT INTO contacts (user_id, name, email, phone, note, type_id, show_in_search) "
                            "VALUES (?, ?, ?, ?, ?, ?, COALESCE(?, 1))",
                            (user_id, name, email, phone, note, type_id, show_in_search))
                contact_id = cur.lastrowid
            else:
                cur.execute("""
                    UPDATE contacts SET name = ?, email = ?, phone = ?, note = ?,
                        show_in_search = COALESCE(?, show_in_search),
                        type_id = CASE WHEN ? THEN ? ELSE type_id END, updated_at = CURRENT_TIMESTAMP
                    WHERE id = ? AND user_id = ? AND status_id != 4
                """, (name, email, phone, note, show_in_search, replace_type, type_id, contact_id, user_id))
            cur.execute("SELECT kind FROM contacts WHERE id=? AND user_id=? AND status_id<>4", (contact_id, user_id))
            row = cur.fetchone()
            if not row:
                return None
            if kind is not None:
                cur.execute("UPDATE contacts SET kind=? WHERE id=? AND user_id=?", (kind, contact_id, user_id))
            write_card(cur, contact_id, user_id, kind or row["kind"], sections or {}, creating=creating)
            cur.execute(CONTACT_FIELDS + "WHERE c.id=? AND c.user_id=?", (contact_id, user_id))
            return _with_visibility(cur.fetchone())

    def remove_contact(self, user_id: int, contact_id: int) -> bool:
        with db_cursor(get_settings().db_main) as cur:
            cur.execute("""
                UPDATE contacts SET status_id = 4, updated_at = CURRENT_TIMESTAMP
                WHERE id = ? AND user_id = ? AND status_id <> 4
            """, (contact_id, user_id))
            return cur.rowcount == 1

    def list_countries(self):
        with db_cursor(get_settings().db_main) as cur:
            cur.execute("SELECT id, code, name_fi, name_en, code AS name FROM countries ORDER BY code")
            return cur.fetchall()

    def save_country(self, code, name_fi, name_en, record_id=None):
        with db_cursor(get_settings().db_main) as cur:
            lock = self._start_type_write(cur, get_settings().db_backend.lower() == "sqlite")
            cur.execute("SELECT id, code, name_fi, name_en FROM countries ORDER BY id" + lock)
            rows = cur.fetchall()
            aliases = {v.casefold() for v in (code, name_fi, name_en)}
            for row in rows:
                if row["id"] == record_id:
                    if row["code"] != code:
                        raise ValueError("The country code cannot be changed.")
                elif aliases.intersection(row[k].casefold() for k in ("code", "name_fi", "name_en")):
                    raise ValueError("This country code or name is already in use.")
            if record_id is None:
                cur.execute("INSERT INTO countries (code, name_fi, name_en) VALUES (?, ?, ?)", (code, name_fi, name_en))
                record_id = cur.lastrowid
            elif any(r["id"] == record_id for r in rows):
                cur.execute("UPDATE countries SET name_fi=?, name_en=? WHERE id=?", (name_fi, name_en, record_id))
            else:
                return None
            return {"id": record_id}

    def list_postal_codes(self):
        with db_cursor(get_settings().db_main) as cur:
            cur.execute("SELECT id, country_code, postcode, city, postcode AS name FROM postal_codes ORDER BY country_code, postcode")
            return cur.fetchall()

    def save_postal_code(self, country_code, postcode, city, record_id=None):
        with db_cursor(get_settings().db_main) as cur:
            lock = self._start_type_write(cur, get_settings().db_backend.lower() == "sqlite")
            cur.execute("SELECT id FROM countries WHERE code=?" + lock, (country_code,))
            if cur.fetchone() is None:
                raise ValueError("Country was not found.")
            cur.execute("SELECT id FROM postal_codes WHERE country_code=? AND postcode=?" + lock, (country_code, postcode))
            duplicate = cur.fetchone()
            if duplicate and duplicate["id"] != record_id:
                raise ValueError("This postal code already exists for this country.")
            if record_id is None:
                cur.execute("INSERT INTO postal_codes (country_code, postcode, city) VALUES (?, ?, ?)", (country_code, postcode, city))
                record_id = cur.lastrowid
            else:
                cur.execute("SELECT id FROM postal_codes WHERE id=?" + lock, (record_id,))
                if cur.fetchone() is None:
                    return None
                cur.execute("UPDATE postal_codes SET country_code=?, postcode=?, city=? WHERE id=?", (country_code, postcode, city, record_id))
                cur.execute("""UPDATE locations SET country=?, country_code=?, postcode=?, city=?
                               WHERE id IN (SELECT location_id FROM location_postal_codes WHERE postal_code_id=?)""",
                            (country_code, country_code, postcode, city, record_id))
            return {"id": record_id}

    def list_addresses(self) -> list[dict]:
        with db_cursor(get_settings().db_main) as cur:
            cur.execute("""
                SELECT locations.id, locations.name, locations.show_in_search, locations.lat, locations.lon, address1, address2, postcode, city, country,
                       type_id, group_id, COALESCE(location_types.display_name, location_types.name) AS location_type
                FROM locations LEFT JOIN location_types ON location_types.id = locations.type_id
                WHERE locations.status_id != 4
                ORDER BY locations.name, locations.id
            """)
            addresses = cur.fetchall()
            groups_by_address = {row["id"]: {row.pop("group_id")} - {None} for row in addresses}
            cur.execute("""
                SELECT m.location_id, m.group_id FROM location_group_memberships m
                JOIN locations l ON l.id = m.location_id
                WHERE m.status_id <> 4 AND l.status_id <> 4
            """)
            for membership in cur.fetchall():
                if membership["location_id"] in groups_by_address:
                    groups_by_address[membership["location_id"]].add(membership["group_id"])
            for address in addresses:
                _with_visibility(address)
                address["group_ids"] = sorted(groups_by_address[address["id"]])
            return addresses

    def list_address_groups(self) -> list[dict]:
        with db_cursor(get_settings().db_main) as cur:
            cur.execute("SELECT id, name, display_name, builtin_key FROM location_groups ORDER BY name, id")
            return cur.fetchall()

    def list_fuel_stations(self, address_id: int | None = None) -> list[dict]:
        query = """
            SELECT l.id, l.name, l.address1, l.city FROM locations l
            WHERE l.status_id <> 4 AND EXISTS (
                SELECT 1 FROM location_groups g WHERE g.builtin_key = ? AND (
                    g.id = l.group_id OR EXISTS (
                        SELECT 1 FROM location_group_memberships m
                        WHERE m.location_id = l.id AND m.group_id = g.id AND m.status_id <> 4
                    )
                )
            )
        """
        params = (FUEL_STATION_GROUP,)
        if address_id is not None:
            query += " AND l.id = ?"
            params = (FUEL_STATION_GROUP, address_id)
        with db_cursor(get_settings().db_main) as cur:
            cur.execute(query + " ORDER BY l.name, l.address1, l.city, l.id", params)
            return cur.fetchall()

    def get_address_name(self, address_id: int) -> str | None:
        with db_cursor(get_settings().db_main) as cur:
            cur.execute("SELECT name FROM locations WHERE id = ? AND status_id <> 4", (address_id,))
            address = cur.fetchone()
            return address["name"] if address is not None else None

    def list_registry_types(self) -> list[dict]:
        with db_cursor(get_settings().db_main) as cur:
            cur.execute("""
                SELECT id, name AS system_name, COALESCE(display_name, name) AS display_name,
                       COALESCE(display_name, name) AS name
                FROM location_types
                WHERE status_id <> 4 ORDER BY name, id
            """)
            return cur.fetchall()

    def save_registry_type(self, display_name: str, type_id: int | None = None) -> dict | None:
        settings = get_settings()
        system_name = make_system_name(display_name, "type")
        with db_cursor(settings.db_main) as cur:
            lock = self._start_type_write(cur, settings.db_backend.lower() == "sqlite")
            cur.execute("""
                SELECT id, name, status_id, name = ? AS same_name
                FROM location_types ORDER BY id
            """ + lock, (system_name,))
            types = cur.fetchall()
            current = next((row for row in types if row["id"] == type_id and row["status_id"] != 4), None)
            if type_id is not None and current is None:
                return None
            for row in types:
                if row["id"] == type_id:
                    continue
                if row["same_name"] or make_system_name(row["name"], "type") == system_name:
                    if type_id is not None or row["status_id"] != 4 or current is not None:
                        raise ValueError("A registry type with this system name already exists.")
                    current = row
            if current is None:
                cur.execute("INSERT INTO location_types (name, display_name) VALUES (?, ?)", (system_name, display_name))
                saved_id = cur.lastrowid
            else:
                saved_id = current["id"]
                cur.execute("UPDATE location_types SET name = ?, display_name = ?, status_id = 1 WHERE id = ?",
                            (system_name, display_name, saved_id))
            return {"id": saved_id, "system_name": system_name, "display_name": display_name, "name": display_name}

    def remove_registry_type(self, type_id: int) -> bool:
        settings = get_settings()
        with db_cursor(settings.db_main) as cur:
            lock = self._start_type_write(cur, settings.db_backend.lower() == "sqlite")
            cur.execute("SELECT id FROM location_types WHERE id = ? AND status_id <> 4" + lock, (type_id,))
            if cur.fetchone() is None:
                return False
            cur.execute("""
                SELECT EXISTS(SELECT 1 FROM locations WHERE type_id = ? AND status_id <> 4)
                       OR EXISTS(SELECT 1 FROM contacts WHERE type_id = ? AND status_id <> 4) AS in_use
            """, (type_id, type_id))
            if cur.fetchone()["in_use"]:
                raise ValueError("This registry type is used by addresses or contacts.")
            cur.execute("UPDATE location_types SET status_id = 4 WHERE id = ?", (type_id,))
            return True

    def save_address(
        self, name: str, address1: str | None, address2: str | None, postcode: str | None,
        city: str | None, country: str | None, type_id: int | None, group_ids: list[int] | None = None,
        *, address_id: int | None = None, show_in_search: bool | None = None,
        coordinates: tuple[float | None, float | None] | None = None,
    ) -> dict | None:
        settings = get_settings()
        with db_cursor(settings.db_main) as cur:
            sqlite = settings.db_backend.lower() == "sqlite"
            lock = self._start_type_write(cur, sqlite)
            if type_id is not None:
                self._require_type(cur, type_id, sqlite, lock=lock)
            postal = None
            country_code = None
            legacy = None
            if address_id is not None:
                cur.execute("""SELECT country, country_code, postcode, city FROM locations
                               WHERE id=? AND status_id <> 4""" + lock, (address_id,))
                legacy = cur.fetchone()
                if legacy is None:
                    return None
            same_geography = legacy and (country, postcode, city) == (
                legacy["country"], legacy["postcode"], legacy["city"])
            if same_geography:
                country_code = legacy["country_code"]
            if country:
                cur.execute("SELECT code, name_fi, name_en FROM countries" + lock)
                match = next((r for r in cur.fetchall() if country.casefold() in
                              (v.casefold() for v in r.values())), None)
                if match:
                    country = country_code = match["code"]
                    if postcode:
                        cur.execute("SELECT id, city FROM postal_codes WHERE country_code=? AND postcode=?" + lock,
                                    (country_code, postcode))
                        postal = cur.fetchone()
                        if not postal and not same_geography:
                            raise ValueError("Add this postal code to the registry first.")
                        if postal and city and city.casefold() != postal["city"].casefold():
                            raise ValueError("The locality differs from the postal code registry.")
                        if postal:
                            city = postal["city"]
                elif not same_geography:
                    raise ValueError("Add this country to the registry first.")
            values = (name, address1, address2, postcode, city, country, type_id)
            if address_id is None:
                cur.execute("""
                    INSERT INTO locations (name, address1, address2, postcode, city, country, type_id)
                    VALUES (?, ?, ?, ?, ?, ?, ?)
                """, values)
                address_id = cur.lastrowid
            else:
                cur.execute("""
                    UPDATE locations SET name = ?, address1 = ?, address2 = ?, postcode = ?, city = ?,
                                         country = ?, type_id = ?, updated_at = CURRENT_TIMESTAMP
                    WHERE id = ? AND status_id != 4
                """, (*values, address_id))
            cur.execute("SELECT id FROM locations WHERE id = ? AND status_id != 4", (address_id,))
            address = cur.fetchone()
            if address is not None:
                if coordinates is not None:
                    cur.execute("UPDATE locations SET lat=?, lon=? WHERE id=?", (*coordinates, address_id))
                cur.execute("UPDATE locations SET country_code=?, show_in_search=COALESCE(?, show_in_search) "
                            "WHERE id=?", (country_code, show_in_search, address_id))
                if legacy is not None:
                    cur.execute("DELETE FROM location_postal_codes WHERE location_id=?", (address_id,))
                if postal:
                    cur.execute("INSERT INTO location_postal_codes (location_id, postal_code_id) VALUES (?, ?)",
                                (address_id, postal["id"]))
            if address is not None and group_ids is not None:
                self._replace_address_groups(cur, address_id, sorted(set(group_ids)))
            return address

    @staticmethod
    def _replace_address_groups(cur, address_id: int, group_ids: list[int]) -> None:
        cur.execute("SELECT id FROM location_groups")
        if not set(group_ids).issubset(row["id"] for row in cur.fetchall()):
            raise ValueError("An address group was not found.")
        cur.execute("SELECT group_id FROM locations WHERE id = ?", (address_id,))
        if cur.fetchone()["group_id"] not in group_ids:
            cur.execute("UPDATE locations SET group_id = NULL WHERE id = ? AND group_id IS NOT NULL", (address_id,))
        cur.execute("SELECT group_id FROM location_group_memberships WHERE location_id = ?", (address_id,))
        existing = {row["group_id"] for row in cur.fetchall()}
        cur.execute("UPDATE location_group_memberships SET status_id = 4 WHERE location_id = ?", (address_id,))
        for group_id in group_ids:
            if group_id in existing:
                cur.execute("UPDATE location_group_memberships SET status_id = 1 WHERE location_id = ? AND group_id = ?", (address_id, group_id))
            else:
                cur.execute("INSERT INTO location_group_memberships (location_id, group_id) VALUES (?, ?)", (address_id, group_id))

    def remove_address(self, address_id: int) -> bool:
        with db_cursor(get_settings().db_main) as cur:
            cur.execute("""
                UPDATE locations SET status_id = 4, updated_at = CURRENT_TIMESTAMP
                WHERE id = ? AND status_id <> 4
            """, (address_id,))
            return cur.rowcount == 1

    @staticmethod
    def _start_type_write(cur, sqlite: bool) -> str:
        if sqlite:
            cur.execute("BEGIN IMMEDIATE")
            return ""
        return " FOR UPDATE"

    def _require_type(self, cur, type_id: int, sqlite: bool, *, lock: str | None = None) -> None:
        if lock is None:
            lock = self._start_type_write(cur, sqlite)
        cur.execute("SELECT id FROM location_types WHERE id = ? AND status_id <> 4" + lock, (type_id,))
        if cur.fetchone() is None:
            raise ValueError("Registry type was not found.")
