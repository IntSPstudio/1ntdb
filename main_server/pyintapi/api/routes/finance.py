from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict

from pyintapi.core.auth import require_current_user
from pyintapi.models.contact import Identifier
from pyintapi.services.finance_service import set_event_counterparty
from pyintdb.repositories.finance_repository import FinanceRepository

router = APIRouter(prefix="/api/finance", tags=["finance"])


class CounterpartyInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    contact_id: Identifier | None


@router.get("/counterparties")
def counterparties(user: dict = Depends(require_current_user)):
    return FinanceRepository().list_counterparties(int(user["sub"]))


@router.put("/events/{event_id}/counterparty")
def update_counterparty(event_id: int, data: CounterpartyInput, user: dict = Depends(require_current_user)):
    try:
        row = set_event_counterparty(int(user["sub"]), event_id, data.contact_id)
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from exc
    if row is None:
        raise HTTPException(404, "Finance event was not found.")
    return row
