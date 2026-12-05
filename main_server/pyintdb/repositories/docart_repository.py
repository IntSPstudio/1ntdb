import json

from pyintapi.core.settings import get_settings
from pyintdb.core.db import db_cursor


class DocartRepository:
    def list_books(self, user_id: int) -> list[dict]:
        with db_cursor(get_settings().db_work) as cursor:
            cursor.execute(
                """SELECT id, name, description FROM note_books
                   WHERE user_id = ? AND status_id <> 4 ORDER BY LOWER(name), id""",
                (user_id,),
            )
            return cursor.fetchall()

    def create_book(self, user_id: int, name: str, description: str | None) -> dict:
        with db_cursor(get_settings().db_work) as cursor:
            cursor.execute(
                "INSERT INTO note_books (user_id, name, description) VALUES (?, ?, ?)",
                (user_id, name, description),
            )
            return {"id": cursor.lastrowid, "name": name, "description": description}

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

    def update_book(self, user_id: int, book_id: int, name: str, description: str | None) -> dict | None:
        with db_cursor(get_settings().db_work) as cursor:
            cursor.execute(
                """UPDATE note_books SET name = ?, description = ?, updated_at = CURRENT_TIMESTAMP
                   WHERE id = ? AND user_id = ? AND status_id <> 4""",
                (name, description, book_id, user_id),
            )
            return self._find_book(cursor, user_id, book_id)

    def remove_book(self, user_id: int, book_id: int) -> bool:
        with db_cursor(get_settings().db_work) as cursor:
            cursor.execute(
                """UPDATE note_books SET status_id = 4, updated_at = CURRENT_TIMESTAMP
                   WHERE id = ? AND user_id = ? AND status_id <> 4""",
                (book_id, user_id),
            )
            return cursor.rowcount == 1

    def get_page(self, user_id: int, book_id: int, page_id: int) -> dict | None:
        with db_cursor(get_settings().db_work) as cursor:
            cursor.execute(
                """SELECT p.id, p.page_type, p.title, p.content, p.project_ref, p.is_pinned
                   FROM note_pages AS p JOIN note_books AS b ON b.id = p.book_id AND b.user_id = p.user_id
                   WHERE p.id = ? AND p.book_id = ? AND p.user_id = ?
                     AND p.status_id <> 4 AND b.status_id <> 4""",
                (page_id, book_id, user_id),
            )
            page = cursor.fetchone()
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
    def _find_book(cursor, user_id: int, book_id: int) -> dict | None:
        cursor.execute(
            "SELECT id, name, description FROM note_books WHERE id = ? AND user_id = ? AND status_id <> 4",
            (book_id, user_id),
        )
        return cursor.fetchone()
