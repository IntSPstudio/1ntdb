import re
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

from pyintapi.models.contact import Identifier


class RegistryEntry(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    name: str = Field(min_length=1, max_length=160)
    active: bool = Field(default=True, strict=True)

    @field_validator("name")
    @classmethod
    def check_label(cls, value: str) -> str:
        if len(re.sub(r"\D", "", value)) > 8:
            raise ValueError("Use a nickname without a full account or card number.")
        return value


class AccountInput(RegistryEntry):
    account_type: Literal["current", "savings", "credit", "cash", "other"]
    currency: str = Field(pattern=r"^[A-Z]{3}$")


class CardInput(RegistryEntry):
    card_type: Literal["debit", "credit"]
    account_id: Identifier
    last_four: str | None = Field(default=None, pattern=r"^[0-9]{4}$")
