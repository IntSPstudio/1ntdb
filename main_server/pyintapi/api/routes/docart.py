from typing import Annotated

from fastapi import APIRouter, Depends, Header, HTTPException, Path, status

from pyintapi.core.auth import require_current_user
from pyintapi.services.docart_service import book_references, page_reference
from pyintapi.models.docart import BookDetail, BookInput, BookSummary, BookUpdate, NoteInput, NoteUpdate, PageDetail
from pyintdb.repositories.docart_repository import DocartRepository, NoteConflict

router = APIRouter(prefix="/api/docart", tags=["DOC"])

CurrentUser = Annotated[dict, Depends(require_current_user)]
RecordId = Annotated[int, Path(gt=0)]


@router.get("", response_model=list[BookSummary])
@router.get("/books", response_model=list[BookSummary])
def list_books(user: CurrentUser, include_deleted: bool = False) -> list[dict]:
    return book_references(DocartRepository().list_books(int(user["sub"]), include_deleted=include_deleted))


@router.post("/books", status_code=status.HTTP_201_CREATED, response_model=BookSummary)
def create_book(data: BookInput, user: CurrentUser) -> dict:
    book = DocartRepository().create_book(int(user["sub"]), data.name, data.description or None, data.show_in_search)
    return book_references([book])[0]


@router.get("/books/{book_id}", response_model=BookDetail)
def get_book(book_id: RecordId, user: CurrentUser) -> dict:
    book = DocartRepository().get_book(int(user["sub"]), book_id)
    if book is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Book was not found.")
    return book_references([book])[0]


@router.put("/books/{book_id}", response_model=BookSummary)
def update_book(book_id: RecordId, data: BookUpdate, user: CurrentUser) -> dict:
    book = DocartRepository().update_book(
        int(user["sub"]), book_id, data.name, data.description or None, data.status_id,
        show_in_search=data.show_in_search if "show_in_search" in data.model_fields_set else None,
    )
    if book is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Book was not found.")
    return book_references([book])[0]


@router.delete("/books/{book_id}", status_code=status.HTTP_204_NO_CONTENT)
def remove_book(book_id: RecordId, user: CurrentUser) -> None:
    if not DocartRepository().remove_book(int(user["sub"]), book_id):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Book was not found.")


@router.post("/books/{book_id}/pages", status_code=status.HTTP_201_CREATED, response_model=PageDetail)
def create_note(book_id: RecordId, data: NoteInput, user: CurrentUser) -> dict:
    page = DocartRepository().create_note(int(user["sub"]), book_id, data.title, data.content)
    if page is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Book was not found.")
    return page_reference(page)


@router.put("/books/{book_id}/pages/{page_id}", response_model=PageDetail)
def update_note(book_id: RecordId, page_id: RecordId, data: NoteUpdate, user: CurrentUser) -> dict:
    try:
        page = DocartRepository().update_note(
            int(user["sub"]), book_id, page_id, data.title, data.content, data.revision,
        )
    except NoteConflict as exc:
        raise HTTPException(status.HTTP_409_CONFLICT, "This note has changed since it was opened.") from exc
    if page is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Note was not found.")
    return page_reference(page)


@router.delete("/books/{book_id}/pages/{page_id}", status_code=status.HTTP_204_NO_CONTENT)
def remove_note(
    book_id: RecordId, page_id: RecordId, user: CurrentUser,
    revision: Annotated[str, Header(alias="X-Note-Revision", pattern=r"^[a-f0-9]{64}$")],
) -> None:
    try:
        removed = DocartRepository().remove_note(int(user["sub"]), book_id, page_id, revision)
    except NoteConflict as exc:
        raise HTTPException(status.HTTP_409_CONFLICT, "This note has changed since it was opened.") from exc
    if not removed:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Note was not found.")


@router.get("/books/{book_id}/pages/{page_id}", response_model=PageDetail)
def get_page(book_id: RecordId, page_id: RecordId, user: CurrentUser) -> dict:
    page = DocartRepository().get_page(int(user["sub"]), book_id, page_id)
    if page is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Page was not found.")
    return page_reference(page)
