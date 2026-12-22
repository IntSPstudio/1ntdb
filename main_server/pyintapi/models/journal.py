from datetime import datetime
from typing import Annotated, Self

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, model_validator


Reference = Annotated[str, StringConstraints(strip_whitespace=True, pattern=r"^[0-9]{4}(-[0-9]{1,18})?$")]


class JournalInput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    context_ref: Reference | None = None
    target_ref: Reference | None = None
    detail_ref: Reference | None = None
    body: Annotated[str, StringConstraints(strip_whitespace=True, max_length=10000)] = ""

    @model_validator(mode="after")
    def require_content(self) -> Self:
        if not any((self.context_ref, self.target_ref, self.detail_ref, self.body)):
            raise ValueError("Enter a reference or event.")
        return self


class JournalEntry(JournalInput):
    id: int
    entry_at: datetime
    titles: dict[str, str] = Field(default_factory=dict)


class JournalSuggestion(BaseModel):
    ref: str
    title: str
