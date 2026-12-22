from typing import Literal
from decimal import Decimal
from typing import Annotated

from pydantic import AwareDatetime, BaseModel, Field, StringConstraints, field_validator

KilometerCost = Annotated[Decimal, Field(ge=0, max_digits=10, decimal_places=4)]


class VehicleSummary(BaseModel):
    id: int
    vehicle_type_id: int | None = Field(default=None, gt=0)
    body_type_id: int | None = Field(default=None, gt=0)
    public_ref: str | None = None
    registration_number: str | None = None
    owner_name: str | None = None
    owner_ref: str | None = None
    owner_contact_name: str | None = None
    brand: str | None = None
    model: str | None = None
    energy_source_id: int | None = Field(default=None, gt=0)
    fuel_type: str | None = None
    vin: str | None = None
    vin_ref: str | None = None
    starting_odometer_unit: str | None = None
    starting_odometer_value: int | None = Field(default=None, ge=0, le=2147483647)
    current_odometer_value: int | None = None
    current_odometer_unit: str | None = "km"
    cost_per_km_eur: Decimal | None = None
    status_id: int
    note: str | None = None
    extra_data: dict | None = None


class VehicleInput(BaseModel):
    model_config = dict(extra="forbid")
    vehicle_type_id: int | None = Field(default=None, gt=0)
    body_type_id: int | None = Field(default=None, gt=0)
    public_ref: str | None = None
    registration_number: str | None = None
    owner_name: str | None = None
    owner_ref: Annotated[str, StringConstraints(pattern=r"^[0-9]{4}-[1-9][0-9]{0,9}$")] | None = None
    brand: str | None = None
    model: str | None = None
    vin: str | None = None
    vin_ref: str | None = None
    starting_odometer_value: int | None = Field(default=None, ge=0, le=2147483647)
    current_odometer_value: int | None = None
    note: str | None = None
    extra_data: dict | None = None


class VinDataInput(BaseModel):
    odometer_unit: Literal["km", "mi"] = "km"
    body_type_id: int | None = Field(default=None, gt=0)
    vin: str | None = Field(default=None, max_length=50)
    model_variant: str | None = Field(default=None, max_length=255)
    brand: str | None = None
    model: str | None = None
    model_year: int | None = None
    energy_source_id: int | None = Field(default=None, gt=0)
    fuel_type: str | None = None
    registered_person_count: int | None = Field(default=None, ge=1, le=2147483647)
    engine_type: str | None = None
    engine_kw: float | None = None
    engine_hp: float | None = None
    data_source: str | None = "manual"
    note: str | None = None
    body_type: str | None = None
    torque: str | None = None
    engine_induction: str | None = None
    engine_displacement: float | None = None
    engine_code: str | None = None
    engine_cylinders: int | None = None
    engine_info: str | None = None
    transmission_gears: int | None = None
    transmission_type: str | None = None
    transmission_info: str | None = None
    range_value: str | None = None
    exterior_color: str | None = None
    interior_color: str | None = None
    length_value: float | None = None
    battery_capacity: float | None = None
    battery_type: str | None = None
    charging_ac: str | None = None
    charging_dc: str | None = None
    motor_count: int | None = None
    motor_combined_power: float | None = None
    wheel_size: str | None = None
    tire_size: str | None = None
    equipment: str | None = None
    features: str | None = None
    info: str | None = None
    model_info: str | None = None


class OdometerInput(BaseModel):
    registration_number: str
    odometer_value: int = Field(ge=0)
    recorded_at_utc: AwareDatetime | None = None
    note: str | None = None


class FuelInput(BaseModel):
    registration_number: str
    odometer_value: int | None = Field(default=None, ge=0)
    full_tank: bool = False
    model_config = dict(extra='forbid')
    fueled_at_utc: AwareDatetime | None = None
    quantity: float | None = Field(default=None, ge=0, allow_inf_nan=False)
    energy_source_id: int | None = Field(default=None, gt=0)
    fuel_type: str | None = None
    unit: str | None = "l"
    total_price: float | None = Field(default=None, allow_inf_nan=False)
    currency: Annotated[str, StringConstraints(strip_whitespace=True, pattern=r"^[A-Z]{3}$")] | None = None
    trip_meter_value: Decimal | None = Field(default=None, ge=0, max_digits=10, decimal_places=2)
    reported_consumption_l_per_100km: Decimal | None = Field(default=None, ge=0, max_digits=8, decimal_places=3)
    reported_cost_per_km_eur: KilometerCost | None = None
    location_ref: Annotated[str, StringConstraints(strip_whitespace=True, max_length=30)] | None = None
    address_id: Annotated[int, Field(gt=0, le=2147483647)] | None = None
    product_ref: str | None = None
    note: str | None = None

    @field_validator("total_price")
    @classmethod
    def receipt_total(cls, value: float | None) -> float | None:
        return abs(value) if value is not None else None


class FleetLookupInput(BaseModel):
    unit: Literal["l", "kWh", "kg"] = "l"
    name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=150)]
    code: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=50)] | None = None
    brand_id: int | None = Field(default=None, gt=0)


class StationPriceItem(BaseModel):
    energy_source_id: int = Field(gt=0)
    unit_price: Decimal = Field(gt=0, max_digits=12, decimal_places=4)


class StationPriceInput(BaseModel):
    address_id: int = Field(gt=0)
    observed_at: AwareDatetime
    source: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)] = "logger"
    currency: Annotated[str, StringConstraints(strip_whitespace=True, pattern=r"^[A-Z]{3}$")] | None = None
    prices: list[StationPriceItem] = Field(min_length=1, max_length=100)
