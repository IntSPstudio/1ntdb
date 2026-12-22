from datetime import date
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field

from pyintapi.models.contact import Identifier, Text
from pyintapi.models.file_bank import ReceiptDraft

Money = Annotated[int, Field(strict=True, ge=0, le=1_000_000_000_000)]


class ExpenseLine(BaseModel):
    model_config = ConfigDict(extra="forbid")
    description: Text
    product_id: Identifier | None = None
    quantity: int = Field(default=1, strict=True, ge=1, le=10000)
    unit_price_minor: Money | None = None


class ExpenseInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    kind: Literal["general", "groceries", "restaurant", "entertainment", "accommodation",
                  "travel", "parking", "vehicle", "healthcare", "subscription", "other"] = "general"
    title: Text | None = None
    paid_on: date
    paid_time: str | None = Field(default=None, pattern=r"^([01][0-9]|2[0-3]):[0-5][0-9]$")
    amount_minor: Money = Field(gt=0)
    currency: str = Field(default="EUR", pattern=r"^[A-Z]{3}$")
    charged_minor: Money | None = Field(default=None, gt=0)
    tip_minor: Money | None = None
    persons: int | None = Field(default=None, ge=1, le=10000)
    activity: Text | None = None
    venue: Text | None = None
    address_id: Identifier | None = None
    payment_method: Literal["cash", "debit", "credit", "transfer", "mobile", "other"] | None = None
    account_id: Identifier | None = None
    card_id: Identifier | None = None
    class_id: Identifier | None = None
    budget_id: Identifier | None = None
    project_id: Identifier | None = None
    receipt_id: Identifier | None = None
    new_receipt: ReceiptDraft | None = None
    note: str | None = Field(default=None, max_length=4000)
    items: list[ExpenseLine] = Field(default_factory=list, max_length=200)
    pending: bool = Field(default=False, strict=True)


class ExpenseUpdate(ExpenseInput):
    revision: Identifier
