import hashlib
import json

from pyintapi.core.settings import get_settings
from pyintdb.core.db import db_cursor


class NoteConflict(Exception):
    pass


def _with_revision(page: dict) -> dict:
    payload = json.dumps([page["title"], page["content"]], ensure_ascii=False)
    return {**page, "revision": hashlib.sha256(payload.encode()).hexdigest()}


class DocartRepository:
    def list_books(self, user_id: int, *, include_deleted: bool = False) -> list[dict]:
        with db_cursor(get_settings().db_work) as cursor:
            cursor.execute(
                """SELECT id, name, description, status_id, show_in_search FROM note_books
                   WHERE user_id = ? AND (status_id <> 4 OR ? = 1)
                   ORDER BY status_id = 4, LOWER(name), id""",
                (user_id, int(include_deleted)),
            )
            return cursor.fetchall()

    def create_book(self, user_id: int, name: str, description: str | None, show_in_search: bool = True) -> dict:
        with db_cursor(get_settings().db_work) as cursor:
            cursor.execute(
                "INSERT INTO note_books (user_id, name, description, show_in_search) VALUES (?, ?, ?, ?)",
                (user_id, name, description, show_in_search),
            )
            return {"id": cursor.lastrowid, "name": name, "description": description, "status_id": 1,
                    "show_in_search": show_in_search}

    def get_book(self, user_id: int, book_id: int) -> dict | None:
        with db_cursor(get_settings().db_work) as cursor:
            book = self._find_book(cursor, user_id, book_id)
            if book is None:
                return None
            cursor.execute(
                """SELECT id, page_type, title, is_pinned FROM note_pages
                   WHERE book_id = ? AND user_id = ? AND status_id <> 4
                   ORDER BY is_pinned DESC, sort_order, id""",
                (book_id, user_id),
            )
            return {**book, "pages": cursor.fetchall()}

    def update_book(
        self, user_id: int, book_id: int, name: str, description: str | None, status_id: int | None = None,
        show_in_search: bool | None = None,
    ) -> dict | None:
        # A normal rename must never implicitly restore a removed book.
        include_deleted = status_id is not None
        with db_cursor(get_settings().db_work) as cursor:
            cursor.execute(
                """UPDATE note_books SET name = ?, description = ?, status_id = COALESCE(?, status_id),
                          show_in_search = COALESCE(?, show_in_search),
                          updated_at = CURRENT_TIMESTAMP
                   WHERE id = ? AND user_id = ? AND (status_id <> 4 OR ? = 1)""",
                (name, description, status_id, show_in_search, book_id, user_id, int(include_deleted)),
            )
            return self._find_book(cursor, user_id, book_id, include_deleted=include_deleted)

    def remove_book(self, user_id: int, book_id: int) -> bool:
        with db_cursor(get_settings().db_work) as cursor:
            cursor.execute(
                """UPDATE note_books SET status_id = 4, updated_at = CURRENT_TIMESTAMP
                   WHERE id = ? AND user_id = ? AND status_id <> 4""",
                (book_id, user_id),
            )
            return cursor.rowcount == 1

    def create_note(self, user_id: int, book_id: int, title: str, content: str) -> dict | None:
        with db_cursor(get_settings().db_work) as cursor:
            cursor.execute(
                """INSERT INTO note_pages (user_id, book_id, page_type, title, content)
                   SELECT user_id, id, 'markdown', ?, ? FROM note_books
                   WHERE id = ? AND user_id = ? AND status_id <> 4""",
                (title, content, book_id, user_id),
            )
            if cursor.rowcount != 1:
                return None
            return self._find_page(cursor, user_id, book_id, cursor.lastrowid)

    def _lock_note(self, cursor, user_id: int, book_id: int, page_id: int) -> dict | None:
        sqlite = get_settings().db_backend.lower() == "sqlite"
        if sqlite:
            cursor.execute("BEGIN IMMEDIATE")
        page = self._find_page(cursor, user_id, book_id, page_id, lock=not sqlite)
        return page if page and page["page_type"] == "markdown" else None

    def remove_note(self, user_id: int, book_id: int, page_id: int, revision: str) -> bool:
        with db_cursor(get_settings().db_work) as cursor:
            page = self._lock_note(cursor, user_id, book_id, page_id)
            if not page:
                return False
            if page["revision"] != revision:
                raise NoteConflict
            cursor.execute(
                """UPDATE note_pages SET status_id = 4, updated_at = CURRENT_TIMESTAMP
                   WHERE id = ? AND book_id = ? AND user_id = ? AND page_type = 'markdown' AND status_id <> 4""",
                (page_id, book_id, user_id),
            )
            return cursor.rowcount == 1

    def update_note(
        self, user_id: int, book_id: int, page_id: int, title: str, content: str, revision: str,
    ) -> dict | None:
        with db_cursor(get_settings().db_work) as cursor:
            page = self._lock_note(cursor, user_id, book_id, page_id)
            if not page:
                return None
            if (page["title"], page["content"]) == (title, content):
                return page
            if page["revision"] != revision:
                raise NoteConflict
            cursor.execute(
                """UPDATE note_pages SET title = ?, content = ?, updated_at = CURRENT_TIMESTAMP
                   WHERE id = ? AND book_id = ? AND user_id = ? AND page_type = 'markdown' AND status_id <> 4""",
                (title, content, page_id, book_id, user_id),
            )
            return _with_revision({**page, "title": title, "content": content})

    @staticmethod
    def _find_page(cursor, user_id: int, book_id: int, page_id: int, *, lock: bool = False) -> dict | None:
        cursor.execute(
            """SELECT p.id, p.page_type, p.title, p.content, p.project_ref, p.is_pinned
               FROM note_pages AS p JOIN note_books AS b ON b.id = p.book_id AND b.user_id = p.user_id
               WHERE p.id = ? AND p.book_id = ? AND p.user_id = ?
                 AND p.status_id <> 4 AND b.status_id <> 4""" + (" FOR UPDATE" if lock else ""),
            (page_id, book_id, user_id),
        )
        page = cursor.fetchone()
        return _with_revision(page) if page and page["page_type"] == "markdown" else page

    def get_page(self, user_id: int, book_id: int, page_id: int) -> dict | None:
        with db_cursor(get_settings().db_work) as cursor:
            page = self._find_page(cursor, user_id, book_id, page_id)
            if page is None or page["page_type"] != "sheet":
                return page

            cursor.execute(
                """SELECT col_key, name, data_type, formula_expr FROM sheet_columns
                   WHERE sheet_id = ? ORDER BY sort_order, id""",
                (page_id,),
            )
            page["columns"] = cursor.fetchall()
            cursor.execute("SELECT id, cells FROM sheet_rows WHERE sheet_id = ? ORDER BY row_order, id", (page_id,))
            page["rows"] = [{"id": row["id"], "cells": json.loads(row["cells"])} for row in cursor.fetchall()]
            return page

    @staticmethod
    def _find_book(cursor, user_id: int, book_id: int, *, include_deleted: bool = False) -> dict | None:
        cursor.execute(
            """SELECT id, name, description, status_id, show_in_search FROM note_books
               WHERE id = ? AND user_id = ? AND (status_id <> 4 OR ? = 1)""",
            (book_id, user_id, int(include_deleted)),
        )
        return cursor.fetchone()
