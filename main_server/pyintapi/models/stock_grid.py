from datetime import date
from decimal import Decimal
from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field, model_validator

Amount = Annotated[Decimal, Field(ge=0, max_digits=12, decimal_places=3, allow_inf_nan=False)]
RowId = Annotated[int, Field(strict=True, gt=0, le=2147483647)]


class StockCells(BaseModel):
    model_config = ConfigDict(extra="forbid")
    current_quantity: Amount | None = None
    measured_weight: Amount | None = None
    stock_location_id: RowId | None = None
    expiry_date: date | None = None
    batch_number: str | None = Field(default=None, max_length=120)
    serial_number: str | None = Field(default=None, max_length=120)
    condition_name: str | None = Field(default=None, max_length=100)
    note: str | None = Field(default=None, max_length=10000)


class StockEdit(BaseModel):
    model_config = ConfigDict(extra="forbid")
    id: RowId
    before: StockCells
    after: StockCells
    quantity_unit: str | None = Field(default=None, max_length=50)
    weight_unit: str | None = Field(default=None, max_length=50)

    @model_validator(mode="after")
    def check_cells(self):
        keys = self.after.model_fields_set
        if not keys or keys != self.before.model_fields_set:
            raise ValueError("Provide the original and new value for every edited cell.")
        for key in keys & {"current_quantity", "measured_weight", "stock_location_id"}:
            if getattr(self.after, key) is None:
                raise ValueError("Measurements and locations cannot be cleared.")
        for key in keys & {"serial_number", "batch_number", "condition_name"}:
            value = getattr(self.after, key)
            if value is not None:
                setattr(self.after, key, value.strip() or None)
        return self


class StockBatch(BaseModel):
    model_config = ConfigDict(extra="forbid")
    rows: list[StockEdit] = Field(min_length=1, max_length=500)

    @model_validator(mode="after")
    def unique_rows(self):
        if len({row.id for row in self.rows}) != len(self.rows):
            raise ValueError("Each inventory item must occur only once.")
        return self
