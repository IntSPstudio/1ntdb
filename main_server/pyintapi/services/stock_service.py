from datetime import date

from pyintdb.repositories.registry_repository import RegistryRepository
from pyintdb.repositories.prefix_repository import PrefixRepository
from pyintdb.repositories.stock_repository import StockRepository, stock_address_id


def list_stock_items() -> list[dict]:
    items = StockRepository().list_items()
    if items:
        prefix = PrefixRepository().entity_prefix("stock_item")
        for item in items:
            item["public_ref"] = f"{prefix}-{item['id']}"
    return items


def list_stock_locations() -> list[dict]:
    locations = StockRepository().list_locations()
    names = {row["id"]: row["name"] for row in RegistryRepository().list_addresses()} if any(
        stock_address_id(row["location_ref"]) for row in locations
    ) else {}
    prefix = _stock_location_prefix() if locations else None
    return [_location_with_address(row, names.get(stock_address_id(row["location_ref"])), prefix) for row in locations]


def save_stock_location(name: str, address_id: int | None, *, location_id: int | None = None,
                        change_address: bool = True) -> dict | None:
    registry = RegistryRepository()
    if change_address and address_id is not None and registry.get_address_name(address_id) is None:
        raise LookupError("Address was not found.")
    repository = StockRepository()
    location_ref = str(address_id) if address_id is not None else None
    if location_id is None:
        location = repository.create_location(name, location_ref)
    else:
        location = repository.rename_location(location_id, name, location_ref=location_ref, change_address=change_address)
    if location is None:
        return None
    linked_id = stock_address_id(location["location_ref"])
    address_name = registry.get_address_name(linked_id) if linked_id is not None else None
    return _location_with_address(location, address_name, _stock_location_prefix())


def _stock_location_prefix() -> str | None:
    return next((row["prefix"] for row in PrefixRepository().list_system()
                 if row["entity_name"] == "stock_location" and row["status_id"] == 1), None)


def _location_with_address(location: dict, address_name: str | None, prefix: str | None) -> dict:
    result = {"id": location["id"], "name": location["name"],
              "public_ref": f"{prefix}-{location['id']}" if prefix else None}
    if location["location_ref"]:
        result.update(location_ref=location["location_ref"], address_id=stock_address_id(location["location_ref"]),
                      address_name=address_name)
    return result


def add_stock_item(
    product_ref: str,
    stock_location_id: int | None = None,
    manufacturer_brand_id: int | None = None,
    measured_weight: float | None = None,
    weight_unit: str | None = None,
    quantity: float | None = None,
    quantity_unit: str | None = None,
    condition_name: str | None = None,
    class_prefix: str | None = None,
    subcategory: str | None = None,
    note: str | None = None,
    expiry_date: date | None = None,
    tare_weight: float | None = None,
    inherit_tare: bool = True,
    metadata: dict | None = None,
    batch_number=None, serial_number=None, manufactured_at=None, purchased_at=None,
) -> dict:
    return StockRepository().add_item(
        batch_number=batch_number, serial_number=serial_number, manufactured_at=manufactured_at, purchased_at=purchased_at,
        expiry_date=expiry_date, tare_weight=tare_weight, inherit_tare=inherit_tare, metadata=metadata,
        product_ref=product_ref,
        stock_location_id=stock_location_id,
        manufacturer_brand_id=manufacturer_brand_id,
        measured_weight=measured_weight,
        weight_unit=weight_unit,
        quantity=quantity,
        quantity_unit=quantity_unit,
        condition_name=condition_name,
        class_prefix=class_prefix, subcategory=subcategory,
        note=note,
    )


def add_stock_weight(
    stock_item_ref: str,
    measured_weight: float,
    weight_unit: str | None = None,
    note: str | None = None,
) -> dict:
    return StockRepository().add_weight(
        stock_item_ref=stock_item_ref,
        measured_weight=measured_weight,
        weight_unit=weight_unit,
        note=note,
    )


def get_stock_weight_history(stock_item_ref: str) -> list[dict]:
    return StockRepository().weight_history(stock_item_ref)


def add_stock_quantity(
    stock_item_ref: str,
    quantity: float,
    unit: str | None = None,
    event_type: str = "measurement",
    note: str | None = None,
) -> dict:
    return StockRepository().add_quantity(
        stock_item_ref=stock_item_ref,
        quantity=quantity,
        unit=unit,
        event_type=event_type,
        note=note,
    )


def get_stock_quantity_history(stock_item_ref: str) -> list[dict]:
    return StockRepository().quantity_history(stock_item_ref)
