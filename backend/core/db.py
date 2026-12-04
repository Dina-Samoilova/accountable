"""Engine, shared metadata and transactions. All SQLite specifics live here."""

from contextlib import contextmanager
from pathlib import Path

from sqlalchemy import MetaData, create_engine, event
from sqlalchemy.engine import Connection, Engine

from backend.core import settings

metadata = MetaData()
_engine: Engine | None = None


def init_engine(path: Path | None = None) -> Engine:
    global _engine
    if _engine is not None:
        _engine.dispose()
    path = Path(path) if path else settings.db_path()
    path.parent.mkdir(parents=True, exist_ok=True)
    engine = create_engine(f"sqlite:///{path.as_posix()}", connect_args={"timeout": 30})

    @event.listens_for(engine, "connect")
    def _pragmas(dbapi_conn, _record):
        cur = dbapi_conn.cursor()
        cur.execute("PRAGMA foreign_keys=ON")
        cur.execute("PRAGMA journal_mode=WAL")
        cur.execute("PRAGMA synchronous=NORMAL")
        cur.close()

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


@contextmanager
def transaction():
    """One transaction: commits on success, rolls back on any exception."""
    with get_engine().begin() as conn:
        yield conn


Conn = Connection
