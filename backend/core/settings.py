"""Settings from the environment, and from .env on your own computer.

Read when the app starts, not when it is imported, so `npm run types` works without them."""

import os
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path

from dotenv import dotenv_values
from sqlalchemy import URL, make_url
from sqlalchemy.exc import ArgumentError

ROOT = Path(__file__).resolve().parents[2]
ENV_FILE = ROOT / ".env"

POSTGRES_DRIVER = "postgresql+psycopg"


class SettingsError(Exception):
    """A setting is missing or can't be used. The message never holds a setting's value."""


@dataclass(frozen=True)
class Supabase:
    url: str
    publishable_key: str


def sqlite_path() -> str | None:
    return os.environ.get("ACCOUNTABLE_DB") or None


def e2e_enabled() -> bool:
    return os.environ.get("ACCOUNTABLE_E2E") == "1"


@lru_cache(maxsize=4)
def _env_file(path: Path) -> dict[str, str | None]:
    return dotenv_values(path)


def _read(name: str) -> str:
    """The environment wins over .env, and a test database means .env isn't read at all."""
    value = os.environ.get(name)
    if not value and sqlite_path() is None:
        value = _env_file(ENV_FILE).get(name)
    if not value or not value.strip():
        raise SettingsError(f"{name} is missing. Set it in .env, or in Render's dashboard.")
    return value.strip()


def database_url() -> URL:
    """The test database if there is one, otherwise the Postgres in DATABASE_URL."""
    path = sqlite_path()
    if path is not None:
        return URL.create("sqlite", database=Path(path).as_posix())
    if e2e_enabled():
        raise SettingsError(
            "ACCOUNTABLE_E2E=1 opens the test sign-in, so it needs ACCOUNTABLE_DB, a SQLite file."
        )
    return postgres_url(_read("DATABASE_URL"))


def postgres_url(value: str) -> URL:
    try:
        url = make_url(value)
    except (ArgumentError, ValueError):
        # Not chained: the original error could show the password in the log
        raise SettingsError("DATABASE_URL isn't a valid Postgres address.") from None
    if url.get_backend_name() not in ("postgresql", "postgres"):
        raise SettingsError("DATABASE_URL must be a Postgres address (postgresql://...).")
    return url.set(drivername=POSTGRES_DRIVER)


def supabase() -> Supabase:
    return Supabase(
        url=_read("SUPABASE_URL").rstrip("/"),
        publishable_key=_read("SUPABASE_PUBLISHABLE_KEY"),
    )
