"""Every test gets its own temporary database. Nothing here can touch data/accountable.db."""

import os
import tempfile
from pathlib import Path

# Set before anything from backend is imported.
_SESSION_DIR = tempfile.mkdtemp(prefix="accountable-tests-")
os.environ["ACCOUNTABLE_DB"] = str(Path(_SESSION_DIR) / "session.db")
os.environ.pop("ACCOUNTABLE_E2E", None)

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from backend.core import db, settings  # noqa: E402
from backend.main import create_app  # noqa: E402

TODAY = "2026-06-15"
REAL_DB = (settings.ROOT / "data" / "accountable.db").resolve()


def pytest_sessionstart(session):
    if settings.db_path().resolve() == REAL_DB:
        raise RuntimeError("Refusing to run tests against data/accountable.db")


@pytest.fixture
def db_file(tmp_path, monkeypatch):
    path = tmp_path / "test.db"
    monkeypatch.setenv("ACCOUNTABLE_DB", str(path))
    monkeypatch.delenv("ACCOUNTABLE_E2E", raising=False)
    assert path.resolve() != REAL_DB
    return path


@pytest.fixture
def client(db_file):
    """An empty database and a client that sends a fixed X-Client-Date."""
    with TestClient(create_app(seed_on_start=False), headers={"X-Client-Date": TODAY}) as c:
        yield c


@pytest.fixture
def seeded_client(db_file):
    with TestClient(create_app(seed_on_start=True), headers={"X-Client-Date": TODAY}) as c:
        yield c


@pytest.fixture
def tx(client):
    """Run direct database work in its own short transaction."""
    return db.transaction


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
