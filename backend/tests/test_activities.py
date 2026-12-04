import pytest
from sqlalchemy import insert
from sqlalchemy.exc import IntegrityError

from backend.core import db
from backend.crm.tables import activities
from backend.tests.conftest import TODAY, make_activity, make_contact, make_deal, make_org


def test_exactly_one_of_contact_or_deal(client):
    org = make_org(client)
    c, d = make_contact(client), make_deal(client, org)
    base = {"kind": "note", "description": "Hi", "date": TODAY}
    assert client.post("/api/activities", json=base).status_code == 422
    both = client.post("/api/activities", json={**base, "contact_id": c["id"], "deal_id": d["id"]})
    assert both.status_code == 422
    assert client.post("/api/activities", json={**base, "contact_id": c["id"]}).status_code == 201
    assert client.post("/api/activities", json={**base, "deal_id": d["id"]}).status_code == 201


def test_database_check_constraint(client):
    with pytest.raises(IntegrityError):
        with db.transaction() as conn:
            conn.execute(
                insert(activities).values(
                    kind="note",
                    description="x",
                    date=__import__("datetime").date(2026, 1, 1),
                    done=False,
                    is_automatic=False,
                    created_at=__import__("datetime").datetime(2026, 1, 1),
                    updated_at=__import__("datetime").datetime(2026, 1, 1),
                )
            )


def test_edit_delete_and_done_on_logged_activities(client):
    c = make_contact(client)
    a = make_activity(client, contact=c, follow_up_date="2026-06-20")
    r = client.patch(f"/api/activities/{a['id']}", json={"description": "Updated", "kind": "call"})
    assert r.json()["description"] == "Updated" and r.json()["kind"] == "call"
    assert (
        client.patch(f"/api/activities/{a['id']}/done", json={"done": True}).json()["done"] is True
    )
    assert (
        client.patch(f"/api/activities/{a['id']}/done", json={"done": False}).json()["done"]
        is False
    )
    assert client.delete(f"/api/activities/{a['id']}").status_code == 204
    assert client.patch(f"/api/activities/{a['id']}", json={"description": "x"}).status_code == 404


def _automatic_entry(client):
    org = make_org(client)
    deal = make_deal(client, org)
    client.post(f"/api/deals/{deal['id']}/move", json={"stage": "qualified"})
    items = client.get(f"/api/deals/{deal['id']}/timeline").json()["items"]
    return next(i for i in items if i["is_automatic"])


def test_automatic_entries_are_read_only(client):
    entry = _automatic_entry(client)
    assert (
        client.patch(f"/api/activities/{entry['id']}", json={"description": "x"}).status_code == 403
    )
    assert client.delete(f"/api/activities/{entry['id']}").status_code == 403
    assert (
        client.patch(f"/api/activities/{entry['id']}/done", json={"done": True}).status_code == 403
    )


def test_future_date_is_allowed(client):
    c = make_contact(client)
    assert make_activity(client, contact=c, date="2027-03-01")["date"] == "2027-03-01"


def test_marking_done_without_a_follow_up_date_is_422(client):
    c = make_contact(client)
    a = make_activity(client, contact=c)
    r = client.patch(f"/api/activities/{a['id']}/done", json={"done": True})
    assert r.status_code == 422
    assert r.json()["errors"] == {"done": "Add a follow-up date first"}
    r = client.post(
        "/api/activities",
        json={
            "kind": "note",
            "description": "x",
            "date": TODAY,
            "contact_id": c["id"],
            "done": True,
        },
    )
    assert r.status_code == 422


def test_removing_the_follow_up_date_sets_done_back_to_false(client):
    c = make_contact(client)
    a = make_activity(client, contact=c, follow_up_date="2026-06-20")
    client.patch(f"/api/activities/{a['id']}/done", json={"done": True})
    r = client.patch(f"/api/activities/{a['id']}", json={"follow_up_date": None})
    assert r.status_code == 200
    assert r.json()["follow_up_date"] is None
    assert r.json()["done"] is False


def test_unknown_contact_or_deal_is_422(client):
    r = client.post(
        "/api/activities",
        json={"kind": "note", "description": "x", "date": TODAY, "contact_id": 999},
    )
    assert r.status_code == 422
