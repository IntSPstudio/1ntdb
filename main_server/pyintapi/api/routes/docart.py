from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Path, status

from pyintapi.core.auth import require_current_user
from pyintapi.models.docart import BookDetail, BookInput, BookSummary, PageDetail
from pyintdb.repositories.docart_repository import DocartRepository

router = APIRouter(prefix="/api/docart", tags=["DOC"])

CurrentUser = Annotated[dict, Depends(require_current_user)]
RecordId = Annotated[int, Path(gt=0)]


@router.get("", response_model=list[BookSummary])
@router.get("/books", response_model=list[BookSummary])
def list_books(user: CurrentUser) -> list[dict]:
    return DocartRepository().list_books(int(user["sub"]))


@router.post("/books", status_code=status.HTTP_201_CREATED, response_model=BookSummary)
def create_book(data: BookInput, user: CurrentUser) -> dict:
    return DocartRepository().create_book(int(user["sub"]), data.name, data.description or None)


@router.get("/books/{book_id}", response_model=BookDetail)
def get_book(book_id: RecordId, user: CurrentUser) -> dict:
    book = DocartRepository().get_book(int(user["sub"]), book_id)
    if book is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Book was not found.")
    return book


@router.put("/books/{book_id}", response_model=BookSummary)
def update_book(book_id: RecordId, data: BookInput, user: CurrentUser) -> dict:
    book = DocartRepository().update_book(int(user["sub"]), book_id, data.name, data.description or None)
    if book is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Book was not found.")
    return book


@router.delete("/books/{book_id}", status_code=status.HTTP_204_NO_CONTENT)
def remove_book(book_id: RecordId, user: CurrentUser) -> None:
    if not DocartRepository().remove_book(int(user["sub"]), book_id):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Book was not found.")


@router.get("/books/{book_id}/pages/{page_id}", response_model=PageDetail)
def get_page(book_id: RecordId, page_id: RecordId, user: CurrentUser) -> dict:
    page = DocartRepository().get_page(int(user["sub"]), book_id, page_id)
    if page is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Page was not found.")
    return page
