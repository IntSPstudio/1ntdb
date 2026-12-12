from typing import Annotated, Literal
import sqlite3

from fastapi import APIRouter, Depends, HTTPException

from pyintapi.core.auth import require_local_or_current_user
from pyintapi.models.fleet import FleetLookupInput, FuelInput, StationPriceInput, OdometerInput, VehicleInput, VehicleSummary
from pyintapi.services.fleet_service import (
    create_vehicle, delete_vehicle, list_fuel_records, list_vehicles, list_station_prices, record_station_prices, record_fuel, update_vehicle,
)
from pyintdb.core.db import mariadb
from pyintdb.repositories.fleet_repository import FleetNameConflict, FleetRepository
from pyintdb.repositories.registry_repository import RegistryRepository

router = APIRouter(prefix="/api/fleet", tags=["fleet"], dependencies=[Depends(require_local_or_current_user)])


@router.get("/vehicles/{vehicle_id}/services")
def vehicle_services(vehicle_id: int) -> list[dict]:
    return FleetRepository().list_vehicle_services(vehicle_id)


@router.get("/odometer")
def odometer_records() -> list[dict]:
    return FleetRepository().list_odometer_records()


@router.post("/odometer", dependencies=[Depends(require_local_or_current_user)])
def odometer_create(data: OdometerInput) -> dict:
    try:
        return FleetRepository().record_odometer(data.registration_number.strip().upper(), data.odometer_value, data.note, data.recorded_at_utc)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@router.post("/fuel")
def fuel_create(data: FuelInput, user: Annotated[dict, Depends(require_local_or_current_user)] = None) -> dict:
    try:
        return record_fuel(data, int(user["sub"]) if user else None)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@router.get("/fuel")
def fuel_records() -> list[dict]:
    return list_fuel_records()


@router.post("/station-prices", status_code=201)
def station_prices_create(data: StationPriceInput, user: Annotated[dict, Depends(require_local_or_current_user)] = None) -> dict:
    try:
        return {"created": record_station_prices(data, int(user["sub"]) if user else None)}
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@router.get("/station-prices")
def station_prices() -> list[dict]:
    return list_station_prices()


@router.get("/fuel-stations")
def fuel_stations() -> list[dict]:
    return RegistryRepository().list_fuel_stations()


@router.get("/vehicles", response_model=list[VehicleSummary])
def vehicles(user: dict = Depends(require_local_or_current_user)) -> list[VehicleSummary]:
    return list_vehicles(int(user["sub"]))


@router.post(
    "/vehicles",
    response_model=VehicleSummary,
    dependencies=[Depends(require_local_or_current_user)],
)
def vehicle_create(data: VehicleInput, user: dict = Depends(require_local_or_current_user)) -> VehicleSummary:
    return create_vehicle(data, int(user["sub"]))


@router.put("/vehicles/{vehicle_id}", response_model=VehicleSummary)
def vehicle_update(
    vehicle_id: int,
    data: VehicleInput,
    user: dict = Depends(require_local_or_current_user),
) -> VehicleSummary:
    return update_vehicle(vehicle_id, data, int(user["sub"]))


@router.delete("/vehicles/{vehicle_id}", status_code=204, dependencies=[Depends(require_local_or_current_user)])
def vehicle_delete(vehicle_id: int) -> None:
    delete_vehicle(vehicle_id)

LookupKind = Literal["types", "brands", "models", "body-types", "energy-sources"]
_integrity_errors = (sqlite3.IntegrityError,) + ((mariadb.IntegrityError,) if mariadb else ())


@router.get("/lookups")
def fleet_lookups() -> dict:
    return FleetRepository().list_lookups()


def _save_lookup(kind: LookupKind, data: FleetLookupInput, row_id: int | None = None) -> dict:
    try:
        return {"id": FleetRepository().save_lookup(kind, data.model_dump(), row_id)}
    except FleetNameConflict as exc:
        raise HTTPException(409, str(exc)) from exc
    except _integrity_errors as exc:
        raise HTTPException(409, "That Fleet settings record conflicts with an existing entry.") from exc


@router.post("/lookups/{kind}", status_code=201)
def create_lookup(kind: LookupKind, data: FleetLookupInput) -> dict:
    return _save_lookup(kind, data)


@router.put("/lookups/{kind}/{row_id}")
def update_lookup(kind: LookupKind, row_id: int, data: FleetLookupInput) -> dict:
    return _save_lookup(kind, data, row_id)
