import pytest

from backend.crm import contacts as contacts_mod
from backend.crm import organizations as organizations_mod
from backend.tests.conftest import (
    TODAY,
    add_activities,
    make_activity,
    make_contact,
    make_deal,
    make_org,
    sqlite_only,
)


def test_deal_created_as_won_makes_its_lead_a_customer(client):
    org = make_org(client)
    lead = make_contact(client, "Jane Smith", org=org, status="lead")
    make_deal(client, org, stage="won", contact=lead)
    assert client.get(f"/api/contacts/{lead['id']}").json()["status"] == "customer"
    entries = client.get(f"/api/contacts/{lead['id']}/timeline").json()["items"]
    assert any(e["kind"] == "status_change" for e in entries)


def test_deal_created_as_lost_does_not_change_the_contact(client):
    org = make_org(client)
    lead = make_contact(client, "Jane Smith", org=org, status="lead")
    make_deal(client, org, stage="lost", contact=lead)
    assert client.get(f"/api/contacts/{lead['id']}").json()["status"] == "lead"


def test_a_raced_duplicate_organization_is_a_409_not_a_500(client, monkeypatch):
    existing = make_org(client, "Acme Corp")
    real = organizations_mod._check_duplicate
    calls = {"n": 0}

    def skip_first(conn, key, own_id=None):
        calls["n"] += 1
        if calls["n"] > 1:
            real(conn, key, own_id)

    monkeypatch.setattr(organizations_mod, "_check_duplicate", skip_first)
    r = client.post("/api/organizations", json={"name": "acme corp "})
    assert r.status_code == 409
    assert r.json()["id"] == existing["id"]


def test_a_raced_duplicate_contact_email_is_a_409_not_a_500(client, monkeypatch):
    existing = make_contact(client, "Jane Smith")
    real = contacts_mod._check_duplicate
    calls = {"n": 0}

    def skip_first(conn, key, own_id=None):
        calls["n"] += 1
        if calls["n"] > 1:
            real(conn, key, own_id)

    monkeypatch.setattr(contacts_mod, "_check_duplicate", skip_first)
    r = client.post(
        "/api/contacts",
        json={"name": "Other", "email": existing["email"].upper(), "status": "lead"},
    )
    assert r.status_code == 409
    assert r.json()["id"] == existing["id"]


def test_dashboard_follow_ups_are_capped_at_100(client):
    org = make_org(client)
    deal = make_deal(client, org)
    add_activities([{"deal_id": deal["id"], "follow_up_date": TODAY}] * 105)
    assert len(client.get("/api/dashboard").json()["follow_ups"]) == 100


def test_deal_timeline_entries_carry_no_label(client):
    org = make_org(client)
    deal = make_deal(client, org)
    make_activity(client, deal=deal)
    items = client.get(f"/api/deals/{deal['id']}/timeline").json()["items"]
    assert items and all(i["label"] is None for i in items)


def test_ids_too_big_for_the_database_are_404_or_422_not_500(client):
    org = make_org(client)
    assert client.get("/api/deals/99999999999999999999").status_code == 404
    assert client.get("/api/contacts/99999999999999999999/timeline").status_code == 404
    body = {
        "name": "x",
        "organization_id": 10**30,
        "stage": "new",
        "value": 1,
        "close_date": "2030-01-01",
    }
    assert client.post("/api/deals", json=body).status_code == 422
    body["organization_id"] = org["id"]
    assert client.post("/api/deals", json=body).status_code == 201


def test_closed_days_out_of_range_is_422(client):
    assert client.get("/api/pipeline?closed_days=99999999999").status_code == 422
    assert client.get("/api/pipeline?closed_days=all").status_code == 200


def test_client_date_out_of_range_falls_back_to_utc(client):
    for value in ("0001-01-01", "9999-12-31"):
        assert client.get("/api/dashboard", headers={"X-Client-Date": value}).status_code == 200
        assert client.get("/api/pipeline", headers={"X-Client-Date": value}).status_code == 200


@sqlite_only
def test_a_transaction_holds_the_write_lock_from_its_first_read(client):
    import sqlite3

    from backend.core import db

    path = db.get_engine().url.database
    assert path is not None
    other = sqlite3.connect(path, timeout=0, isolation_level=None)
    try:
        with db.transaction() as conn:
            conn.exec_driver_sql("SELECT count(*) FROM deals").scalar()  # a read, no write yet
            with pytest.raises(sqlite3.OperationalError):
                other.execute("BEGIN IMMEDIATE")
        other.execute("BEGIN IMMEDIATE")  # free again once the transaction ends
        other.execute("ROLLBACK")
    finally:
        other.close()


def test_a_lost_deal_with_no_history_is_left_out_of_the_funnel(client):
    org = make_org(client)
    make_deal(client, org, stage="lost")
    funnel = client.get("/api/dashboard").json()["funnel"]
    assert [step["count"] for step in funnel] == [0, 0, 0, 0, 0]


def test_true_is_not_a_whole_number_for_value_or_probability(client):
    org = make_org(client)
    body = {"name": "D", "organization_id": org["id"], "stage": "new", "close_date": "2026-12-10"}
    r = client.post("/api/deals", json={**body, "value": True})
    assert r.status_code == 422
    assert r.json()["errors"]["value"] == "Enter a whole number"
    r = client.post("/api/deals", json={**body, "value": 100, "probability": True})
    assert r.status_code == 422


@sqlite_only
def test_reads_do_not_take_the_write_lock(client):
    import sqlite3

    from backend.core import db

    path = db.get_engine().url.database
    assert path is not None
    other = sqlite3.connect(path, isolation_level=None, timeout=0.2)
    other.execute("BEGIN IMMEDIATE")  # another writer holds the lock
    try:
        assert client.get("/api/organizations").status_code == 200
    finally:
        other.execute("ROLLBACK")
        other.close()
