from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator


class MapSettings(BaseModel):
    model_config = ConfigDict(extra="forbid")
    provider: Literal["off", "local", "osm"]


class MapTile(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    z: int = Field(ge=0, le=22)
    x: int = Field(ge=0)
    y: int = Field(ge=0)

    @model_validator(mode="after")
    def check_grid(self) -> "MapTile":
        if max(self.x, self.y) >= 1 << self.z:
            raise ValueError("Tile outside zoom grid.")
        return self


class GeocodingSettings(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    enabled: bool


class AddressQuery(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True, strict=True)
    address1: str = Field(min_length=2, max_length=255, pattern=r"[0-9]")
    postcode: str = Field(default="", pattern=r"^([0-9]{5})?$", max_length=5)
    city: str = Field(default="", max_length=100)
    country: str = Field(default="", max_length=50)

    @model_validator(mode="after")
    def check_country(self) -> "AddressQuery":
        if self.country.casefold() not in ("", "suomi", "finland", "fi", "fin", "åland", "ahvenanmaa", "ax"):
            raise ValueError("Only Finnish addresses are supported.")
        return self
