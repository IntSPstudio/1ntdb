from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, JsonValue, StrictBool, StringConstraints


class BookInput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    show_in_search: StrictBool = True
    name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]
    description: Annotated[str, StringConstraints(strip_whitespace=True, max_length=255)] | None = None


class BookUpdate(BookInput):
    status_id: Literal[1, 4] | None = None


class BookSummary(BaseModel):
    show_in_search: bool
    id: int
    public_ref: str | None = None
    name: str
    description: str | None
    status_id: int


class NoteInput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=255)]
    content: Annotated[str, StringConstraints(max_length=1_000_000)]


class NoteUpdate(NoteInput):
    revision: Annotated[str, StringConstraints(pattern=r"^[a-f0-9]{64}$")]


class PageSummary(BaseModel):
    id: int
    public_ref: str | None = None
    page_type: Literal["markdown", "sheet"]
    title: str
    is_pinned: bool


class BookDetail(BookSummary):
    pages: list[PageSummary]


class SheetColumn(BaseModel):
    col_key: str
    name: str
    data_type: str
    formula_expr: str | None


class SheetRow(BaseModel):
    id: int
    cells: dict[str, JsonValue]


class PageDetail(PageSummary):
    revision: str | None = None
    content: str | None
    project_ref: str | None
    columns: list[SheetColumn] | None = None
    rows: list[SheetRow] | None = None
