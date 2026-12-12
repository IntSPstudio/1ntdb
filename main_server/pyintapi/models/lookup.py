from pydantic import BaseModel


class ViewNavigation(BaseModel):
    surface: str
    workspace: str
    mode: str
    action: str
    requires: str | None = None


class LookupTarget(BaseModel):
    database: str | None = None
    table: str | None = None
    id: int | None = None
    ref: str | None = None
    title: str | None = None
    navigation: ViewNavigation | None = None


class LookupResponse(BaseModel):
    found: bool
    input: str
    type: str
    target: LookupTarget | None = None
    message: str | None = None
