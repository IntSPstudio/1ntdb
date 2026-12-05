import re

from fastapi import HTTPException, status

from pyintapi.models.fleet import FuelInput, VehicleInput, VehicleSummary, VinDataInput
from pyintdb.repositories.fleet_repository import FleetRepository
from pyintdb.repositories.registry_repository import RegistryRepository
from pyintdb.repositories.user_repository import UserRepository


def list_vehicles(user_id: int | None = None) -> list[VehicleSummary]:
    vehicles = FleetRepository().list_vehicles()
    if user_id is None or not any(vehicle["owner_ref"] for vehicle in vehicles):
        return [_to_summary(vehicle) for vehicle in vehicles]
    contact_names = {f"9004-{row['id']}": row["name"] for row in RegistryRepository().list_contacts(user_id)}
    profile = UserRepository().get_profile(user_id)
    if profile and profile["contact_id"] is not None:
        own_ref = f"9004-{profile['contact_id']}"
        if own_ref in contact_names:
            vehicles.sort(key=lambda vehicle: vehicle["owner_ref"] != own_ref)
    return [_to_summary(vehicle, contact_names.get(vehicle["owner_ref"])) for vehicle in vehicles]


def create_vehicle(data: VehicleInput, user_id: int | None = None) -> VehicleSummary:
    owner = _vehicle_owner(data.owner_ref, user_id, required=True)
    vehicle = FleetRepository().create_vehicle(data.model_dump())
    return _to_summary(vehicle, owner)


def update_vehicle(vehicle_id: int, data: VehicleInput, user_id: int | None = None) -> VehicleSummary:
    owner = _vehicle_owner(data.owner_ref, user_id, required=True)
    omitted = {"cost_per_km_eur", "owner_ref", "vehicle_type_id"} - data.model_fields_set
    vehicle = FleetRepository().update_vehicle(vehicle_id, data.model_dump(exclude=omitted))
    if vehicle is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Vehicle was not found.",
        )
    if "owner_ref" in omitted:
        owner = _vehicle_owner(vehicle["owner_ref"], user_id)
    return _to_summary(vehicle, owner)


def _vehicle_owner(owner_ref: str | None, user_id: int | None, *, required: bool = False) -> str | None:
    if owner_ref is None:
        return None
    match = re.fullmatch(r"9004-([1-9][0-9]{0,9})", owner_ref)
    if match and user_id is not None:
        contact = RegistryRepository().get_contact(user_id, int(match[1]))
        if contact is not None:
            return contact["name"]
    if required:
        raise HTTPException(status_code=422, detail="Owner contact was not found.")
    return None


def record_fuel(data: FuelInput) -> dict:
    payload = data.model_dump(exclude={"address_id"})
    reference = re.fullmatch(r"9005-([1-9][0-9]{0,9})", data.location_ref or "")
    address_id = data.address_id or (int(reference[1]) if reference else None)
    if address_id is not None:
        stations = RegistryRepository().list_fuel_stations(address_id)
        if not stations:
            raise ValueError("Choose an address in the Fuel stations group.")
        if data.location_ref and data.location_ref != f"9005-{address_id}":
            raise ValueError("Choose one refueling location.")
        payload["location_ref"] = f"9005-{address_id}"
    return FleetRepository().record_fuel(payload)


def list_fuel_records() -> list[dict]:
    records = FleetRepository().list_fuel_records()
    if any((row["location_ref"] or "").startswith("9005-") for row in records):
        names = {f"9005-{row['id']}": row["name"] for row in RegistryRepository().list_addresses()}
        for row in records:
            row["location_name"] = names.get(row["location_ref"])
    return records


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
        public_ref=vehicle.get("public_ref") or f"9003-{vehicle['id']}",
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
        vin_ref=f"9840-{vehicle['vin_data_id']}" if vehicle.get("vin_data_id") else vehicle.get("vin_ref"),
        current_odometer_value=vehicle.get("current_odometer_value"),
        current_odometer_unit=vehicle.get("current_odometer_unit") or "km",
        cost_per_km_eur=vehicle.get("cost_per_km_eur"),
        status_id=vehicle["status_id"],
        note=vehicle.get("note"),
        extra_data=vehicle.get("extra_data"),
    )
