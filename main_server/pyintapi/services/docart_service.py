from pyintdb.repositories.prefix_repository import PrefixRepository


def _reference(prefix: str | None, record_id: int) -> str | None:
    return f"{prefix}-{record_id}" if prefix else None


def book_references(books: list[dict]) -> list[dict]:
    prefixes = PrefixRepository().notebook_prefixes()
    for book in books:
        book["show_in_search"] = bool(book["show_in_search"])
        book["public_ref"] = _reference(prefixes.get("note_books"), book["id"])
        for page in book.get("pages", []):
            page["public_ref"] = _reference(prefixes.get("note_pages"), page["id"])
    return books


def page_reference(page: dict) -> dict:
    prefix = PrefixRepository().notebook_prefixes().get("note_pages")
    return {**page, "public_ref": _reference(prefix, page["id"])}
