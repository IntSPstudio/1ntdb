from fastapi import APIRouter, Depends, HTTPException

from pyintapi.core.auth import require_current_user
from pyintapi.models.contact import Identifier
from pyintapi.models.orders import OrderInput, OrderUpdate, PaymentInput
from pyintapi.services import order_service
from pyintdb.repositories import order_repository

router = APIRouter(prefix="/api/orders", tags=["orders"])


@router.get("")
def orders(user: dict = Depends(require_current_user)):
    return order_service.list_orders(int(user["sub"]))


@router.post("", status_code=201)
def create(data: OrderInput, user: dict = Depends(require_current_user)):
    try:
        return order_service.create_order(int(user["sub"]), data)
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from exc


@router.put("/{order_id}")
def update(order_id: Identifier, data: OrderUpdate, user: dict = Depends(require_current_user)):
    try:
        result = order_service.update_order(int(user["sub"]), order_id, data)
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from exc
    if result is None:
        raise HTTPException(409, "Order changed or unavailable for editing. Reload the order list.")
    return result


def _resolve(user, order_id, paid_on, revision=None):
    try:
        result = order_repository.resolve(int(user["sub"]), order_id, paid_on, revision)
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from exc
    if result is None:
        raise HTTPException(404, "Pending order was not found.")
    return result


@router.post("/{order_id}/confirm")
def confirm(order_id: Identifier, data: PaymentInput, user: dict = Depends(require_current_user)):
    return _resolve(user, order_id, data.paid_on, data.revision)


@router.post("/{order_id}/dismiss")
def dismiss(order_id: Identifier, user: dict = Depends(require_current_user), revision: Identifier | None = None):
    return _resolve(user, order_id, None, revision)
