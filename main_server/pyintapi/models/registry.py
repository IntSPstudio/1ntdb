from typing import Annotated, Literal

from pydantic import AliasChoices, BaseModel, ConfigDict, Field, model_validator, StrictBool, StringConstraints

from pyintapi.models.contact import (
    ContactAddress, ContactChannel, ContactContext, ContactRelation, OrganizationDetails, PersonDetails,
)


class ContactInput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    show_in_search: StrictBool = True
    name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=150)]
    email: Annotated[str, StringConstraints(strip_whitespace=True, max_length=254, pattern=r"^[^\s@]+@[^\s@]+$")] | None = None
    phone: Annotated[str, StringConstraints(strip_whitespace=True, max_length=50)] | None = None
    note: Annotated[str, StringConstraints(strip_whitespace=True, max_length=2000)] | None = None
    type_id: Annotated[int, Field(gt=0)] | None = None
    kind: Literal["person", "organization"] | None = None
    person: PersonDetails | None = None
    organization: OrganizationDetails | None = None
    context: ContactContext | None = None
    channels: list[ContactChannel] | None = Field(default=None, max_length=100)
    addresses: list[ContactAddress] | None = Field(default=None, max_length=100)
    relations: list[ContactRelation] | None = Field(default=None, max_length=100)


class AddressInput(BaseModel):
    lat: Annotated[float, Field(strict=True, ge=-90, le=90)] | None = None
    lon: Annotated[float, Field(strict=True, ge=-180, le=180)] | None = None

    @model_validator(mode="after")
    def check_coordinates(self) -> "AddressInput":
        if (self.lat is None) != (self.lon is None) or ("lat" in self.model_fields_set) != ("lon" in self.model_fields_set):
            raise ValueError("Supply both latitude and longitude or clear both.")
        return self

    model_config = ConfigDict(extra="forbid")

    show_in_search: StrictBool = True
    name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=255)]
    address1: Annotated[str, StringConstraints(strip_whitespace=True, max_length=255)] | None = None
    address2: Annotated[str, StringConstraints(strip_whitespace=True, max_length=255)] | None = None
    postcode: Annotated[str, StringConstraints(strip_whitespace=True, max_length=20)] | None = None
    city: Annotated[str, StringConstraints(strip_whitespace=True, max_length=100)] | None = None
    country: Annotated[str, StringConstraints(strip_whitespace=True, max_length=50)] | None = None
    type_id: Annotated[int, Field(gt=0)] | None = None
    group_ids: list[Annotated[int, Field(gt=0, le=2147483647)]] | None = Field(default=None, max_length=100)


class ProductCategoryInput(BaseModel):
    name_en: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=150)] | None = None
    name_fi: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=150)] | None = None
    public_prefix: Annotated[str, StringConstraints(pattern=r"^[0-9]{4}$")] | None = None
    model_config = ConfigDict(extra="forbid")

    name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=150)]
    code: Annotated[str, StringConstraints(strip_whitespace=True, max_length=10)] | None = None
    parent_id: Annotated[int, Field(gt=0)] | None = None


class RegistryTypeInput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    display_name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=50)] = Field(
        validation_alias=AliasChoices("display_name", "name")
    )


CountryCode = Annotated[str, StringConstraints(strip_whitespace=True, to_upper=True, min_length=2, max_length=2, pattern=r"^[a-zA-Z]{2}$")]
CountryName = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=50)]


class CountryInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    code: CountryCode
    name_fi: CountryName
    name_en: CountryName


class PostalCodeInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    country_code: CountryCode
    postcode: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=20)]
    city: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]
