from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict

from pyintapi.core.auth import require_current_user
from pyintapi.models.contact import Identifier
from pyintapi.models.payment_registry import AccountInput, CardInput
from pyintapi.services.finance_service import set_event_counterparty
from pyintdb.repositories.finance_repository import FinanceRepository

router = APIRouter(prefix="/api/finance", tags=["finance"])


class CounterpartyInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    contact_id: Identifier | None


@router.get("/transactions")
def transactions(user: dict = Depends(require_current_user)):
    return FinanceRepository().transactions(int(user["sub"]))


@router.get("/payment-registry")
def payment_registry(user: dict = Depends(require_current_user)):
    return FinanceRepository().payment_registry(int(user["sub"]))


def _save_entry(user, data, entry_id=None):
    try:
        result = FinanceRepository().save_payment_entry(int(user["sub"]), entry_id, data.model_dump())
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from exc
    if not result:
        raise HTTPException(404, "Registry entry was not found.")
    return result


@router.post("/accounts", status_code=201)
def create_account(data: AccountInput, user: dict = Depends(require_current_user)):
    return _save_entry(user, data)


@router.put("/accounts/{entry_id}")
def update_account(entry_id: Identifier, data: AccountInput, user: dict = Depends(require_current_user)):
    return _save_entry(user, data, entry_id)


@router.post("/cards", status_code=201)
def create_card(data: CardInput, user: dict = Depends(require_current_user)):
    return _save_entry(user, data)


@router.put("/cards/{entry_id}")
def update_card(entry_id: Identifier, data: CardInput, user: dict = Depends(require_current_user)):
    return _save_entry(user, data, entry_id)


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
