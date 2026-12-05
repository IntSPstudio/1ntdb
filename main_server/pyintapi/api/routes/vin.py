from fastapi import APIRouter, Depends
from pyintapi.models.fleet import VinDataInput

from pyintapi.core.auth import require_local_or_current_user
from pyintapi.services.fleet_service import get_vin_data, list_vin_data, save_vin_data

router = APIRouter(prefix="/api/vin", tags=["vin"], dependencies=[Depends(require_local_or_current_user)])


@router.get("", dependencies=[Depends(require_local_or_current_user)])
def vins_list() -> list[dict]:
    return list_vin_data()


@router.post("", dependencies=[Depends(require_local_or_current_user)])
def vin_create(data: VinDataInput) -> dict:
    return save_vin_data(data)


@router.put("/{vin}", dependencies=[Depends(require_local_or_current_user)])
def vin_update(vin: str, data: VinDataInput) -> dict:
    return save_vin_data(data, vin)


@router.get("/{vin}", dependencies=[Depends(require_local_or_current_user)])
def vin_lookup(vin: str) -> dict:
    return get_vin_data(vin)
