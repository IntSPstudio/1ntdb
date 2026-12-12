from __future__ import annotations

from dataclasses import dataclass
from typing import Any, Literal

AccessMode = Literal["read", "write", "read_only"]


@dataclass(frozen=True)
class TableRule:
    database: str
    table: str
    access: AccessMode = "write"
    allowed_fields: frozenset[str] = frozenset()
    required_fields: frozenset[str] = frozenset()
    read_only_fields: frozenset[str] = frozenset({"id", "created_at", "updated_at"})


DATABASE_WHITELIST: frozenset[str] = frozenset(
    {
        "system",
        "main",
        "finance",
        "products",
        "fleet",
        "work",
        "osp",
        "miscellaneous",
        "observations",
    }
)

TABLE_RULES: dict[tuple[str, str], TableRule] = {
    ("products", "products"): TableRule(
        database="products",
        table="products",
        allowed_fields=frozenset(
            {
                "status_id",
                "name",
                "brand_id",
                "category_id",
                "default_shelf_life_days",
                "qty_value",
                "unit_id",
                "default_manufacturer_brand_id",
                "default_budget_ref",
                "made_in",
                "info",
                "note",
                "extra_data",
            }
        ),
        required_fields=frozenset({"name"}),
    ),
    ("products", "brands"): TableRule(
        database="products",
        table="brands",
        allowed_fields=frozenset({"status_id", "name", "brand_type", "location_ref", "info"}),
        required_fields=frozenset({"name"}),
    ),
    ("products", "categories"): TableRule(
        database="products",
        table="categories",
        allowed_fields=frozenset({"status_id", "code", "name", "parent_id"}),
    ),
    ("products", "product_category_links"): TableRule(
        database="products",
        table="product_category_links",
        allowed_fields=frozenset(
            {"status_id", "product_id", "category_id", "relation_type", "is_primary", "info"}
        ),
        required_fields=frozenset({"product_id", "category_id"}),
    ),
    ("fleet", "vehicles"): TableRule(
        database="fleet",
        table="vehicles",
        allowed_fields=frozenset(
            {
                "status_id",
                "public_ref",
                "record_group",
                "vehicle_type_id",
                "owner_ref",
                "owner_name",
                "registration_number",
                "country_code",
                "vin_data_id",
                "vin_ref",
                "starting_odometer_value",
                "current_odometer_value",
                "current_odometer_at",
                "info",
                "note",
                "extra_data",
            }
        ),
    ),
    ("system", "extra_field_definitions"): TableRule(
        database="system",
        table="extra_field_definitions",
        allowed_fields=frozenset(
            {
                "status_id",
                "database_name",
                "table_name",
                "json_field_name",
                "key_name",
                "display_name",
                "data_type",
                "is_required",
                "is_read_only",
                "default_value",
                "allowed_values",
                "info",
            }
        ),
        required_fields=frozenset({"database_name", "table_name", "key_name", "data_type"}),
    ),
}

FIELD_ALIASES: dict[tuple[str, str], dict[str, str]] = {
    ("products", "products"): {
        "b": "brand_id",
        "brand": "brand_id",
        "cat": "category_id",
        "c": "category_id",
        "budget": "default_budget_ref",
        "budget_id": "default_budget_ref",
        "i": "info",
        "n": "note",
    },
    ("fleet", "vehicles"): {
        "r": "registration_number",
        "registration": "registration_number",
        "o": "owner_name",
        "owner": "owner_name",
        "i": "info",
        "n": "note",
    },
}

FLEET_VEHICLE_NOTE_ALIASES: dict[str, str] = {
    "c": "comment",
    "b": "brand",
    "m": "model",
    "v": "vin",
}


def get_table_rule(database: str, table: str) -> TableRule:
    if database not in DATABASE_WHITELIST:
        raise ValueError(f"Database is not allowed: {database}")

    rule = TABLE_RULES.get((database, table))
    if rule is None:
        raise ValueError(f"Table is not allowed: {database}.{table}")
    return rule


def map_payload_fields(database: str, table: str, payload: dict[str, Any]) -> dict[str, Any]:
    rule = get_table_rule(database, table)
    aliases = FIELD_ALIASES.get((database, table), {})
    mapped: dict[str, Any] = {}

    for raw_key, value in payload.items():
        key = aliases.get(raw_key, raw_key)
        if key not in rule.allowed_fields:
            raise ValueError(f"Field is not allowed for {database}.{table}: {raw_key}")
        if key in rule.read_only_fields:
            raise ValueError(f"Field is read only for {database}.{table}: {raw_key}")
        mapped[key] = value

    missing = rule.required_fields.difference(mapped)
    if missing:
        missing_list = ", ".join(sorted(missing))
        raise ValueError(f"Missing required field(s) for {database}.{table}: {missing_list}")

    return mapped


def build_fleet_vehicle_note(options: dict[str, Any]) -> str:
    note_parts: list[str] = []
    for raw_key, value in options.items():
        if value in (None, ""):
            continue
        key = FLEET_VEHICLE_NOTE_ALIASES.get(raw_key, raw_key)
        note_parts.append(f"{key}: {value}")
    return "; ".join(note_parts)
