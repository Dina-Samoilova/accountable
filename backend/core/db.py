"""Engine, shared metadata and transactions. All SQLite specifics live here."""

from contextlib import contextmanager
from pathlib import Path

from sqlalchemy import MetaData, create_engine, event
from sqlalchemy.engine import Connection, CursorResult, Engine

from backend.core import settings

metadata = MetaData()
_engine: Engine | None = None


def init_engine(path: Path | None = None) -> Engine:
    global _engine
    if _engine is not None:
        _engine.dispose()
    path = Path(path) if path else settings.db_path()
    path.parent.mkdir(parents=True, exist_ok=True)
    engine = create_engine(
        f"sqlite:///{path.as_posix()}", connect_args={"timeout": 30, "isolation_level": None}
    )

    @event.listens_for(engine, "connect")
    def _pragmas(dbapi_conn, _record):
        cur = dbapi_conn.cursor()
        cur.execute("PRAGMA foreign_keys=ON")
        cur.execute("PRAGMA journal_mode=WAL")
        cur.execute("PRAGMA synchronous=NORMAL")
        cur.close()

    @event.listens_for(engine, "begin")
    def _begin_immediate(conn):
        # Take the write lock up front, so a read followed by a write can't fail with
        # "database is locked".
        # Read-only requests skip it, so they don't queue behind each other.
        read_only = conn.get_execution_options().get("readonly")
        conn.exec_driver_sql("BEGIN" if read_only else "BEGIN IMMEDIATE")

    _engine = engine
    return engine


def get_engine() -> Engine:
    if _engine is None:
        raise RuntimeError("Database engine is not initialised")
    return _engine


def dispose_engine() -> None:
    global _engine
    if _engine is not None:
        _engine.dispose()
        _engine = None


def create_all() -> None:
    """Creates every table that has been registered on `metadata` (each area imports its tables)."""
    metadata.create_all(get_engine())


def drop_all() -> None:
    metadata.drop_all(get_engine())


def inserted_id(result: CursorResult) -> int:
    """The id of the row an insert just created."""
    assert result.inserted_primary_key is not None
    return result.inserted_primary_key[0]


@contextmanager
def transaction(readonly: bool = False):
    """One transaction: commits on success, rolls back on any exception.

    `readonly` is for GET routes.
    """
    engine = get_engine().execution_options(readonly=True) if readonly else get_engine()
    with engine.begin() as conn:
        yield conn


Conn = Connection
