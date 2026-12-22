from datetime import date
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from pyintapi.models.contact import Identifier, Text


class OrderLine(BaseModel):
    model_config = ConfigDict(extra="forbid")
    description: Text
    product_id: Identifier | None = None
    quantity: int = Field(strict=True, ge=1, le=10000)
    unit_price_minor: int | None = Field(default=None, strict=True, ge=0, le=1_000_000_000)


class OrderInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    title: Text
    order_type: Literal["online_purchase", "pickup_delivery", "shipped_sale"]
    store_name: Text | None = None
    store_address_id: Identifier | None = None
    party_contact_id: Identifier | None = None
    counterparty: Text | None = None
    ordered_on: date | None = None
    expected_on: date | None = None
    note: str | None = Field(default=None, max_length=2000)
    currency: Literal["EUR", "SEK", "USD", "GBP", "NOK", "DKK"] = "EUR"
    review: bool = False
    document_ids: list[Identifier] | None = Field(default=None, max_length=30)
    items: list[OrderLine] = Field(min_length=1, max_length=200)


class EditedLine(OrderLine):
    id: Identifier | None = None


class OrderUpdate(OrderInput):
    revision: Identifier
    items: list[EditedLine] = Field(min_length=1, max_length=200)


class PaymentInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    paid_on: date
    revision: Identifier | None = None
