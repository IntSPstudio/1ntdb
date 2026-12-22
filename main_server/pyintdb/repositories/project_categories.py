import sqlite3

from pyintapi.core.settings import get_settings
from pyintdb.core.db import db_cursor, mariadb

INTEGRITY_ERRORS = (sqlite3.IntegrityError,) + ((mariadb.IntegrityError,) if mariadb else ())


class CategoryConflict(ValueError):
    pass


def list_groups(user_id: int) -> list[dict]:
    with db_cursor(get_settings().db_work) as cur:
        cur.execute("""SELECT id, name, description, sort_order, status_id
                       FROM project_groups WHERE user_id=? AND status_id<>4
                       ORDER BY sort_order, name, id""", (user_id,))
        return cur.fetchall()


def list_classes(user_id: int) -> list[dict]:
    with db_cursor(get_settings().db_work) as cur:
        cur.execute("""SELECT c.id, c.name, c.description, c.sort_order, c.status_id,
                              c.group_id, g.name AS group_name, g.status_id AS group_status
                       FROM project_classes c JOIN project_groups g
                       ON g.id=c.group_id AND g.user_id=c.user_id
                       WHERE c.user_id=? AND c.status_id<>4 AND g.status_id<>4
                       ORDER BY g.sort_order, g.name, c.sort_order, c.name, c.id""", (user_id,))
        return cur.fetchall()


def save(user_id: int, data: dict, record_id: int | None = None) -> dict | None:
    group_id = data.get("group_id")
    table = "project_classes" if group_id is not None else "project_groups"
    values = (data["name"], data["description"], data["sort_order"], data["status_id"])
    try:
        with db_cursor(get_settings().db_work) as cur:
            if record_id is not None:
                cur.execute(f"SELECT * FROM {table} WHERE id=? AND user_id=? AND status_id<>4",
                            (record_id, user_id))
                original = cur.fetchone()
                if not original:
                    return None
                if group_id is not None and original["group_id"] != group_id:
                    raise CategoryConflict("An existing class cannot change groups.")
            if group_id is not None:
                cur.execute("SELECT status_id FROM project_groups WHERE id=? AND user_id=? AND status_id<>4",
                            (group_id, user_id))
                parent = cur.fetchone()
                if not parent:
                    return None
                if parent["status_id"] != 1 and (record_id is None or data["status_id"] == 1):
                    raise CategoryConflict("Activate the project group first.")
            if record_id is None:
                if group_id is None:
                    cur.execute("""INSERT INTO project_groups
                                   (name, description, sort_order, status_id, user_id)
                                   VALUES (?,?,?,?,?)""", (*values, user_id))
                else:
                    cur.execute("""INSERT INTO project_classes
                                   (name, description, sort_order, status_id, user_id, group_id)
                                   VALUES (?,?,?,?,?,?)""", (*values, user_id, group_id))
                record_id = cur.lastrowid
            else:
                cur.execute(f"""UPDATE {table} SET name=?, description=?, sort_order=?, status_id=?
                                WHERE id=? AND user_id=?""", (*values, record_id, user_id))
            return {"id": record_id, **data}
    except INTEGRITY_ERRORS as exc:
        raise CategoryConflict("This project category name is already in use.") from exc
