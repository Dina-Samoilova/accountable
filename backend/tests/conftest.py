"""Every test gets its own database: a temporary SQLite file, or with ACCOUNTABLE_TEST_POSTGRES the
Postgres it names, emptied before each test. Nothing here uses the internet or reads .env."""

import json
import os
import shutil
import tempfile
import time
from datetime import date
from pathlib import Path

# Set before anything from backend is imported.
_SESSION_DIR = Path(tempfile.mkdtemp(prefix="accountable-tests-"))
SUPABASE_URL = "https://project.supabase.test"
PUBLISHABLE_KEY = "publishable-for-tests"
os.environ["ACCOUNTABLE_DB"] = str(_SESSION_DIR / "session.db")
os.environ["SUPABASE_URL"] = SUPABASE_URL
os.environ["SUPABASE_PUBLISHABLE_KEY"] = PUBLISHABLE_KEY
os.environ.pop("ACCOUNTABLE_E2E", None)
os.environ.pop("DATABASE_URL", None)

import jwt  # noqa: E402
import pytest  # noqa: E402
from cryptography.hazmat.primitives.asymmetric import ec  # noqa: E402
from fastapi import FastAPI  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from jwt.algorithms import ECAlgorithm  # noqa: E402
from sqlalchemy import URL, make_url  # noqa: E402

from backend.core import auth, db  # noqa: E402
from backend.crm import activities, deals  # noqa: E402
from backend.main import create_app  # noqa: E402

TODAY = "2026-06-15"
JANE = "jane.smith@acme.com"
SAM = "sam.lee@acme.com"

# ---- Which database ----


def local_postgres(address: str | None) -> URL | None:
    """The tests wipe this database, so it can only ever be on this computer."""
    if not address:
        return None
    url = make_url(address)
    # Options after "?" can name another host, so there may be none
    if url.host != "localhost" or url.query:
        raise RuntimeError("ACCOUNTABLE_TEST_POSTGRES must be a plain address on localhost")
    return url


POSTGRES = local_postgres(os.environ.get("ACCOUNTABLE_TEST_POSTGRES"))


def pytest_addoption(parser):
    parser.addoption("--postgres", action="store_true", help="refuse to run on SQLite")


def pytest_configure(config):
    if config.getoption("--postgres") and POSTGRES is None:
        raise pytest.UsageError(
            "Put the address of an empty Postgres on localhost in ACCOUNTABLE_TEST_POSTGRES."
            " The tests wipe it"
        )


sqlite_only = pytest.mark.skipif(POSTGRES is not None, reason="This is about SQLite itself")
postgres_only = pytest.mark.skipif(POSTGRES is None, reason="This is about Postgres itself")
timed_on_sqlite = pytest.mark.skipif(
    POSTGRES is not None, reason="Response times are measured with SQLite"
)


def _use_postgres(monkeypatch, *statements: str) -> None:
    assert POSTGRES is not None
    address = POSTGRES.render_as_string(hide_password=False)
    monkeypatch.delenv("ACCOUNTABLE_DB", raising=False)
    monkeypatch.setenv("DATABASE_URL", address)
    engine = db.init_engine()
    with engine.begin() as conn:
        for statement in statements:
            conn.exec_driver_sql(statement)
    db.dispose_engine()


@pytest.fixture(scope="session")
def migrated_file() -> Path:
    """Migrated once and copied for each test, so the migrations don't run for every one."""
    path = _SESSION_DIR / "migrated.db"
    db.init_engine(URL.create("sqlite", database=path.as_posix()))
    db.prepare()
    db.dispose_engine()
    return path


@pytest.fixture
def new_database(tmp_path, monkeypatch):
    """A database with no tables, the way the first start finds it."""
    if POSTGRES is None:
        monkeypatch.setenv("ACCOUNTABLE_DB", str(tmp_path / "test.db"))
    else:
        _use_postgres(monkeypatch, "DROP SCHEMA public CASCADE", "CREATE SCHEMA public")
    yield
    db.dispose_engine()


@pytest.fixture
def database(tmp_path, monkeypatch, request):
    """A migrated database with no records."""
    if POSTGRES is None:
        path = tmp_path / "test.db"
        shutil.copyfile(request.getfixturevalue("migrated_file"), path)
        monkeypatch.setenv("ACCOUNTABLE_DB", str(path))
    else:
        _use_postgres(monkeypatch)
        db.init_engine()
        db.prepare()
        tables = ", ".join(t.name for t in db.metadata.sorted_tables)
        _use_postgres(monkeypatch, f"TRUNCATE {tables} RESTART IDENTITY")
    yield
    db.dispose_engine()


# ---- Signing in ----


class Signer:
    """Makes tokens the way Supabase does, with a key of its own."""

    def __init__(self, key_id: str = "test-key"):
        self.private_key = ec.generate_private_key(ec.SECP256R1())
        self.key_id = key_id

    def public_keys(self) -> dict:
        jwk = json.loads(ECAlgorithm.to_jwk(self.private_key.public_key()))
        return {"keys": [{**jwk, "kid": self.key_id, "alg": "ES256", "use": "sig"}]}

    def token(self, email: str | None = JANE, **changes) -> str:
        claims = {
            "iss": f"{SUPABASE_URL}/auth/v1",
            "aud": "authenticated",
            "exp": int(time.time()) + 3600,
            "email": email,
            **changes,
        }
        kept = {name: value for name, value in claims.items() if value is not None}
        return jwt.encode(kept, self.private_key, algorithm="ES256", headers={"kid": self.key_id})


SIGNER = Signer()


@pytest.fixture(autouse=True)
def public_keys(monkeypatch):
    """Answers for Supabase's public keys. The only thing the app fetches from the internet."""
    auth.forget_public_keys()
    monkeypatch.setattr(jwt.PyJWKClient, "fetch_data", lambda self: SIGNER.public_keys())


def as_person(email: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {SIGNER.token(email)}"}


def signed_in_client(app: FastAPI, email: str = JANE) -> TestClient:
    return TestClient(app, headers={"X-Client-Date": TODAY, **as_person(email)})


@pytest.fixture
def client(database):
    """An empty database, and Jane Smith signed in with a fixed X-Client-Date."""
    with signed_in_client(create_app(seed_on_start=False)) as c:
        yield c


# ---- Many rows at once, straight into the database. Quicker than the API. ----


def add_deals(org: dict, names: list[str], stage: str = "new", value: int = 1000) -> list[dict]:
    today = date.fromisoformat(TODAY)
    body = {"organization_id": org["id"], "stage": stage, "value": value, "close_date": TODAY}
    with db.transaction() as conn:
        return [deals.create(conn, {**body, "name": n}, today, by=JANE) for n in names]


def add_activities(bodies: list[dict]) -> list[dict]:
    base = {"kind": "note", "description": "Hello", "date": TODAY}
    today = date.fromisoformat(TODAY)
    with db.transaction() as conn:
        return [activities.create(conn, {**base, **b}, today, by=JANE) for b in bodies]


# ---- Factory helpers (through the API) ----


def make_org(client, name="Acme Corp", **extra):
    r = client.post("/api/organizations", json={"name": name, **extra})
    assert r.status_code == 201, r.text
    return r.json()


def make_contact(client, name="Jane Smith", org=None, **extra):
    body = {
        "name": name,
        "email": f"{name.lower().replace(' ', '.')}@example.com",
        "status": "lead",
        **extra,
    }
    if org is not None:
        body["organization_id"] = org["id"] if isinstance(org, dict) else org
    r = client.post("/api/contacts", json=body)
    assert r.status_code == 201, r.text
    return r.json()


def make_deal(client, org, name="Website rebuild", stage="new", value=1000, contact=None, **extra):
    body = {
        "name": name,
        "organization_id": org["id"] if isinstance(org, dict) else org,
        "stage": stage,
        "value": value,
        "close_date": "2026-07-15",
        **extra,
    }
    if contact is not None:
        body["contact_id"] = contact["id"] if isinstance(contact, dict) else contact
    r = client.post("/api/deals", json=body)
    assert r.status_code == 201, r.text
    return r.json()


def make_activity(
    client, *, contact=None, deal=None, kind="note", description="Hello", date=TODAY, **extra
):
    body = {"kind": kind, "description": description, "date": date, **extra}
    if contact is not None:
        body["contact_id"] = contact["id"]
    if deal is not None:
        body["deal_id"] = deal["id"]
    r = client.post("/api/activities", json=body)
    assert r.status_code == 201, r.text
    return r.json()
