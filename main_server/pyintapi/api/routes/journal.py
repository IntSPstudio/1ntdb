from typing import Annotated

from fastapi import APIRouter, Depends, Query

from pyintapi.core.auth import require_current_user
from pyintapi.models.journal import JournalEntry, JournalInput, JournalSuggestion
from pyintapi.services.journal_service import recent_events, save_event, suggest_references

router = APIRouter(prefix="/api/journal", tags=["JRN"])
CurrentUser = Annotated[dict, Depends(require_current_user)]


@router.get("", response_model=list[JournalEntry])
def history(user: CurrentUser, before: Annotated[int | None, Query(gt=0, le=2147483647)] = None) -> list[dict]:
    return recent_events(int(user["sub"]), before)


@router.post("", response_model=JournalEntry, status_code=201)
def create(data: JournalInput, user: CurrentUser) -> dict:
    return save_event(int(user["sub"]), data)


@router.get("/suggestions", response_model=list[JournalSuggestion])
def suggestions(user: CurrentUser, q: Annotated[str, Query(pattern=r"^([0-9]{1,4}|[0-9]{4}-[0-9]{0,18})$")]) -> list[dict]:
    return suggest_references(int(user["sub"]), q)
