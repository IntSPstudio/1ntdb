from typing import Annotated

from pydantic import AliasChoices, BaseModel, ConfigDict, Field, StringConstraints


class ContactInput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=150)]
    email: Annotated[str, StringConstraints(strip_whitespace=True, max_length=254, pattern=r"^[^\s@]+@[^\s@]+$")] | None = None
    phone: Annotated[str, StringConstraints(strip_whitespace=True, max_length=50)] | None = None
    note: Annotated[str, StringConstraints(strip_whitespace=True, max_length=2000)] | None = None
    type_id: Annotated[int, Field(gt=0)] | None = None


class AddressInput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=255)]
    address1: Annotated[str, StringConstraints(strip_whitespace=True, max_length=255)] | None = None
    address2: Annotated[str, StringConstraints(strip_whitespace=True, max_length=255)] | None = None
    postcode: Annotated[str, StringConstraints(strip_whitespace=True, max_length=20)] | None = None
    city: Annotated[str, StringConstraints(strip_whitespace=True, max_length=100)] | None = None
    country: Annotated[str, StringConstraints(strip_whitespace=True, max_length=50)] | None = None
    type_id: Annotated[int, Field(gt=0)] | None = None
    group_ids: list[Annotated[int, Field(gt=0, le=2147483647)]] | None = Field(default=None, max_length=100)


class ProductCategoryInput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=150)]
    code: Annotated[str, StringConstraints(strip_whitespace=True, max_length=10)] | None = None
    parent_id: Annotated[int, Field(gt=0)] | None = None


class RegistryTypeInput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    display_name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=50)] = Field(
        validation_alias=AliasChoices("display_name", "name")
    )
