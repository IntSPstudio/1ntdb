from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query

from pyintapi.core.auth import require_current_user
from pyintapi.models.timtra import Command, Event, Start
from pyintapi.services import timtra

router = APIRouter(prefix="/api/timtra", tags=["Timtra"])
User = Annotated[dict, Depends(require_current_user)]
Zone = Annotated[str | None, Query(max_length=100, pattern=r"^[A-Za-z0-9_+/-]+$")]


def _command(user, action, data, zone=None):
    try:
        return timtra.command(int(user["sub"]), action, data, zone)
    except timtra.Conflict as exc:
        raise HTTPException(409, str(exc)) from exc


@router.get("/state")
def state(user: User, totals: bool = False, zone: Zone = None) -> dict:
    try:
        return timtra.state(int(user["sub"]), totals, zone)
    except timtra.Conflict as exc:
        raise HTTPException(409, str(exc)) from exc


@router.get("/log")
def history(user: User, limit: Annotated[int, Query(ge=1, le=500)] = 100) -> dict:
    return timtra.history(int(user["sub"]), limit)


@router.post("/login")
def login(data: Command, user: User) -> dict:
    return _command(user, "login", data)


@router.post("/logout")
def logout(data: Command, user: User) -> dict:
    return _command(user, "logout", data)


@router.post("/start")
def start(data: Start, user: User, zone: Zone = None) -> dict:
    return _command(user, "start", data, zone)


@router.post("/stop")
def stop(data: Command, user: User) -> dict:
    return _command(user, "stop", data)


@router.post("/event")
def event(data: Event, user: User) -> dict:
    return _command(user, "event", data)
