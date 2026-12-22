from fastapi import APIRouter, Depends, HTTPException

from pyintapi.core.auth import require_current_user
from pyintapi.models.contact import Identifier
from pyintapi.models.expenses import ExpenseInput, ExpenseUpdate
from pyintapi.services import expense_service
from pyintdb.repositories import expense_repository

router = APIRouter(prefix="/api/finance/expenses", tags=["finance"])


@router.get("/options")
def options(user: dict = Depends(require_current_user), expense_id: Identifier | None = None):
    return expense_service.options(int(user["sub"]), expense_id)


@router.get("")
def expenses(pending: bool = False, user: dict = Depends(require_current_user)):
    return expense_repository.list_expenses(int(user["sub"]), pending)


def _save(user, data, expense_id=None):
    try:
        return expense_service.save(int(user["sub"]), data, expense_id)
    except expense_repository.ExpenseConflict as exc:
        raise HTTPException(409, "Expense changed or unavailable. Reopen the list.") from exc
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from exc


@router.post("", status_code=201)
def create(data: ExpenseInput, user: dict = Depends(require_current_user)):
    return _save(user, data)


@router.put("/{expense_id}")
def update(expense_id: Identifier, data: ExpenseUpdate, user: dict = Depends(require_current_user)):
    return _save(user, data, expense_id)
