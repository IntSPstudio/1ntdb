from collections import defaultdict, deque
from time import monotonic
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException, Request, status
from pydantic import BaseModel, ConfigDict, Field, StringConstraints

from pyintapi.services.auth_service import authenticate_user
from pyintapi.core.auth import require_current_user
from pyintdb.repositories.registry_repository import RegistryRepository
from pyintdb.repositories.user_repository import UserRepository

router = APIRouter(prefix="/api", tags=["auth"])
_login_failures: dict[str, deque[float]] = defaultdict(deque)


class LoginRequest(BaseModel):
    username: str = Field(min_length=1, max_length=100)
    password: str = Field(min_length=1, max_length=256)


class LoginResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    username: str


@router.post("/login", response_model=LoginResponse)
def login(data: LoginRequest, request: Request) -> LoginResponse:
    remote = request.client.host if request.client else "unknown"
    attempts = _login_failures[remote]
    now = monotonic()
    while attempts and now - attempts[0] > 300:
        attempts.popleft()
    if len(attempts) >= 5:
        raise HTTPException(status_code=429, detail="Too many failed sign-in attempts. Try again in a few minutes.")
    token = authenticate_user(data.username, data.password)
    if token is None:
        attempts.append(now)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid username or password.",
        )
    _login_failures.pop(remote, None)
    return LoginResponse(access_token=token, username=data.username)


@router.get("/auth/me")
def current_user(user: dict = Depends(require_current_user)) -> dict:
    profile = UserRepository().get_profile(int(user["sub"]))
    if profile is None:
        raise HTTPException(status_code=404, detail="User profile not found.")
    return profile


class ProfileInput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    display_name: Annotated[str, StringConstraints(strip_whitespace=True, max_length=100)] | None = None
    language: Literal["en", "fi"] | None = None
    contact_id: Annotated[int, Field(gt=0, le=2147483647)] | None = None


@router.put("/auth/me")
def update_current_user(data: ProfileInput, user: dict = Depends(require_current_user)) -> dict:
    user_id = int(user["sub"])
    if data.contact_id is not None and RegistryRepository().get_contact(user_id, data.contact_id) is None:
        raise HTTPException(status_code=422, detail="Contact was not found.")
    UserRepository().update_profile(user_id, data.display_name, data.language, contact_id=data.contact_id,
                                    replace_contact="contact_id" in data.model_fields_set)
    return current_user(user)


class PreferencesInput(BaseModel):
    date_format: Literal["dmy_dot", "ymd_dash", "mdy_slash"] | None = None
    time_format: Literal["24h", "24h_seconds", "12h"] | None = None
    theme: str | None = None
    timtra_logged_in: bool | None = None
    ui_scale: Literal[80, 90, 100, 110, 125, 150] | None = None
    time_zone: Annotated[str, StringConstraints(max_length=64, pattern=r"^(local|UTC|[A-Za-z][A-Za-z0-9_+-]*(/[A-Za-z0-9_+-]+)+)$")] | None = None
    fleet_consumption_unit: Literal["l_per_100km", "km_per_l"] | None = None
    default_currency: Annotated[str, StringConstraints(pattern=r"^[A-Z]{3}$")] | None = None
    fleet_cost_unit: Literal["cent_per_km", "eur_per_km"] | None = None


@router.get("/auth/preferences")
def preferences(user: dict = Depends(require_current_user)) -> dict:
    return UserRepository().get_preferences(int(user["sub"]))


@router.put("/auth/preferences")
def preferences_update(data: PreferencesInput, user: dict = Depends(require_current_user)) -> dict:
    if data.theme not in (None, "light", "dark"):
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Theme must be light or dark.")
    return UserRepository().update_preferences(int(user["sub"]), **data.model_dump())
