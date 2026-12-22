from decimal import Decimal, ROUND_HALF_UP
from datetime import date
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field, StringConstraints, field_validator, model_validator

from pyintapi.models.products import TareWeight
from pyintapi.models.stock_grid import StockBatch
from pyintdb.repositories.stock_repository import StockEditConflict
from pyintapi.core.auth import require_local_or_current_user
from pyintapi.core.settings import get_settings
from pyintapi.services.settings_service import resolve_entry_currency
from pyintapi.services.stock_service import add_stock_item, get_stock_weight_history, list_stock_items, list_stock_locations, save_stock_location
from pyintdb.repositories.stock_repository import DuplicateSerialNumber, StockLocationNotFound, StockRepository
from pyintdb.core.weights import kilograms, litres, net_weight
from pyintdb.repositories.product_repository import _decode_extra_data
from pyintdb.core.db import db_cursor

router = APIRouter(prefix="/api/stock", tags=["stock"], dependencies=[Depends(require_local_or_current_user)])

LocationName = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=150)]
LocationId = Annotated[int, Field(gt=0, le=2_147_483_647)]


class StockIdentity(BaseModel):
    packaged_at: date | None = None
    expiry_type: Literal["best_before", "use_by"] | None = None
    manufacturer: str | None = Field(default=None, max_length=150)
    condition_name: str | None = Field(default=None, max_length=100)
    made_in: str | None = Field(default=None, max_length=60)
    raw_material_countries: list[Annotated[str, Field(pattern="^[A-Z]{2}$")]] | None = None
    batch_number: str | None = Field(default=None, max_length=120)
    serial_number: str | None = Field(default=None, max_length=120)
    manufactured_at: date | None = None
    purchased_at: date | None = None

    @field_validator("batch_number", "serial_number")
    @classmethod
    def clean_number(cls, value):
        return value.strip() or None if value else None


class StockInput(StockIdentity):
    status_id: Literal[0, 1, 2, 3, 6, 12, 13, 15, 16] = 1
    info: str | None = Field(default=None, max_length=10000)
    class_prefix: str | None = Field(default=None, pattern=r"^[0-9]{4}$")
    subcategory: str | None = Field(default=None, max_length=150)
    expiry_date: date | None = None
    product_ref: str
    stock_location_id: LocationId | None = None
    quantity: float | None = None
    quantity_unit: str | None = None
    tare_weight: TareWeight | None = None
    measured_weight: float | None = None
    weight_unit: str | None = None
    note: str | None = None


class WeightInput(BaseModel):
    measured_weight: float
    weight_unit: str | None = None
    note: str | None = None


class PriceInput(BaseModel):
    product_id: int
    price: float
    currency: str | None = None
    location_ref: str | None = None
    price_date: str | None = None
    info: str | None = None


class LocationInput(BaseModel):
    location: LocationName | None = None
    stock_location_id: LocationId | None = None

    @model_validator(mode="after")
    def require_one_location(self):
        if (self.location is None) == (self.stock_location_id is None):
            raise ValueError("Choose a stock location by name or ID.")
        return self


class StockLocationInput(BaseModel):
    name: LocationName
    address_id: LocationId | None = None


class StockStatusInput(BaseModel):
    status_id: int


@router.get("")
def stock_list() -> list[dict]:
    return list_stock_items()


@router.patch("/cells")
def edit_stock_cells(data: StockBatch) -> dict:
    try:
        StockRepository().edit_cells([row.model_dump(exclude_unset=True) for row in data.rows])
    except (StockEditConflict, DuplicateSerialNumber) as error:
        raise HTTPException(409, str(error)) from error
    except ValueError as error:
        raise HTTPException(422, str(error)) from error
    return {"updated": len(data.rows)}


@router.get("/locations")
def stock_location_list() -> list[dict]:
    return list_stock_locations()


@router.post("/locations")
def stock_location_create(data: StockLocationInput) -> dict:
    return _save_stock_location(data)


@router.put("/locations/{location_id}")
def stock_location_rename(location_id: int, data: StockLocationInput) -> dict:
    return _save_stock_location(data, location_id)


def _save_stock_location(data: StockLocationInput, location_id: int | None = None) -> dict:
    try:
        location = save_stock_location(data.name, data.address_id, location_id=location_id,
                                       change_address="address_id" in data.model_fields_set)
    except LookupError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    if location is None:
        raise HTTPException(status_code=404, detail="Stock location was not found.")
    return location


@router.get("/units")
def unit_list() -> list[dict]:
    settings = get_settings()
    with db_cursor(settings.db_products) as cur:
        cur.execute("SELECT id, name, symbol FROM units WHERE status_id != 4 ORDER BY name")
        return cur.fetchall()


@router.post("")
def stock_create(data: StockInput) -> dict:
    try:
        metadata = data.model_dump(mode="json", exclude_unset=True, include={
            "packaged_at", "expiry_type", "manufacturer", "made_in", "raw_material_countries", "info", "status_id",
        })
        return add_stock_item(data.product_ref, metadata=metadata, condition_name=data.condition_name, batch_number=data.batch_number, serial_number=data.serial_number,
                              manufactured_at=data.manufactured_at, purchased_at=data.purchased_at, class_prefix=data.class_prefix, subcategory=data.subcategory, stock_location_id=data.stock_location_id,
                              measured_weight=data.measured_weight, weight_unit=data.weight_unit,
                              tare_weight=data.tare_weight, inherit_tare="tare_weight" not in data.model_fields_set,
                              expiry_date=data.expiry_date, quantity=data.quantity, quantity_unit=data.quantity_unit, note=data.note)
    except DuplicateSerialNumber as exc:
        raise HTTPException(409, str(exc)) from exc
    except StockLocationNotFound as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except RuntimeError as exc:
        if isinstance(exc.__cause__, ValueError):
            raise HTTPException(422, str(exc)) from exc
        raise


@router.get("/{stock_item_id}/weight-history")
def weight_history(stock_item_id: int) -> list[dict]:
    return get_stock_weight_history(str(stock_item_id))


@router.post("/{stock_item_id}/weight")
def weight_add(stock_item_id: int, data: WeightInput) -> dict:
    from pyintapi.services.stock_service import add_stock_weight
    try:
        return add_stock_weight(str(stock_item_id), data.measured_weight, data.weight_unit, data.note)
    except RuntimeError as exc:
        if isinstance(exc.__cause__, ValueError):
            raise HTTPException(422, str(exc)) from exc
        raise


class StockDetailsInput(StockStatusInput, StockIdentity):
    expiry_date: date | None = None
    tare_weight: TareWeight | None = None
    info: str = Field(max_length=10000)
    note: str = Field(max_length=10000)


@router.put("/{stock_item_id}/details")
def update_details(stock_item_id: int, data: StockDetailsInput) -> dict:
    if data.status_id not in {0, 1, 2, 3, 6, 12, 13, 15, 16}:
        raise HTTPException(status_code=422, detail="Unsupported stock status.")
    try:
        details = data.model_dump(mode="json", exclude_unset=True, exclude={"status_id"})
        return StockRepository().update_status(stock_item_id, data.status_id, details)
    except DuplicateSerialNumber as exc:
        raise HTTPException(409, str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(404, str(exc)) from exc


@router.get("/{stock_item_id}/status-history")
def status_history(stock_item_id: int) -> list[dict]:
    with db_cursor(get_settings().db_products) as cur:
        cur.execute("""SELECT status_id, changed_at FROM stock_status_log
                       WHERE stock_item_id = ? ORDER BY id DESC""", (stock_item_id,))
        return cur.fetchall()


@router.get("/{stock_item_id}/location-history")
def location_history(stock_item_id: int) -> list[dict]:
    with db_cursor(get_settings().db_products) as cur:
        cur.execute("""SELECT from_location_id, to_location_id, happened_at FROM stock_movements
                       WHERE stock_item_id = ? AND movement_type = 'location_update' AND status_id != 4
                       ORDER BY happened_at DESC, id DESC""", (stock_item_id,))
        return cur.fetchall()


@router.put("/{stock_item_id}/status")
def stock_status_update(stock_item_id: int, data: StockStatusInput) -> dict:
    allowed_statuses = {0, 1, 2, 3, 6, 12, 13, 15, 16}
    if data.status_id not in allowed_statuses:
        raise HTTPException(status_code=422, detail="Unsupported stock status.")
    try:
        return StockRepository().update_status(stock_item_id, data.status_id)
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@router.put("/{stock_item_id}/location")
def location_update(stock_item_id: int, data: LocationInput) -> dict:
    try:
        return StockRepository().update_location(stock_item_id, data.location, location_id=data.stock_location_id)
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc


def _comparison_prices(price, quantity, unit):
    result = {}
    for key, amount in (("price_per_kg", kilograms(quantity, unit)), ("price_per_l", litres(quantity, unit))):
        result[key] = (Decimal(str(price)) / amount).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP) if amount else None
    return result


@router.get("/prices")
def price_list() -> list[dict]:
    settings = get_settings()
    with db_cursor(settings.db_products) as cur:
        cur.execute("""SELECT pp.id, pp.product_id, p.name AS product_name, pp.price, pp.currency,
                              pp.location_ref, pp.price_date, pp.info, pp.quantity_value, u.symbol AS unit
                       FROM product_prices pp JOIN products p ON p.id = pp.product_id
                       LEFT JOIN units u ON u.id = pp.unit_id WHERE pp.status_id != 4
                       ORDER BY pp.price_date DESC, pp.id DESC""")
        rows = cur.fetchall()
        for row in rows:
            row.update(_comparison_prices(row["price"], row.pop("quantity_value"), row.pop("unit")))
        return rows


@router.get("/price-locations")
def price_locations() -> list[dict]:
    """Return company locations and addresses in the Shops group for price entries."""
    settings = get_settings()
    with db_cursor(settings.db_main) as cur:
        cur.execute("""
            SELECT l.id, l.name, l.city, COALESCE(lg.display_name, lg.name) AS group_name
            FROM locations l
            LEFT JOIN location_types lt ON lt.id = l.type_id
            LEFT JOIN location_groups lg ON lg.id = l.group_id
            WHERE l.status_id != 4 AND (lt.builtin_key = 'company' OR lg.builtin_key = 'shops' OR EXISTS (
                SELECT 1 FROM location_group_memberships m JOIN location_groups g ON g.id = m.group_id
                WHERE m.location_id = l.id AND m.status_id <> 4 AND g.builtin_key = 'shops'
            ))
            ORDER BY lg.name, l.city, l.name
        """)
        return cur.fetchall()


@router.post("/prices")
def price_add(data: PriceInput, user: Annotated[dict, Depends(require_local_or_current_user)]) -> dict:
    currency = resolve_entry_currency(data.currency, int(user["sub"]))
    settings = get_settings()
    with db_cursor(settings.db_products) as cur:
        cur.execute("""SELECT p.qty_value, u.symbol, p.extra_data FROM products p
                       LEFT JOIN units u ON u.id = p.unit_id WHERE p.id = ? AND p.status_id != 4""", (data.product_id,))
        product = cur.fetchone()
        if not product:
            raise HTTPException(404, "Product not found.")
        quantity, unit = product["qty_value"], product["symbol"]
        if litres(quantity, unit) is None:
            quantity, unit = net_weight(quantity, unit, _decode_extra_data(product["extra_data"]) or {})
        cur.execute("""INSERT INTO product_prices (product_id, price, currency, location_ref, price_date,
                           source_type, info, quantity_value, unit_id)
                       VALUES (?, ?, ?, ?, COALESCE(?, CURRENT_TIMESTAMP), 'manual', ?, ?,
                               (SELECT id FROM units WHERE symbol = ? ORDER BY id LIMIT 1))""",
                    (data.product_id, data.price, currency, data.location_ref, data.price_date, data.info,
                     str(quantity) if quantity is not None else None, unit))
        return {"id": cur.lastrowid, **data.model_dump(), "currency": currency,
                **_comparison_prices(data.price, quantity, unit)}
