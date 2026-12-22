from typing import Annotated

from pydantic import BaseModel, ConfigDict, StringConstraints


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
    book_id: int | None = None
    ref: str | None = None
    title: str | None = None
    navigation: ViewNavigation | None = None


class LookupResponse(BaseModel):
    found: bool
    input: str
    type: str
    target: LookupTarget | None = None
    message: str | None = None


class SearchInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    query: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=160)]


class SearchHit(LookupTarget):
    detail: str = ""


class SearchResponse(BaseModel):
    query: str
    results: list[SearchHit]
    has_more: bool
