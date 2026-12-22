from datetime import datetime
from dataclasses import asdict
import json
import re
from pathlib import Path
from typing import Any
from uuid import uuid4

import click

from pyintapi import __version__
from pyintapi.core.view_registry import VIEWS
from cli.configure import configure_mariadb, configure_sqlite
from pyintapi.services.journal_service import add_journal_entry
from pyintapi.services.lookup_service import lookup_value
from pyintapi.services.oppor_service import add_oppor_draw_ticket
from pyintapi.models.products import ProductInput
from pyintapi.services.product_service import create_product, get_product_by_identifier, list_products
from pyintdb.repositories.settings_repository import SettingsRepository
from pyintdb.repositories.product_details import product_options
from pyintapi.services.stock_service import (
    add_stock_item,
    add_stock_quantity,
    add_stock_weight,
    get_stock_quantity_history,
    get_stock_weight_history,
    list_stock_items,
)
from pyintdb.core.db import DatabaseUnavailable, initialize_configured_sqlite_databases


from pyintdb.repositories.prefix_repository import PrefixRepository


def print_json(data: Any) -> None:
    if hasattr(data, "model_dump"):
        data = data.model_dump()
    elif isinstance(data, list):
        data = [
            item.model_dump() if hasattr(item, "model_dump") else item
            for item in data
        ]
    click.echo(json.dumps(data, indent=2, ensure_ascii=False))


@click.group()
@click.version_option(version=__version__, prog_name="1ntdb")
def main() -> None:
    """1ntdb command line interface."""


@main.group(name="plugin")
def plugin_group() -> None:
    """Manage local add-on identities."""


@plugin_group.command(name="new-uuid")
def plugin_new_uuid() -> None:
    """Print a fresh UUIDv4 for a new package. Preserve it across updates."""
    click.echo(str(uuid4()))


@main.group(name="prefix")
def prefix_group() -> None:
    """Browse the public reference prefix registry."""


@prefix_group.command(name="list")
def prefix_list() -> None:
    """List registered prefixes, including inactive entries."""
    print_json(PrefixRepository().list_all())


@prefix_group.command(name="show")
@click.argument("prefix")
def prefix_show(prefix: str) -> None:
    """Show the target and status of a four-digit prefix."""
    if not re.fullmatch(r"[0-9]{4}", prefix):
        raise click.BadParameter("Use four digits, including leading zeros.")
    row = PrefixRepository().get(prefix)
    if row is None:
        raise click.ClickException(f"Unknown prefix: {prefix}")
    print_json(row)


@prefix_group.command(name="add")
@click.argument("prefix")
@click.argument("entity")
@click.argument("database")
@click.argument("table")
@click.option("--extension", help="Owner of an allocated extension block.")
def prefix_add(prefix, entity, database, table, extension):
    """Register a permanent prefix and its logical target."""
    try:
        PrefixRepository().register(prefix, entity, database, table, extension)
    except ValueError as exc:
        raise click.ClickException(str(exc)) from exc
    click.echo(prefix)


@prefix_group.command(name="install-extension")
@click.argument("key")
@click.option("--preferred", default=6000, type=int)
def prefix_install_extension(key, preferred):
    """Reserve a legacy hundred-prefix block. Portal plugins allocate automatically."""
    try:
        start = PrefixRepository().install_extension(key, preferred)
    except ValueError as exc:
        raise click.ClickException(str(exc)) from exc
    click.echo(f"{key}: {start}-{start + 99}")


@main.group(name="view")
def view_group() -> None:
    """Inspect built-in navigation destinations."""


@view_group.command(name="list")
@click.option("--surface", type=click.Choice(["portal", "prvex", "ositium"]))
def view_list(surface: str | None) -> None:
    """List view references and required navigation context."""
    print_json([dict(ref=view.ref, **asdict(view)) for view in VIEWS
                if surface is None or view.surface == surface])


@main.command(name="lookup")
@click.argument("value")
def lookup_command(value: str) -> None:
    """Resolve a 1NT-ID, legacy reference, GTIN, OSP code, or link."""
    print_json(lookup_value(value))


@main.group(name="configure")
def configure_group() -> None:
    """Write local configuration files."""


@configure_group.command(name="mariadb")
@click.option("--output", default=".env", show_default=True, help="Output env file path.")
@click.option("--force", is_flag=True, help="Overwrite without asking.")
def configure_mariadb_command(output: str, force: bool) -> None:
    """Configure MariaDB backend settings."""
    configure_mariadb(Path(output), force=force)


@configure_group.command(name="sqlite")
@click.option("--output", default=".env", show_default=True, help="Output env file path.")
@click.option("--force", is_flag=True, help="Overwrite without asking.")
def configure_sqlite_command(output: str, force: bool) -> None:
    """Configure SQLite backend settings."""
    configure_sqlite(Path(output), force=force)


@main.group(name="sqlite")
def sqlite_group() -> None:
    """SQLite helper commands."""


@sqlite_group.command(name="init")
def sqlite_init_command() -> None:
    """Create configured SQLite database files and tables."""
    try:
        paths = initialize_configured_sqlite_databases()
        SettingsRepository().initialize_product_categories()
    except DatabaseUnavailable as exc:
        raise click.ClickException(str(exc)) from exc

    for path in paths:
        click.echo(str(path))


@main.group(name="product")
def product_group() -> None:
    """Product database commands."""


@product_group.command(name="get")
@click.argument("identifier")
def product_get_command(identifier: str) -> None:
    """Get a product by GTIN, EAN, UPC, or other identifier."""
    print_json(get_product_by_identifier(identifier))


@main.group(name="pdb")
def pdb_group() -> None:
    """Product database commands using the short PDB alias."""


@pdb_group.command(name="get")
@click.argument("selector")
@click.argument("target", required=False)
def pdb_get_command(selector: str, target: str | None) -> None:
    """Get products. Use: pdb get all, or pdb get <identifier>."""
    if selector == "all":
        print_json(list_products())
        return

    identifier = target if selector in {"id", "ref", "identifier"} and target else selector
    print_json(get_product_by_identifier(identifier))


@pdb_group.command(name="list")
@click.option("--category-id", multiple=True, type=click.IntRange(1, 2147483647))
@click.option("--deposit-cents", type=click.IntRange(1, 2147483647))
def pdb_list_command(category_id, deposit_cents) -> None:
    """List products matching any selected category and the optional per-container deposit."""
    if len(category_id) > 100:
        raise click.UsageError("Select at most 100 categories.")
    print_json(list_products(list(category_id), deposit_cents))


@pdb_group.command(name="categories")
@click.option("--prefix", help="Limit children to a main class.")
@click.option("--search", default="")
def pdb_categories(prefix, search):
    """Find category IDs by Finnish, English or custom label."""
    rows = SettingsRepository().list_product_category_records()
    parents = {row["id"]: row["public_prefix"] for row in rows}
    print_json([row for row in rows
                if (not prefix or parents.get(row["parent_id"]) == prefix)
                and any(search.casefold() in (row[key] or "").casefold()
                        for key in ("name", "name_en", "name_fi", "system_name"))])


@pdb_group.command(name="options")
def pdb_options():
    """List available product properties and deposit types."""
    print_json(product_options())


@pdb_group.command(name="find")
@click.argument("identifier")
def pdb_find_command(identifier: str) -> None:
    """Find a product by GTIN, EAN, UPC, or other identifier."""
    print_json(get_product_by_identifier(identifier))


@pdb_group.command(name="create")
@click.argument("source", type=click.File("r", encoding="utf-8"), default="-")
def pdb_create_command(source) -> None:
    """Create one product from a ProductInput JSON file or stdin."""
    try:
        product = ProductInput.model_validate_json(source.read())
        print_json(create_product(product))
    except ValueError as exc:
        raise click.ClickException(str(exc)) from exc


@pdb_group.group(name="brand")
def pdb_brand_group() -> None:
    """Brand, company, and manufacturer commands."""


@pdb_brand_group.command(name="list")
def pdb_brand_list_command() -> None:
    """Placeholder for listing brands."""
    click.echo("brand listing is not implemented yet")


@pdb_group.group(name="manufacturer")
def pdb_manufacturer_group() -> None:
    """Product manufacturer link commands."""


@pdb_manufacturer_group.command(name="add")
@click.argument("product_ref")
@click.argument("brand_id", type=int)
@click.option("--default", "is_default", is_flag=True, help="Set as product default.")
def pdb_manufacturer_add_command(
    product_ref: str,
    brand_id: int,
    is_default: bool,
) -> None:
    """Placeholder for adding a manufacturer link to a PDB product."""
    payload = {
        "product_ref": product_ref,
        "brand_id": brand_id,
        "is_default": is_default,
    }
    click.echo(f"product manufacturer link is not implemented yet: {json.dumps(payload)}")


@main.group(name="ast")
def ast_group() -> None:
    """Inventory and stock commands."""


@ast_group.command(name="list")
def ast_list_command() -> None:
    """List stock items."""
    print_json(list_stock_items())


@ast_group.command(name="add")
@click.argument("product_ref")
@click.option("--location-id", type=int, help="Stock location id.")
@click.option("--manufacturer-brand-id", type=int, help="Override manufacturer brand id.")
@click.option("--quantity", type=float, help="Initial/current quantity. Defaults from PDB product when omitted.")
@click.option("--quantity-unit", help="Quantity unit name or symbol, such as ml, l, g, kg, or pcs.")
@click.option("--weight", type=float, help="Initial measured weight.")
@click.option("--unit", help="Weight unit name or symbol, such as g, kg, or piece.")
@click.option("--expiry-date", type=click.DateTime(formats=["%Y-%m-%d"]), help="Date printed on the package.")
@click.option("--condition", "condition_name", help="Condition name.")
@click.option("--note", help="Optional note.")
def ast_add_command(
    product_ref: str,
    location_id: int | None,
    manufacturer_brand_id: int | None,
    quantity: float | None,
    quantity_unit: str | None,
    weight: float | None,
    unit: str | None,
    expiry_date: datetime | None,
    condition_name: str | None,
    note: str | None,
) -> None:
    """Add a PDB product into AST stock."""
    try:
        print_json(
            add_stock_item(
                product_ref=product_ref,
                stock_location_id=location_id,
                manufacturer_brand_id=manufacturer_brand_id,
                quantity=quantity,
                quantity_unit=quantity_unit,
                measured_weight=weight,
                weight_unit=unit,
                expiry_date=expiry_date.date() if expiry_date else None,
                condition_name=condition_name,
                note=note,
            )
        )
    except RuntimeError as exc:
        raise click.ClickException(str(exc)) from exc


@ast_group.command(name="get")
@click.argument("stock_item_ref")
def ast_get_command(stock_item_ref: str) -> None:
    """Placeholder for showing one stock item."""
    click.echo(f"stock item lookup is not implemented yet: {stock_item_ref}")


@ast_group.group(name="weight")
def ast_weight_group() -> None:
    """Stock item weight tracking commands."""


@ast_weight_group.command(name="add")
@click.argument("stock_item_ref")
@click.argument("measured_weight", type=float)
@click.option("--unit", help="Weight unit name or symbol, such as g, kg, or piece.")
@click.option("--note", help="Optional note.")
def ast_weight_add_command(
    stock_item_ref: str,
    measured_weight: float,
    unit: str | None,
    note: str | None,
) -> None:
    """Record a new measured weight for a stock item."""
    try:
        print_json(
            add_stock_weight(
                stock_item_ref=stock_item_ref,
                measured_weight=measured_weight,
                weight_unit=unit,
                note=note,
            )
        )
    except RuntimeError as exc:
        raise click.ClickException(str(exc)) from exc


@ast_weight_group.command(name="history")
@click.argument("stock_item_ref")
def ast_weight_history_command(stock_item_ref: str) -> None:
    """Show weight history for a stock item."""
    print_json(get_stock_weight_history(stock_item_ref))


@ast_group.group(name="qty")
def ast_quantity_group() -> None:
    """Stock item quantity tracking commands."""


@ast_quantity_group.command(name="set")
@click.argument("stock_item_ref")
@click.argument("quantity", type=float)
@click.option("--unit", help="Quantity unit name or symbol, such as ml, l, g, kg, or pcs.")
@click.option("--event-type", default="measurement", show_default=True)
@click.option("--note", help="Optional note.")
def ast_quantity_set_command(
    stock_item_ref: str,
    quantity: float,
    unit: str | None,
    event_type: str,
    note: str | None,
) -> None:
    """Set current remaining quantity and record history."""
    try:
        print_json(
            add_stock_quantity(
                stock_item_ref=stock_item_ref,
                quantity=quantity,
                unit=unit,
                event_type=event_type,
                note=note,
            )
        )
    except RuntimeError as exc:
        raise click.ClickException(str(exc)) from exc


@ast_quantity_group.command(name="history")
@click.argument("stock_item_ref")
def ast_quantity_history_command(stock_item_ref: str) -> None:
    """Show quantity history for a stock item."""
    print_json(get_stock_quantity_history(stock_item_ref))


@main.group(name="jrn")
def journal_group() -> None:
    """Journal commands."""


@journal_group.command(name="add")
@click.argument("text")
@click.option("--target", "-t", help="Optional target reference.")
def journal_add_command(text: str, target: str | None) -> None:
    """Add a quick journal note."""
    try:
        print_json(add_journal_entry(text, target_ref=target))
    except RuntimeError as exc:
        raise click.ClickException(str(exc)) from exc


@main.group(name="flt")
def fleet_group() -> None:
    """Fleet commands."""


@fleet_group.command(name="get")
@click.argument("target")
def fleet_get_command(target: str) -> None:
    """Placeholder for fleet lookup by registration, ref, or VIN."""
    click.echo(f"fleet lookup is not implemented yet: {target}")


@main.group(name="obs")
def observations_group() -> None:
    """Observation commands."""


@observations_group.group(name="oppor")
def oppor_group() -> None:
    """Oppor private hobby observation commands."""


@oppor_group.group(name="draw")
def oppor_draw_group() -> None:
    """Oppor draw ticket commands."""


@oppor_draw_group.command(name="add")
@click.option("--game", required=True, help="Draw game code.")
@click.option("--price", type=float, required=True, help="Ticket price.")
@click.option("--barcode", help="Ticket barcode.")
def oppor_draw_add_command(game: str, price: float, barcode: str | None) -> None:
    """Add an oppor draw ticket."""
    try:
        print_json(add_oppor_draw_ticket(game, price, barcode=barcode))
    except RuntimeError as exc:
        raise click.ClickException(str(exc)) from exc


if __name__ == "__main__":
    main()
