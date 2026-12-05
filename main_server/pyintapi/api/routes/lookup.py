from fastapi import APIRouter, Depends

from pyintapi.core.auth import require_local_or_current_user
from pyintapi.models.lookup import LookupResponse
from pyintapi.services.lookup_service import lookup_value

router = APIRouter(prefix="/api", tags=["lookup"], dependencies=[Depends(require_local_or_current_user)])


@router.get("/lookup/{value}", response_model=LookupResponse)
def lookup(
    value: str,
    _user: dict = Depends(require_local_or_current_user),
) -> LookupResponse:
    return lookup_value(value)
