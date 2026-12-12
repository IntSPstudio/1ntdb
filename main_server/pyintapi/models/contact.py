import re
from datetime import date
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, field_validator, model_validator

Text = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=255)]
Identifier = Annotated[int, Field(gt=0, le=2147483647)]


class ContactFields(BaseModel):
    model_config = ConfigDict(extra="forbid")


class PersonDetails(ContactFields):
    given_names: Text | None = None
    call_name: Text | None = None
    surname: Text | None = None
    nickname: Text | None = None
    birth_surname: Text | None = None
    former_names: Text | None = None
    birth_date: Text | None = None
    birthplace: Text | None = None
    name_day: Text | None = None
    death_date: date | None = None
    native_language: Text | None = None
    hobbies: Text | None = None
    occupations: Text | None = None

    @field_validator("birth_date", "name_day")
    @classmethod
    def calendar_day(cls, value, info):
        if value is None:
            return value
        full = "2000-" + value if len(value) == 5 else value
        if info.field_name == "name_day" and len(value) != 5:
            raise ValueError("Use MM-DD for a name day.")
        if date.fromisoformat(full).isoformat() != full:
            raise ValueError("Use YYYY-MM-DD or MM-DD.")
        return value


class OrganizationDetails(ContactFields):
    legal_name: Text | None = None
    organization_type: Text | None = None
    trading_names: Text | None = None
    business_id: Text | None = None
    website: Text | None = None
    iban: Text | None = None
    customer_reference: Text | None = None


class ContactContext(ContactFields):
    preferred_channel: Text | None = None
    communication_language: Text | None = None
    roles: Text | None = None
    first_meeting: Text | None = None
    first_met_on: date | None = None
    contact_frequency: Text | None = None
    last_contact_on: date | None = None


class ContactChannel(ContactFields):
    kind: Literal["phone", "email", "social", "website"]
    label: Text | None = None
    value: Text

    @model_validator(mode="after")
    def valid_channel(self):
        if self.kind == "email" and not re.fullmatch(r"[^\s@]+@[^\s@]+", self.value):
            raise ValueError("Invalid email address.")
        return self


class DatedLink(ContactFields):
    starts_on: date | None = None
    ends_on: date | None = None

    @model_validator(mode="after")
    def ordered_dates(self):
        if self.starts_on and self.ends_on and self.starts_on > self.ends_on:
            raise ValueError("The end date must follow the start date.")
        return self


class ContactAddress(DatedLink):
    location_id: Identifier
    label: Text | None = None


class ContactRelation(DatedLink):
    related_id: Identifier
    kind: Literal["spouse", "sibling", "parent", "relative", "friend", "employer", "member", "contact_person"]
    label: Text | None = None
