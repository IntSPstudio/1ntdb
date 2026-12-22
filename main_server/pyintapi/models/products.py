from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, TypeAdapter, field_validator, model_validator

from pyintdb.core.barcodes import compact_product_code

TareWeight = Annotated[float, Field(ge=0, le=999999999.999, allow_inf_nan=False)]


CategoryName = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=150)]
Key = Annotated[str, Field(pattern=r"^[a-z][a-z0-9_]{0,49}$")]
CategoryId = Annotated[int, Field(gt=0, le=2147483647, strict=True)]
Nutrient = Annotated[float, Field(ge=0, le=999999.999, allow_inf_nan=False)]


class DepositInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    deposit_type: Key
    quantity: int = Field(default=1, ge=1, le=100000, strict=True)


class ProductDeposit(DepositInput):
    amount_cents: int
    currency: str
    total_cents: int


class Nutrition(BaseModel):
    model_config = ConfigDict(extra="forbid")
    basis: str = Field(pattern=r"^100(ml|g)$")
    caffeine_mg: Nutrient | None = None
    sugars_g: Nutrient | None = None
    energy_kcal: Nutrient | None = None
    protein_g: Nutrient | None = None

    @model_validator(mode="after")
    def require_value(self):
        if all(value is None for value in self.model_dump(exclude={"basis"}).values()):
            raise ValueError("Provide at least one nutrient.")
        return self


class ProductIdentifier(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    identifier: str = Field(min_length=1, max_length=50)
    identifier_type: str = Field(min_length=1, max_length=20)

    @field_validator("identifier")
    @classmethod
    def normalize(cls, value):
        return compact_product_code(value)


class ProductSummary(BaseModel):
    weight_tracking: bool = False
    class_prefix: str | None = None
    subcategory_ids: list[int] = Field(default_factory=list)
    properties: list[str] = Field(default_factory=list)
    deposit: ProductDeposit | None = None
    nutrition: Nutrition | None = None
    volume_l: float | None = None
    net_weight_kg: float | None = None
    category_id: int | None = None
    id: int
    public_id: str | None = None
    name: str
    brand: str | None = None
    default_manufacturer: str | None = Field(default=None, max_length=150)
    category: str | None = None
    identifier: str | None = None
    identifiers: list[ProductIdentifier] = Field(default_factory=list)
    identifier_display: str | None = None
    identifier_type: str | None = None
    unit_symbol: str | None = None
    default_shelf_life_days: int | None = Field(default=None, ge=0, le=2_147_483_647, strict=True)
    qty_value: float | None = None
    default_budget_ref: str | None = None
    made_in: str | None = None
    info: str | None = None
    note: str | None = None
    status_id: int
    extra_data: dict | None = None


class ProductInput(BaseModel):
    weight_tracking: bool | None = Field(default=None, strict=True)
    new_subcategories: list[CategoryName] = Field(default_factory=list, max_length=100)
    subcategory_ids: list[CategoryId] | None = Field(default=None, max_length=100)
    properties: list[Key] | None = Field(default=None, max_length=100)
    deposit: DepositInput | None = None
    nutrition: Nutrition | None = None

    class_prefix: str | None = Field(default=None, pattern=r"^[0-9]{4}$")
    subcategory: str | None = Field(default=None, max_length=150)
    name: str
    brand: str | None = None
    default_manufacturer: str | None = Field(default=None, max_length=150)
    category: str | None = None
    identifiers: list[ProductIdentifier] | None = None
    identifier: str | None = Field(default=None, max_length=50)
    identifier_type: str | None = Field(default="ean13", max_length=20)

    @model_validator(mode="after")
    def validate_identifiers(self):
        if self.identifiers is not None:
            if self.identifier:
                raise ValueError("Use either identifiers or identifier.")
            if len({item.identifier for item in self.identifiers}) != len(self.identifiers):
                raise ValueError("Enter each identifier only once.")
        elif self.identifier and not self.identifier.strip():
            raise ValueError("Enter a non-empty identifier.")
        return self

    default_shelf_life_days: int | None = Field(default=None, ge=0, le=2_147_483_647, strict=True)
    qty_value: float | None = None
    unit_symbol: str | None = None
    default_budget_ref: str | None = None
    made_in: str | None = None
    info: str | None = None
    note: str | None = None
    extra_data: dict | None = None

    @model_validator(mode="after")
    def validate_categories(self):
        if self.new_subcategories and (self.subcategory_ids is None or
                                       len(self.new_subcategories) + len(self.subcategory_ids) > 100):
            raise ValueError("Provide subcategory_ids and select at most 100 subcategories.")
        if self.subcategory_ids is not None:
            if not self.class_prefix or self.subcategory or self.category:
                raise ValueError("Use subcategory_ids with class_prefix and without category names.")
            if len(set(self.subcategory_ids)) != len(self.subcategory_ids):
                raise ValueError("Select each subcategory only once.")
        if self.properties and len(set(self.properties)) != len(self.properties):
            raise ValueError("Select each property only once.")
        return self

    @field_validator("extra_data")
    @classmethod
    def validate_tare_weight(cls, data):
        if data and data.get("tare_weight") is not None:
            data = {**data, "tare_weight": TypeAdapter(TareWeight).validate_python(data["tare_weight"])}
        return data


class ProductLookupResponse(BaseModel):
    found: bool
    identifier: str
    identifier_type: str | None = None
    product: ProductSummary | None = None
    message: str | None = None
