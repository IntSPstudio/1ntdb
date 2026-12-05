from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, JsonValue, StringConstraints


class BookInput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]
    description: Annotated[str, StringConstraints(strip_whitespace=True, max_length=255)] | None = None


class BookSummary(BaseModel):
    id: int
    name: str
    description: str | None


class PageSummary(BaseModel):
    id: int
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
    content: str | None
    project_ref: str | None
    columns: list[SheetColumn] | None = None
    rows: list[SheetRow] | None = None
