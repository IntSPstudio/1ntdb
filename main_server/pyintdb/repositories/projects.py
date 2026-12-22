from datetime import date, timedelta

from pyintapi.core.settings import get_settings
from pyintdb.core.db import db_cursor


def _normalize_project_dates(row: dict) -> None:
    """Return ISO dates and preserve nonzero seconds from MariaDB TIME fields."""
    for key, value in row.items():
        if isinstance(value, date):
            row[key] = value.isoformat()
        elif isinstance(value, timedelta):
            clock = str(value).zfill(8)
            row[key] = clock.removesuffix(":00")


def _project_rows(cur) -> list[dict]:
    rows = cur.fetchall()
    for row in rows:
        _normalize_project_dates(row)
    return rows


def list_projects(user_id: int) -> list[dict]:
    with db_cursor(get_settings().db_work) as cur:
        cur.execute("""SELECT id, title, parent_project_id, group_id, class_id, status_id,
                              start_date, completed_on, closes_on, closes_time FROM projects
                       WHERE user_id=? AND status_id<>4 ORDER BY title, id""", (user_id,))
        return _project_rows(cur)


def timtra_projects(user_id: int) -> list[dict]:
    with db_cursor(get_settings().db_work) as cur:
        cur.execute("""SELECT id, title, closes_on, closes_time FROM projects
                       WHERE user_id=? AND status_id=1 AND visible_in_timtra=1
                       ORDER BY title, id""", (user_id,))
        return _project_rows(cur)


def _read(cur, user_id: int, project_id: int) -> dict | None:
    cur.execute("""SELECT id, title, group_id, class_id, parent_project_id, client_ref, location,
                          info, is_long_term, visible_in_timtra, start_date, start_time,
                          expected_completion_on, expected_completion_time, completed_on,
                          completed_time, closes_on, closes_time
                   FROM projects WHERE id=? AND user_id=? AND status_id<>4""", (project_id, user_id))
    row = cur.fetchone()
    if row:
        for key in ("visible_in_timtra", "is_long_term"):
            row[key] = bool(row[key])
        _normalize_project_dates(row)
    return row


def get_project(user_id: int, project_id: int) -> dict | None:
    with db_cursor(get_settings().db_work) as cur:
        return _read(cur, user_id, project_id)


def _check_links(cur, user_id: int, data: dict, original: dict) -> None:
    group, category = data["group_id"], data["class_id"]
    if group and (group != original.get("group_id") or
                  (category and category != original.get("class_id"))):
        cur.execute("SELECT id FROM project_groups WHERE id=? AND user_id=? AND status_id=1",
                    (group, user_id))
        if not cur.fetchone():
            raise ValueError("Select an active project group.")
    if category and (category != original.get("class_id") or group != original.get("group_id")):
        cur.execute("""SELECT id FROM project_classes
                       WHERE id=? AND group_id=? AND user_id=? AND status_id=1""", (category, group, user_id))
        if not cur.fetchone():
            raise ValueError("Select a class from the project group.")

    parent = data["parent_project_id"]
    seen = {original.get("id")}
    while parent is not None:
        if parent in seen:
            raise ValueError("A project cannot be its own ancestor.")
        seen.add(parent)
        cur.execute("SELECT parent_project_id FROM projects WHERE id=? AND user_id=? AND status_id<>4",
                    (parent, user_id))
        row = cur.fetchone()
        if not row:
            raise ValueError("Unknown parent project.")
        parent = row["parent_project_id"]


def save(user_id: int, data: dict, project_id: int | None) -> dict | None:
    settings = get_settings()
    with db_cursor(settings.db_work) as cur:
        # Serialize hierarchy edits so concurrent changes cannot create a cycle.
        if settings.db_backend.lower() == "sqlite":
            cur.execute("BEGIN IMMEDIATE")
        elif project_id is not None:
            cur.execute("SELECT id FROM projects WHERE user_id=? ORDER BY id FOR UPDATE", (user_id,))
            cur.fetchall()
        original = _read(cur, user_id, project_id) if project_id is not None else {}
        if original is None:
            return None
        _check_links(cur, user_id, data, original)
        values = (data["title"], data["group_id"], data["class_id"], data["parent_project_id"],
                  data["client_ref"], data["location"], data["info"], data["is_long_term"],
                  data["visible_in_timtra"], data["start_date"], data["start_time"],
                  data["expected_completion_on"], data["expected_completion_time"],
                  data["completed_on"], data["completed_time"], data["closes_on"], data["closes_time"])
        if project_id is None:
            cur.execute("""INSERT INTO projects
                (title, group_id, class_id, parent_project_id, client_ref, location, info,
                 is_long_term, visible_in_timtra, start_date, start_time, expected_completion_on,
                 expected_completion_time, completed_on, completed_time, closes_on, closes_time, user_id)
                VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""", (*values, user_id))
            project_id = cur.lastrowid
        else:
            cur.execute("""UPDATE projects SET title=?, group_id=?, class_id=?, parent_project_id=?,
                client_ref=?, location=?, info=?, is_long_term=?, visible_in_timtra=?, start_date=?,
                start_time=?, expected_completion_on=?, expected_completion_time=?, completed_on=?,
                completed_time=?, closes_on=?, closes_time=? WHERE id=? AND user_id=? AND status_id<>4""",
                        (*values, project_id, user_id))
        return _read(cur, user_id, project_id)
