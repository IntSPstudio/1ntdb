import json
from datetime import datetime, timezone
from hashlib import sha256

from pyintapi.core.settings import get_settings
from pyintdb.core.db import db_cursor
from pyintdb.core.system_names import make_system_name


GROUP_FIELDS = "id, system_name, display_name, display_name AS name, default_for_user IS NOT NULL AS is_default"
TASK_FIELDS = "id, group_id, body AS text, is_done AS done, created_at, legacy_created"


def _utc_now() -> str:
    return datetime.now(timezone.utc).replace(tzinfo=None).isoformat(sep=" ", timespec="seconds")


def _serialize_task(row: dict) -> dict:
    return {**row, "created_at": str(row["created_at"]).replace(" ", "T") + "Z"}


class TaskRepository:
    def list_groups(self, user_id: int) -> list[dict]:
        settings = get_settings()
        with db_cursor(settings.db_work) as cur:
            self._default_group(cur, user_id, settings.db_backend.lower() == "sqlite")
            cur.execute(f"""
                SELECT {GROUP_FIELDS} FROM task_groups
                WHERE user_id = ? AND status_id <> 4 ORDER BY is_default DESC, display_name, id
            """, (user_id,))
            return cur.fetchall()

    def save_group(self, user_id: int, display_name: str, group_id: int | None = None) -> dict | None:
        settings = get_settings()
        sqlite = settings.db_backend.lower() == "sqlite"
        system_name = make_system_name(display_name, "group")
        with db_cursor(settings.db_work) as cur:
            lock = self._start_write(cur, sqlite)
            default = self._default_group(cur, user_id, sqlite)
            self._active_group(cur, user_id, default["id"], lock)
            if group_id is not None and self._active_group(cur, user_id, group_id, lock) is None:
                return None
            cur.execute("SELECT id, status_id FROM task_groups WHERE user_id = ? AND system_name = ?" + lock, (user_id, system_name))
            match = cur.fetchone()
            if match and match["id"] != group_id:
                if group_id is not None or match["status_id"] != 4:
                    raise ValueError("A task group with this system name already exists.")
                group_id = match["id"]
            if group_id is None:
                cur.execute("INSERT INTO task_groups (user_id, system_name, display_name) VALUES (?, ?, ?)",
                            (user_id, system_name, display_name))
                group_id = cur.lastrowid
            else:
                cur.execute("UPDATE task_groups SET system_name = ?, display_name = ?, status_id = 1 WHERE id = ? AND user_id = ?",
                            (system_name, display_name, group_id, user_id))
            return self._active_group(cur, user_id, group_id, lock)

    def remove_group(self, user_id: int, group_id: int) -> bool:
        settings = get_settings()
        sqlite = settings.db_backend.lower() == "sqlite"
        with db_cursor(settings.db_work) as cur:
            lock = self._start_write(cur, sqlite)
            default = self._default_group(cur, user_id, sqlite)
            self._active_group(cur, user_id, default["id"], lock)
            if group_id == default["id"]:
                raise ValueError("The default task group cannot be removed.")
            if self._active_group(cur, user_id, group_id, lock) is None:
                return False
            cur.execute("UPDATE tasks SET group_id = ? WHERE user_id = ? AND group_id = ?", (default["id"], user_id, group_id))
            cur.execute("UPDATE task_groups SET status_id = 4 WHERE id = ? AND user_id = ?", (group_id, user_id))
            return True

    def list_tasks(self, user_id: int, group_id: int | None = None) -> list[dict] | None:
        settings = get_settings()
        with db_cursor(settings.db_work) as cur:
            if group_id is None:
                group_id = self._default_group(cur, user_id, settings.db_backend.lower() == "sqlite")["id"]
            if self._active_group(cur, user_id, group_id) is None:
                return None
            cur.execute(f"SELECT {TASK_FIELDS} FROM tasks WHERE user_id = ? AND group_id = ? ORDER BY created_at DESC, id DESC",
                        (user_id, group_id))
            return [_serialize_task(row) for row in cur.fetchall()]

    def create_task(self, user_id: int, text: str, group_id: int | None = None) -> dict | None:
        settings = get_settings()
        sqlite = settings.db_backend.lower() == "sqlite"
        with db_cursor(settings.db_work) as cur:
            lock = self._start_write(cur, sqlite)
            if group_id is None:
                group_id = self._default_group(cur, user_id, sqlite)["id"]
            if self._active_group(cur, user_id, group_id, lock) is None:
                return None
            created_at = _utc_now()
            cur.execute("INSERT INTO tasks (user_id, group_id, body, created_at) VALUES (?, ?, ?, ?)",
                        (user_id, group_id, text, created_at))
            return _serialize_task({"id": cur.lastrowid, "group_id": group_id, "text": text, "done": False,
                                    "created_at": created_at, "legacy_created": None})

    def complete_task(self, user_id: int, task_id: int, done: bool) -> dict | None:
        with db_cursor(get_settings().db_work) as cur:
            cur.execute("UPDATE tasks SET is_done = ? WHERE id = ? AND user_id = ?", (done, task_id, user_id))
            cur.execute(f"SELECT {TASK_FIELDS} FROM tasks WHERE id = ? AND user_id = ?", (task_id, user_id))
            task = cur.fetchone()
            return _serialize_task(task) if task is not None else None

    def import_legacy(self, user_id: int, items: list[dict]) -> None:
        settings = get_settings()
        sqlite = settings.db_backend.lower() == "sqlite"
        with db_cursor(settings.db_work) as cur:
            lock = self._start_write(cur, sqlite)
            group_id = self._default_group(cur, user_id, sqlite)["id"]
            self._active_group(cur, user_id, group_id, lock)
            on_duplicate = " ON CONFLICT(user_id, legacy_key) DO NOTHING" if sqlite else " ON DUPLICATE KEY UPDATE id = id"
            created_at = _utc_now()
            for item in items:
                identity = json.dumps([item["index"], item["text"], item["created"]]).encode("utf-8")
                cur.execute("""
                    INSERT INTO tasks (user_id, group_id, body, is_done, created_at, legacy_created, legacy_key)
                    VALUES (?, ?, ?, ?, ?, ?, ?)
                """ + on_duplicate, (user_id, group_id, item["text"], item["done"], created_at, item["created"], sha256(identity).hexdigest()))

    @staticmethod
    def _start_write(cur, sqlite: bool) -> str:
        if sqlite:
            cur.execute("BEGIN IMMEDIATE")
            return ""
        return " FOR UPDATE"

    @staticmethod
    def _default_group(cur, user_id: int, sqlite: bool) -> dict:
        query = f"SELECT {GROUP_FIELDS} FROM task_groups WHERE default_for_user = ?"
        cur.execute(query, (user_id,))
        group = cur.fetchone()
        if group is not None:
            return group
        on_duplicate = " ON CONFLICT DO NOTHING" if sqlite else " ON DUPLICATE KEY UPDATE id = id"
        cur.execute("INSERT INTO task_groups (user_id, system_name, display_name, default_for_user) VALUES (?, 'main', 'Main', ?)" + on_duplicate,
                    (user_id, user_id))
        cur.execute(query + ("" if sqlite else " FOR UPDATE"), (user_id,))
        return cur.fetchone()

    @staticmethod
    def _active_group(cur, user_id: int, group_id: int, lock: str = "") -> dict | None:
        cur.execute(f"SELECT {GROUP_FIELDS} FROM task_groups WHERE id = ? AND user_id = ? AND status_id <> 4" + lock,
                    (group_id, user_id))
        return cur.fetchone()
