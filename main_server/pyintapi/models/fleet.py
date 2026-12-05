from typing import Literal
from decimal import Decimal
from typing import Annotated

from pydantic import AwareDatetime, BaseModel, Field, StringConstraints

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
    current_odometer_value: int | None = None
    current_odometer_unit: str | None = "km"
    cost_per_km_eur: Decimal | None = None
    status_id: int
    note: str | None = None
    extra_data: dict | None = None


class VehicleInput(BaseModel):
    vehicle_type_id: int | None = Field(default=None, gt=0)
    body_type_id: int | None = Field(default=None, gt=0)
    public_ref: str | None = None
    registration_number: str | None = None
    owner_name: str | None = None
    owner_ref: Annotated[str, StringConstraints(pattern=r"^9004-[1-9][0-9]{0,9}$")] | None = None
    brand: str | None = None
    model: str | None = None
    vin: str | None = None
    vin_ref: str | None = None
    current_odometer_value: int | None = None
    current_odometer_unit: str | None = "km"
    cost_per_km_eur: KilometerCost | None = None
    note: str | None = None
    extra_data: dict | None = None


class VinDataInput(BaseModel):
    body_type_id: int | None = Field(default=None, gt=0)
    vin: str | None = Field(default=None, max_length=50)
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
    odometer_value: int | None = None
    full_tank: bool = False
    fueled_at: str | None = None
    fueled_at_utc: AwareDatetime | None = None
    quantity: float | None = None
    energy_source_id: int | None = Field(default=None, gt=0)
    fuel_type: str | None = None
    unit: str | None = "l"
    total_price: float | None = None
    currency: str | None = "EUR"
    cost_per_km_eur: KilometerCost | None = None
    location_ref: Annotated[str, StringConstraints(strip_whitespace=True, max_length=30)] | None = None
    address_id: Annotated[int, Field(gt=0, le=2147483647)] | None = None
    product_ref: str | None = None
    note: str | None = None

class FleetLookupInput(BaseModel):
    unit: Literal["l", "kWh", "kg"] = "l"
    name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=150)]
    code: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=50)] | None = None
    brand_id: int | None = Field(default=None, gt=0)
