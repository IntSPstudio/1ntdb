from collections.abc import Iterator
from contextlib import contextmanager
from pathlib import Path
import sqlite3
from typing import Any

try:
    import mariadb
except ImportError:  # pragma: no cover - only used when MariaDB driver is absent.
    mariadb = None

from pyintapi.core.settings import get_settings
from pyintdb.core.prefix_presets import initialize_prefixes
from pyintdb.core.sqlite_schema import initialize_sqlite_database


class DatabaseUnavailable(RuntimeError):
    """Raised when the configured database connection is not available."""


class SQLiteCursorAdapter:
    def __init__(self, cursor: sqlite3.Cursor):
        self._cursor = cursor

    def execute(self, query: str, params: tuple | list | None = None):
        if params is None:
            return self._cursor.execute(query)
        return self._cursor.execute(query, params)

    def fetchone(self) -> dict | None:
        row = self._cursor.fetchone()
        if row is None:
            return None
        return dict(row)

    def fetchall(self) -> list[dict]:
        return [dict(row) for row in self._cursor.fetchall()]

    @property
    def lastrowid(self) -> int | None:
        return self._cursor.lastrowid

    @property
    def rowcount(self) -> int:
        return self._cursor.rowcount

    def close(self) -> None:
        self._cursor.close()


def sqlite_database_path(database: str) -> Path:
    settings = get_settings()
    return Path(settings.sqlite_data_dir) / f"{database}.db"


def attach_database(cur, database: str) -> str:
    """Address a second configured database in the current write transaction."""
    if database not in configured_database_names():
        raise ValueError("Unknown database.")
    if get_settings().db_backend.lower() == "sqlite":
        cur.execute("ATTACH DATABASE ? AS linked_db", (str(sqlite_database_path(database)),))
        return "linked_db"
    return "`" + database.replace("`", "``") + "`"


def configured_database_names() -> list[str]:
    settings = get_settings()
    return [
        settings.db_system,
        settings.db_main,
        settings.db_products,
        settings.db_fleet,
        settings.db_work,
        settings.db_osp,
        settings.db_finance,
        settings.db_miscellaneous,
        settings.db_observations,
    ]


def sqlite_schema_key(database: str) -> str:
    settings = get_settings()
    database_map = {
        settings.db_system: "system",
        settings.db_main: "main",
        settings.db_products: "products",
        settings.db_fleet: "fleet",
        settings.db_work: "work",
        settings.db_osp: "osp",
        settings.db_finance: "finance",
        settings.db_miscellaneous: "miscellaneous",
        settings.db_observations: "observations",
    }
    return database_map.get(database, database)


def initialize_configured_sqlite_databases() -> list[Path]:
    settings = get_settings()
    if settings.db_backend.lower() != "sqlite":
        raise DatabaseUnavailable("SQLite initialization requires DB_BACKEND=sqlite.")

    paths: list[Path] = []
    for database in configured_database_names():
        conn = connect(database)
        conn.close()
        paths.append(sqlite_database_path(database))
    return paths


def connect(database: str):
    settings = get_settings()
    backend = settings.db_backend.lower()

    if backend == "sqlite":
        path = sqlite_database_path(database)
        path.parent.mkdir(parents=True, exist_ok=True)
        conn = sqlite3.connect(path)
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA foreign_keys = ON;")
        initialize_sqlite_database(conn, sqlite_schema_key(database))
        return conn

    if backend != "mariadb":
        raise DatabaseUnavailable(f"Unsupported database backend: {settings.db_backend}")

    if mariadb is None:
        raise DatabaseUnavailable("MariaDB driver is not installed.")

    try:
        conn = mariadb.connect(
            host=settings.db_host,
            port=settings.db_port,
            user=settings.db_user,
            password=settings.db_password,
            database=database,
        )
        if database == settings.db_system:
            try:
                with conn.cursor() as cursor:
                    initialize_prefixes(cursor, sqlite=False)
                conn.commit()
            except Exception:
                conn.close()
                raise
        return conn
    except mariadb.Error as exc:
        raise DatabaseUnavailable(str(exc)) from exc


@contextmanager
def db_cursor(database: str) -> Iterator[Any]:
    conn = connect(database)
    settings = get_settings()
    if settings.db_backend.lower() == "sqlite":
        cur = SQLiteCursorAdapter(conn.cursor())
    else:
        cur = conn.cursor(dictionary=True)
    try:
        yield cur
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        cur.close()
        conn.close()
