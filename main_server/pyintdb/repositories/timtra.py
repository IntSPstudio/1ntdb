from contextlib import contextmanager

from pyintapi.core.settings import get_settings
from pyintdb.core.db import db_cursor


class Conflict(ValueError):
    """The command does not apply to the current session."""


class TimtraRepository:
    def __init__(self, cur, user_id: int, sqlite: bool):
        self.cur = cur
        self.user_id = user_id
        self.sqlite = sqlite

    def one(self, sql, *params):
        self.cur.execute(sql, (self.user_id, *params))
        return self.cur.fetchone()

    def many(self, sql, *params):
        self.cur.execute(sql, (self.user_id, *params))
        return self.cur.fetchall()

    def advance(self, revision: int):
        # The upsert takes a per-user write lock on MariaDB. Roll back the
        # revision along with all other changes if the command fails.
        suffix = ("ON CONFLICT(user_id) DO NOTHING" if self.sqlite else
                  "ON DUPLICATE KEY UPDATE user_id=user_id")
        self.cur.execute("INSERT INTO timtra_revisions (user_id) VALUES (?) " + suffix, (self.user_id,))
        self.cur.execute("""UPDATE timtra_revisions SET revision=revision+1
                            WHERE user_id=? AND revision=?""", (self.user_id, revision))
        if self.cur.rowcount != 1:
            raise Conflict("Timtra changed on another device. Check the current state and try again.")

    def current(self):
        version = self.one("SELECT revision FROM timtra_revisions WHERE user_id=?")
        session = self.one("SELECT id, started_at FROM time_sessions WHERE open_owner=?")
        entry = self.one("""SELECT e.id, e.project_id, e.started_at, p.title FROM time_entries e
                            JOIN projects p ON p.id=e.project_id AND p.user_id=e.user_id
                            WHERE e.open_owner=?""")
        return {"revision": version["revision"] if version else 0, "session": session, "entry": entry}

    def project(self, project_id: int):
        lock = "" if self.sqlite else " FOR UPDATE"
        return self.one("""SELECT closes_on, closes_time FROM projects
                           WHERE user_id=? AND id=? AND visible_in_timtra=1 AND status_id=1""" + lock,
                        project_id)

    def login(self, stamp):
        self.cur.execute("INSERT INTO time_sessions(user_id, started_at) VALUES (?,?)",
                         (self.user_id, stamp))

    def logout(self, stamp):
        self.cur.execute("UPDATE time_sessions SET ended_at=? WHERE open_owner=?", (stamp, self.user_id))

    def start(self, session_id, project_id, stamp):
        self.cur.execute("""INSERT INTO time_entries(user_id, session_id, project_id, started_at)
                            VALUES (?,?,?,?)""", (self.user_id, session_id, project_id, stamp))

    def stop(self, stamp):
        self.cur.execute("UPDATE time_entries SET ended_at=? WHERE open_owner=?", (stamp, self.user_id))

    def event(self, session_id, entry, stamp, info):
        self.cur.execute("""INSERT INTO time_events(user_id, session_id, time_entry_id, project_id,
                            event_at, info) VALUES (?,?,?,?,?,?)""",
                         (self.user_id, session_id, entry["id"], entry["project_id"], stamp, info))

    def intervals(self, project_id):
        return self.many("""SELECT started_at, ended_at FROM time_entries
                            WHERE user_id=? AND project_id=? AND ended_at IS NOT NULL""", project_id)

    def history(self, limit):
        return {
            "sessions": self.many("""SELECT id, started_at, ended_at FROM time_sessions
                                    WHERE user_id=? ORDER BY id DESC LIMIT ?""", limit),
            "entries": self.many("""SELECT e.id, e.session_id, e.project_id, p.title, e.started_at, e.ended_at
                                   FROM time_entries e JOIN projects p ON p.id=e.project_id AND p.user_id=e.user_id
                                   WHERE e.user_id=? ORDER BY e.id DESC LIMIT ?""", limit),
            "events": self.many("""SELECT e.id, e.session_id, e.project_id, e.time_entry_id, p.title,
                                  e.event_at, e.info FROM time_events e
                                  JOIN projects p ON p.id=e.project_id AND p.user_id=e.user_id
                                  WHERE e.user_id=? ORDER BY e.id DESC LIMIT ?""", limit),
        }


@contextmanager
def transaction(user_id: int, revision: int | None = None):
    settings = get_settings()
    sqlite = settings.db_backend.lower() == "sqlite"
    with db_cursor(settings.db_work) as cur:
        if sqlite:
            cur.execute("BEGIN" if revision is None else "BEGIN IMMEDIATE")
        elif revision is None:
            cur.execute("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ")
        repo = TimtraRepository(cur, user_id, sqlite)
        if revision is not None:
            repo.advance(revision)
        yield repo
