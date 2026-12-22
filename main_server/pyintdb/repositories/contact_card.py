"""Read and replace the optional sections of an owned contact in one transaction."""

SECTIONS = {
    "person": ("contact_persons", "given_names call_name surname nickname birth_surname former_names birth_date birthplace name_day death_date native_language hobbies occupations".split()),
    "organization": ("contact_organizations", "legal_name organization_type trading_names business_id website iban customer_reference".split()),
    "context": ("contact_context", "preferred_channel communication_language roles first_meeting first_met_on contact_frequency last_contact_on".split()),
    "channels": ("contact_channels", ["kind", "label", "value"]),
    "addresses": ("contact_addresses", ["location_id", "label", "starts_on", "ends_on"]),
    "relations": ("contact_relations", ["related_id", "kind", "label", "starts_on", "ends_on"]),
}
COLLECTIONS = {"channels", "addresses", "relations"}


def read_card(cur, contact, user_id):
    for key, (table, columns) in SECTIONS.items():
        order = " ORDER BY position_index" if key in COLLECTIONS else ""
        cur.execute(f"SELECT {', '.join(columns)} FROM {table} WHERE contact_id=?{order}", (contact["id"],))
        contact[key] = cur.fetchall() if key in COLLECTIONS else cur.fetchone()
    cur.execute("""SELECT c.name, r.kind, r.label, r.starts_on, r.ends_on FROM contact_relations r
                   JOIN contacts c ON c.id=r.contact_id WHERE r.related_id=? AND c.user_id=?
                   AND c.status_id<>4 ORDER BY c.name""", (contact["id"], user_id))
    contact["incoming_relations"] = cur.fetchall()
    return contact


def write_card(cur, contact_id, user_id, kind, sections, *, creating: bool):
    opposite = {"person": "organization", "organization": "person"}.get(kind)
    for key in ("person", "organization"):
        if sections.get(key) and key != kind:
            raise ValueError("Contact details do not match the selected contact kind.")
    if not creating and opposite and opposite not in sections:
        cur.execute(f"DELETE FROM {SECTIONS[opposite][0]} WHERE contact_id=?", (contact_id,))
    for key, value in sections.items():
        table, columns = SECTIONS[key]
        rows = (value or []) if key in COLLECTIONS else ([value] if value else [])
        previous = set()
        link_key = {"addresses": "location_id", "relations": "related_id"}.get(key)
        if not creating and link_key:
            cur.execute(f"SELECT {link_key} FROM {table} WHERE contact_id=?", (contact_id,))
            previous = {r[link_key] for r in cur.fetchall()}
        if not creating:
            cur.execute(f"DELETE FROM {table} WHERE contact_id=?", (contact_id,))
        for position, row in enumerate(rows):
            if key == "addresses" and row["location_id"] not in previous:
                cur.execute("SELECT id FROM locations WHERE id=? AND status_id<>4", (row["location_id"],))
                if not cur.fetchone():
                    raise ValueError("Address is unavailable.")
            if key == "relations" and row["related_id"] not in previous:
                cur.execute("SELECT id FROM contacts WHERE id=? AND user_id=? AND status_id<>4",
                            (row["related_id"], user_id))
                if row["related_id"] == contact_id or not cur.fetchone():
                    raise ValueError("Related contact is unavailable.")
            names = ["contact_id", *columns]
            values = [contact_id, *(row.get(col) for col in columns)]
            if key in COLLECTIONS:
                names.append("position_index")
                values.append(position)
            cur.execute(f"INSERT INTO {table} ({', '.join(names)}) VALUES ({', '.join('?' for _ in names)})", values)
