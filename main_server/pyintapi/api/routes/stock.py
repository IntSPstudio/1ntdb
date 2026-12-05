from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field, StringConstraints, model_validator

from pyintapi.core.auth import require_local_or_current_user
from pyintapi.core.settings import get_settings
from pyintapi.services.stock_service import add_stock_item, get_stock_weight_history, list_stock_items, list_stock_locations, save_stock_location
from pyintdb.repositories.stock_repository import StockLocationNotFound, StockRepository
from pyintdb.core.db import db_cursor

router = APIRouter(prefix="/api/stock", tags=["stock"], dependencies=[Depends(require_local_or_current_user)])

LocationName = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=150)]
LocationId = Annotated[int, Field(gt=0, le=2_147_483_647)]


class StockInput(BaseModel):
    product_ref: str
    stock_location_id: LocationId | None = None
    quantity: float | None = None
    quantity_unit: str | None = None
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
    currency: str = "EUR"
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
        return add_stock_item(data.product_ref, stock_location_id=data.stock_location_id,
                              measured_weight=data.measured_weight, weight_unit=data.weight_unit,
                              quantity=data.quantity, quantity_unit=data.quantity_unit, note=data.note)
    except StockLocationNotFound as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@router.get("/{stock_item_id}/weight-history")
def weight_history(stock_item_id: int) -> list[dict]:
    return get_stock_weight_history(f"2008-{stock_item_id}")


@router.post("/{stock_item_id}/weight")
def weight_add(stock_item_id: int, data: WeightInput) -> dict:
    from pyintapi.services.stock_service import add_stock_weight
    return add_stock_weight(f"2008-{stock_item_id}", data.measured_weight, data.weight_unit, data.note)


@router.put("/{stock_item_id}/status")
def stock_status_update(stock_item_id: int, data: StockStatusInput) -> dict:
    allowed_statuses = {0, 1, 2, 3, 6, 12, 13, 15}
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


@router.get("/prices")
def price_list() -> list[dict]:
    settings = get_settings()
    with db_cursor(settings.db_products) as cur:
        cur.execute("SELECT pp.id, pp.product_id, p.name AS product_name, pp.price, pp.currency, pp.location_ref, pp.price_date, pp.info FROM product_prices pp JOIN products p ON p.id=pp.product_id WHERE pp.status_id != 4 ORDER BY pp.price_date DESC, pp.id DESC")
        return cur.fetchall()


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
def price_add(data: PriceInput) -> dict:
    settings = get_settings()
    with db_cursor(settings.db_products) as cur:
        cur.execute("INSERT INTO product_prices (product_id, price, currency, location_ref, price_date, source_type, info) VALUES (?, ?, ?, ?, COALESCE(?, CURRENT_TIMESTAMP), 'manual', ?)", (data.product_id, data.price, data.currency, data.location_ref, data.price_date, data.info))
        return {"id": cur.lastrowid, **data.model_dump()}
