from fastapi import APIRouter, Depends

from pyintapi.core.auth import require_local_or_current_user
from pyintapi.models.lookup import LookupResponse, SearchInput, SearchResponse
from pyintapi.services.lookup_service import lookup_value
from pyintapi.services.search_service import ScanKind, search_records

router = APIRouter(prefix="/api", tags=["lookup"], dependencies=[Depends(require_local_or_current_user)])


@router.get("/lookup/{value}", response_model=LookupResponse)
def lookup(
    value: str,
    _user: dict = Depends(require_local_or_current_user),
) -> LookupResponse:
    return lookup_value(value, user_id=int(_user["sub"]))


@router.post("/lookup", response_model=LookupResponse)
def lookup_by_body(data: SearchInput, user: dict = Depends(require_local_or_current_user)) -> LookupResponse:
    return lookup_value(data.query, user_id=int(user["sub"]))


@router.post("/search", response_model=SearchResponse)
def search(
    data: SearchInput,
    user: dict = Depends(require_local_or_current_user),
    kind: ScanKind | None = None,
) -> SearchResponse:
    return search_records(data.query, int(user["sub"]), kind)
