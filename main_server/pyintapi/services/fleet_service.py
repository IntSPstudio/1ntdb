import re
from decimal import Decimal, ROUND_HALF_UP

from fastapi import HTTPException, status

from pyintdb.repositories.prefix_repository import PrefixRepository
from pyintapi.services.settings_service import resolve_entry_currency
from pyintapi.models.fleet import FuelInput, StationPriceInput, VehicleInput, VehicleSummary, VinDataInput
from pyintdb.repositories.fleet_repository import FleetRepository
from pyintdb.repositories.registry_repository import RegistryRepository
from pyintdb.repositories.user_repository import UserRepository


def list_vehicles(user_id: int | None = None) -> list[VehicleSummary]:
    vehicles = FleetRepository().list_vehicles()
    costs = _calculate_fuel_metrics(FleetRepository().list_fuel_records())
    for vehicle in vehicles:
        vehicle["cost_per_km_eur"] = costs.get(vehicle["id"])
    if user_id is None or not any(vehicle["owner_ref"] for vehicle in vehicles):
        return [_to_summary(vehicle) for vehicle in vehicles]
    prefix = PrefixRepository().entity_prefix("contact")
    contact_names = {f"{prefix}-{row['id']}": row["name"] for row in RegistryRepository().list_contacts(user_id)}
    profile = UserRepository().get_profile(user_id)
    if profile and profile["contact_id"] is not None:
        own_ref = f"{prefix}-{profile['contact_id']}"
        if own_ref in contact_names:
            vehicles.sort(key=lambda vehicle: vehicle["owner_ref"] != own_ref)
    return [_to_summary(vehicle, contact_names.get(vehicle["owner_ref"])) for vehicle in vehicles]


def create_vehicle(data: VehicleInput, user_id: int | None = None) -> VehicleSummary:
    owner = _vehicle_owner(data.owner_ref, user_id, required=True)
    vehicle = FleetRepository().create_vehicle(data.model_dump())
    return _to_summary(vehicle, owner)


def update_vehicle(vehicle_id: int, data: VehicleInput, user_id: int | None = None) -> VehicleSummary:
    owner = _vehicle_owner(data.owner_ref, user_id, required=True)
    omitted = {"owner_ref", "vehicle_type_id", "current_odometer_value", "starting_odometer_value"} - data.model_fields_set
    vehicle = FleetRepository().update_vehicle(vehicle_id, data.model_dump(exclude=omitted))
    if vehicle is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Vehicle was not found.",
        )
    if "owner_ref" in omitted:
        owner = _vehicle_owner(vehicle["owner_ref"], user_id)
    vehicle["cost_per_km_eur"] = _calculate_fuel_metrics(FleetRepository().list_fuel_records()).get(vehicle_id)
    return _to_summary(vehicle, owner)


def _vehicle_owner(owner_ref: str | None, user_id: int | None, *, required: bool = False) -> str | None:
    if owner_ref is None:
        return None
    prefix = PrefixRepository().entity_prefix("contact")
    match = re.fullmatch(rf"{prefix}-([1-9][0-9]{{0,9}})", owner_ref)
    if match and user_id is not None:
        contact = RegistryRepository().get_contact(user_id, int(match[1]))
        if contact is not None:
            return contact["name"]
    if required:
        raise HTTPException(status_code=422, detail="Owner contact was not found.")
    return None


def record_fuel(data: FuelInput, user_id: int | None = None) -> dict:
    payload = data.model_dump(exclude={"address_id"})
    payload["currency"] = resolve_entry_currency(data.currency, user_id)
    prefix = PrefixRepository().entity_prefix("location") if data.address_id or data.location_ref else None
    reference = re.fullmatch(rf"{prefix}-([1-9][0-9]{{0,9}})", data.location_ref or "")
    address_id = data.address_id or (int(reference[1]) if reference else None)
    if address_id is not None:
        stations = RegistryRepository().list_fuel_stations(address_id)
        if not stations:
            raise ValueError("Choose an address in the Fuel stations group.")
        if data.location_ref and data.location_ref != f"{prefix}-{address_id}":
            raise ValueError("Choose one refueling location.")
        payload["location_ref"] = f"{prefix}-{address_id}"
    for field in ("trip_meter_value", "reported_consumption_l_per_100km", "reported_cost_per_km_eur"):
        if payload[field] is not None:
            payload[field] = str(payload[field])
    review = None
    if user_id and data.total_price:
        amount = int((Decimal(str(data.total_price)) * 100).to_integral_value(rounding=ROUND_HALF_UP))
        if 0 < amount <= 1_000_000_000_000:
            review = dict(user_id=user_id, amount_minor=amount, address_id=address_id,
                          venue=stations[0]["name"] if address_id else data.location_ref)
    created = FleetRepository().record_fuel(payload, review)
    return next(row for row in list_fuel_records() if row["id"] == created["id"])


def _calculate_fuel_metrics(records: list[dict]) -> dict[int, Decimal]:
    totals = {}
    # Repository order is newest first, with id as a stable timestamp tie-breaker.
    intervals = {}
    for row in reversed(records):
        row["calculated_consumption_l_per_100km"] = None
        row["calculated_cost_per_km_eur"] = None
        key = (row["vehicle_id"], row["energy_source_id"] or row["fuel_type"], row["unit"])
        reading_km = row["odometer_value"]
        if row["odometer_unit"] == "mi" and reading_km is not None:
            reading_km *= Decimal("1.609344")
        elif row["odometer_unit"] != "km":
            reading_km = None
        if key in intervals:
            start, liters, euros = intervals[key]
            quantity, price = row["quantity"], row["total_price"]
            liters = liters + Decimal(str(quantity)) if liters is not None and quantity is not None else None
            euros = euros + Decimal(str(price)) if euros is not None and price is not None and (row["currency"] or "").upper() == "EUR" else None
            intervals[key] = (start, liters, euros)
            end = reading_km
            if row["full_tank"] and start is not None and end is not None and end > start:
                distance = end - start
                if liters is not None and row["unit"] == "l":
                    row["calculated_consumption_l_per_100km"] = round(liters * 100 / distance, 3)
                if euros is not None:
                    row["calculated_cost_per_km_eur"] = round(euros / distance, 4)
                    vehicle_id = row["vehicle_id"]
                    cost, km = totals.get(vehicle_id, (Decimal(0), 0))
                    totals[vehicle_id] = (cost + euros, km + distance)
        if row["full_tank"]:
            intervals[key] = (reading_km, Decimal(0), Decimal(0))
    return {vehicle_id: round(cost / km, 4) for vehicle_id, (cost, km) in totals.items()}


def list_fuel_records() -> list[dict]:
    records = FleetRepository().list_fuel_records()
    _calculate_fuel_metrics(records)
    if any(row["location_ref"] for row in records):
        prefix = PrefixRepository().entity_prefix("location")
        names = {f"{prefix}-{row['id']}": row["name"] for row in RegistryRepository().list_addresses()}
        for row in records:
            row["location_name"] = names.get(row["location_ref"])
    return records


def record_station_prices(data: StationPriceInput, user_id: int | None = None) -> int:
    if not RegistryRepository().list_fuel_stations(data.address_id):
        raise ValueError("Choose an address in the Fuel stations group.")
    if len({item.energy_source_id for item in data.prices}) != len(data.prices):
        raise ValueError("Choose each fuel type only once.")
    payload = data.model_dump()
    payload["currency"] = resolve_entry_currency(data.currency, user_id)
    return FleetRepository().record_station_prices(payload)


def list_station_prices() -> list[dict]:
    rows = FleetRepository().list_station_prices()
    if rows:
        names = {row["id"]: row["name"] for row in RegistryRepository().list_addresses()}
        prefix = PrefixRepository().entity_prefix("location")
        for row in rows:
            row["location_ref"] = f"{prefix}-{row['address_id']}"
            row["location_name"] = names.get(row["address_id"])
    return rows


def delete_vehicle(vehicle_id: int) -> None:
    if not FleetRepository().delete_vehicle(vehicle_id):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Vehicle was not found.")


def get_vin_data(vin: str) -> dict:
    row = FleetRepository().get_vin(vin)
    if row is None:
        return {
            "found": False,
            "vin": vin,
            "message": "VIN was not found.",
        }
    return {
        **row,
        "found": True,
        "vin": row.get("vin"),
        "brand": row.get("brand"),
        "model": row.get("model"),
        "model_year": row.get("model_year"),
        "fuel_type": row.get("fuel_type"),
        "engine_type": row.get("engine_type"),
        "engine_kw": row.get("engine_kw"),
        "engine_hp": row.get("engine_hp"),
        "data_source": row.get("data_source"),
        "vehicle_public_ref": row.get("vehicle_public_ref"),
        "registration_number": row.get("registration_number"),
    }


def save_vin_data(data: VinDataInput, identifier: str | None = None) -> dict:
    row = FleetRepository().save_vin_data(data.model_dump(exclude_unset=True), identifier)
    return {
        **row,
        "found": True,
        "vin": row.get("vin"),
        "brand": row.get("brand"),
        "model": row.get("model"),
        "model_year": row.get("model_year"),
        "fuel_type": row.get("fuel_type"),
        "engine_type": row.get("engine_type"),
        "engine_kw": row.get("engine_kw"),
        "engine_hp": row.get("engine_hp"),
        "data_source": row.get("data_source"),
    }


def list_vin_data() -> list[dict]:
    return FleetRepository().list_vin_data()


def _to_summary(vehicle: dict, owner_contact_name: str | None = None) -> VehicleSummary:
    return VehicleSummary(
        id=vehicle["id"],
        public_ref=vehicle.get("public_ref") or f"{PrefixRepository().entity_prefix('vehicle')}-{vehicle['id']}",
        registration_number=vehicle.get("registration_number"),
        owner_name=vehicle.get("owner_name"),
        owner_ref=vehicle.get("owner_ref"),
        owner_contact_name=owner_contact_name,
        vehicle_type_id=vehicle.get("vehicle_type_id"),
        body_type_id=vehicle.get("body_type_id"),
        brand=vehicle.get("brand"),
        model=vehicle.get("model"),
        vin=vehicle.get("vin"),
        energy_source_id=vehicle.get("energy_source_id"),
        fuel_type=vehicle.get("fuel_type"),
        vin_ref=f"{PrefixRepository().vin_prefix()}-{vehicle['vin_data_id']}" if vehicle.get("vin_data_id") else vehicle.get("vin_ref"),
        starting_odometer_unit=vehicle.get("starting_odometer_unit"),
        starting_odometer_value=vehicle.get("starting_odometer_value"),
        current_odometer_value=vehicle.get("current_odometer_value"),
        current_odometer_unit=vehicle.get("current_odometer_unit") or "km",
        cost_per_km_eur=vehicle.get("cost_per_km_eur"),
        status_id=vehicle["status_id"],
        note=vehicle.get("note"),
        extra_data=vehicle.get("extra_data"),
    )
