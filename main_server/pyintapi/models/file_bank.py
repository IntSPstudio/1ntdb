from datetime import date
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from pyintapi.models.contact import Identifier, Text

Folder = Literal["receipts", "projects", "manuals", "service", "products", "images", "documents"]


class ReceiptDraft(BaseModel):
    model_config = ConfigDict(extra="forbid")
    title: Text
    issued_on: date | None = None
    document_ids: list[Identifier] = Field(min_length=1, max_length=30)


class ReceiptInput(ReceiptDraft):
    event_id: Identifier | None = None


class ReceiptLink(BaseModel):
    model_config = ConfigDict(extra="forbid")
    receipt_id: Identifier | None
    previous_id: Identifier | None


class DocumentTarget(BaseModel):
    model_config = ConfigDict(extra="forbid")
    kind: Literal["project", "product"]
    target_id: Identifier
