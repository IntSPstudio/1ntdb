from pyintapi.core.settings import get_settings
from pyintdb.core.db import db_cursor


def plugin_registry() -> dict[str, dict]:
    """Resolve stable entity names via each UUID's original namespace."""
    with db_cursor(get_settings().db_system) as cur:
        cur.execute("SELECT plugin_uuid, namespace_key, active_version FROM plugin_registry")
        registry = {row["plugin_uuid"]: {**row, "prefixes": {}} for row in cur.fetchall()}
        by_name = {row["namespace_key"]: row for row in registry.values()}
        cur.execute("SELECT prefix, entity_name FROM entity_prefixes WHERE status_id = 1 AND entity_name LIKE '%.%'")
        for row in cur.fetchall():
            namespace, _, entity = row["entity_name"].partition(".")
            if namespace in by_name:
                by_name[namespace]["prefixes"][entity] = row["prefix"]
        return registry


def disable_plugin(uuid: str) -> None:
    with db_cursor(get_settings().db_system) as cur:
        cur.execute("UPDATE plugin_registry SET active_version = NULL WHERE plugin_uuid = ?", (uuid,))
