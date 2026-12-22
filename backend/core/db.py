"""Engine, shared metadata, transactions and migrations.

Everything specific to SQLite or Postgres lives here and in the migrations."""

from collections.abc import Callable
from contextlib import contextmanager
from pathlib import Path

from alembic import command
from alembic.config import Config
from sqlalchemy import (
    URL,
    BigInteger,
    Integer,
    MetaData,
    String,
    create_engine,
    event,
    func,
    inspect,
    select,
)
from sqlalchemy.engine import Connection, CursorResult, Engine

from backend.core import settings

MIGRATIONS = Path(__file__).resolve().parents[1] / "migrations"

# Supabase's session pooler allows about 15 connections in all, shared by every copy of the app.
MAX_CONNECTIONS = 5

# Any fixed number: every copy of the app takes the same lock before it writes.
WRITE_LOCK = 4_172_026

# 64-bit on Postgres. SQLite's INTEGER is already 64-bit, and only INTEGER numbers its own ids.
BigInt = BigInteger().with_variant(Integer(), "sqlite")

# Compared and sorted by character code on both databases, so search gives the same order.
KeyText = String().with_variant(String(collation="C"), "postgresql")

metadata = MetaData()
_engine: Engine | None = None


def sqlite_engine(url: URL) -> Engine:
    engine = create_engine(url, connect_args={"timeout": 30, "isolation_level": None})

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

    return engine


def postgres_engine(url: URL) -> Engine:
    is_local = url.host in ("localhost", "127.0.0.1")
    return create_engine(
        url,
        pool_size=MAX_CONNECTIONS,
        max_overflow=0,
        pool_pre_ping=True,
        connect_args={} if is_local or "sslmode" in url.query else {"sslmode": "require"},
    )


def init_engine(url: URL | None = None) -> Engine:
    global _engine
    dispose_engine()
    url = url or settings.database_url()
    if url.get_backend_name() == "sqlite":
        assert url.database is not None
        Path(url.database).parent.mkdir(parents=True, exist_ok=True)
        _engine = sqlite_engine(url)
    else:
        _engine = postgres_engine(url)
    return _engine


def get_engine() -> Engine:
    if _engine is None:
        raise RuntimeError("Database engine is not initialised")
    return _engine


def dispose_engine() -> None:
    global _engine
    if _engine is not None:
        _engine.dispose()
        _engine = None


def inserted_id(result: CursorResult) -> int:
    """The id of the row an insert just created."""
    assert result.inserted_primary_key is not None
    return result.inserted_primary_key[0]


@contextmanager
def transaction(readonly: bool = False):
    """One transaction: commits on success, rolls back on any exception.

    Writes happen one at a time on both databases. `readonly` is for GET routes, which don't wait
    and see the data as it was at one moment, so a total always matches the rows it adds up.
    """
    engine = get_engine()
    is_postgres = engine.dialect.name == "postgresql"
    if readonly:
        # SQLite reads this way by itself. Postgres has to be asked.
        level = {"isolation_level": "REPEATABLE READ"} if is_postgres else {}
        engine = engine.execution_options(readonly=True, **level)
    with engine.begin() as conn:
        if is_postgres and not readonly:
            conn.execute(select(func.pg_advisory_xact_lock(WRITE_LOCK)))
        yield conn


def migrate(conn: Connection) -> bool:
    """Bring the tables up to date in the caller's transaction. True if there were none before."""
    is_new = not inspect(conn).has_table("alembic_version")
    config = Config()
    config.set_main_option("script_location", MIGRATIONS.as_posix())
    config.attributes["connection"] = conn
    command.upgrade(config, "head")
    return is_new


def prepare(fill: Callable[[Connection], None] | None = None) -> None:
    """Migrate, and `fill` a database that had no tables. One transaction, so two copies of the
    app starting at once take turns, and a failure leaves the database as it was."""
    with transaction() as conn:
        if migrate(conn) and fill is not None:
            fill(conn)


Conn = Connection
