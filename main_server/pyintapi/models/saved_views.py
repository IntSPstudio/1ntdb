from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator

ColumnKey = Literal["reference", "name", "brand", "category", "identifier", "quantity",
                    "product_ref", "weight", "location", "expiry_date"]
INVENTORY_ONLY = {"product_ref", "weight", "location", "expiry_date"}


class TableColumn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    key: ColumnKey
    width: int = Field(strict=True, ge=72, le=800)
    visible: bool = Field(strict=True)


class TableFilters(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    query: str = Field(default="", max_length=160)
    category_id: int | None = Field(default=None, strict=True, ge=1, le=2147483647)
    subcategory_id: int | None = Field(default=None, strict=True, ge=1, le=2147483647)
    deposit: str = Field(default="", pattern=r"^(?:|any|[0-9]{1,9})$")
    columns: dict[ColumnKey, Annotated[str, Field(max_length=100)]] = Field(default_factory=dict)
    layout: list[TableColumn] = Field(default_factory=list, max_length=10)
    sort_key: ColumnKey | None = None
    direction: Literal["asc", "desc"] = "asc"
    width_mode: Literal["fixed", "content", "max"] = "fixed"
    address: str = Field(default="", pattern=r"^(?:|[1-9][0-9]{0,9})$")
    grouping: Literal["shelf", "category", "none"] = "shelf"


class FavoriteInput(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    name: str = Field(min_length=1, max_length=80)
    sort_order: int = Field(default=0, strict=True, ge=0, le=999999)
    view_number: Literal[1101, 1110]
    filters: TableFilters

    @model_validator(mode="after")
    def check_layout(self):
        filters = self.filters
        keys = {column.key for column in filters.layout}
        if len(keys) != len(filters.layout):
            raise ValueError("Each column can appear only once.")
        if keys and not any(column.visible for column in filters.layout):
            raise ValueError("Show at least one column.")
        if self.view_number == 1101:
            used = keys | set(filters.columns) | {filters.sort_key}
            if used & INVENTORY_ONLY or filters.address or filters.grouping != "shelf":
                raise ValueError("Inventory options are unavailable in the catalog.")
        return self


class Favorite(FavoriteInput):
    id: int
