from pydantic import BaseModel


class ProductSummary(BaseModel):
    id: int
    public_id: str | None = None
    name: str
    brand: str | None = None
    category: str | None = None
    identifier: str | None = None
    identifier_display: str | None = None
    identifier_type: str | None = None
    unit_symbol: str | None = None
    qty_value: float | None = None
    default_budget_ref: str | None = None
    made_in: str | None = None
    info: str | None = None
    note: str | None = None
    status_id: int
    extra_data: dict | None = None


class ProductInput(BaseModel):
    name: str
    brand: str | None = None
    category: str | None = None
    identifier: str | None = None
    identifier_type: str | None = "ean13"
    qty_value: float | None = None
    unit_symbol: str | None = None
    default_budget_ref: str | None = None
    made_in: str | None = None
    info: str | None = None
    note: str | None = None
    extra_data: dict | None = None


class ProductLookupResponse(BaseModel):
    found: bool
    identifier: str
    identifier_type: str | None = None
    product: ProductSummary | None = None
    message: str | None = None
