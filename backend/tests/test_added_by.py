"""Who added and last changed each record: Jane adds, Sam changes."""

import pytest

from backend import seed
from backend.tests.conftest import (
    JANE,
    SAM,
    as_person,
    make_activity,
    make_contact,
    make_deal,
    make_org,
)

JANE_SMITH = {"name": "Jane Smith", "email": JANE}
SAM_LEE = {"name": "Sam Lee", "email": SAM}
SAMPLE = {"name": "Sample data", "email": None}


@pytest.fixture
def as_sam(client):
    """Sends one request as Sam. Every other request is Jane's."""

    def send(method, path, **options):
        r = client.request(method, f"/api{path}", headers=as_person(SAM), **options)
        assert r.status_code < 300, r.text
        return r.json() if r.content else None

    return send


def who(record) -> tuple[dict, dict]:
    return record["created_by"], record["updated_by"]


def entries(client, path):
    return client.get(f"/api{path}/timeline").json()["items"]


def test_adding_and_editing_each_kind_of_record(client, as_sam):
    org = make_org(client)
    contact = make_contact(client, org=org)
    deal = make_deal(client, org)
    for path, record in (
        (f"/organizations/{org['id']}", org),
        (f"/contacts/{contact['id']}", contact),
        (f"/deals/{deal['id']}", deal),
    ):
        assert who(record) == (JANE_SMITH, JANE_SMITH)
        edited = as_sam("PATCH", path, json={"name": "New name"})
        assert who(edited) == (JANE_SMITH, SAM_LEE)
        assert edited["updated_at"] >= edited["created_at"]
        assert who(client.get(f"/api{path}").json()) == (JANE_SMITH, SAM_LEE)


def test_adding_and_editing_an_activity(client, as_sam):
    contact = make_contact(client)
    activity = make_activity(client, contact=contact)
    assert who(activity) == (JANE_SMITH, JANE_SMITH)
    edited = as_sam("PATCH", f"/activities/{activity['id']}", json={"description": "New"})
    assert who(edited) == (JANE_SMITH, SAM_LEE)
    assert who(entries(client, f"/contacts/{contact['id']}")[0]) == (JANE_SMITH, SAM_LEE)


def test_ticking_a_follow_up(client, as_sam):
    activity = make_activity(client, contact=make_contact(client), follow_up_date="2026-06-20")
    ticked = as_sam("PATCH", f"/activities/{activity['id']}/done", json={"done": True})
    assert who(ticked) == (JANE_SMITH, SAM_LEE)


def test_the_lists_the_board_and_the_dashboard_say_who(client):
    org = make_org(client)
    contact = make_contact(client, org=org)
    deal = make_deal(client, org, contact=contact)
    make_activity(client, deal=deal, follow_up_date="2026-06-16")
    for path in ("/organizations", "/contacts", "/deals"):
        assert who(client.get(f"/api{path}").json()[0]) == (JANE_SMITH, JANE_SMITH)
    assert who(client.get("/api/pipeline").json()["columns"][0]["cards"][0])[0] == JANE_SMITH
    dashboard = client.get("/api/dashboard").json()
    assert dashboard["recent_activity"][0]["created_by"] == JANE_SMITH
    assert dashboard["follow_ups"][0]["created_by"] == JANE_SMITH
    detail = client.get(f"/api/organizations/{org['id']}").json()
    assert who(detail["contacts"][0]) == who(detail["deals"][0]) == (JANE_SMITH, JANE_SMITH)


def test_a_win_changes_the_deal_and_its_contact_and_writes_both_entries_as_sam(client, as_sam):
    org = make_org(client)
    contact = make_contact(client, org=org, status="lead")
    deal = make_deal(client, org, contact=contact)
    moved = as_sam("POST", f"/deals/{deal['id']}/move", json={"stage": "won"})
    assert who(moved) == (JANE_SMITH, SAM_LEE)
    upgraded = client.get(f"/api/contacts/{contact['id']}").json()
    assert upgraded["status"] == "customer"
    assert who(upgraded) == (JANE_SMITH, SAM_LEE)
    automatic = [e for e in entries(client, f"/contacts/{contact['id']}") if e["is_automatic"]]
    assert {e["kind"] for e in automatic} == {"stage_change", "status_change"}
    assert all(who(e) == (SAM_LEE, SAM_LEE) for e in automatic)


def test_a_stage_changed_in_the_form(client, as_sam):
    deal = make_deal(client, make_org(client))
    edited = as_sam("PATCH", f"/deals/{deal['id']}", json={"stage": "qualified"})
    assert who(edited) == (JANE_SMITH, SAM_LEE)
    assert who(entries(client, f"/deals/{deal['id']}")[0]) == (SAM_LEE, SAM_LEE)


def test_a_deal_added_as_won_upgrades_its_contact(client, as_sam):
    org = make_org(client)
    contact = make_contact(client, status="lead")
    as_sam(
        "POST",
        "/deals",
        json={
            "name": "D",
            "organization_id": org["id"],
            "contact_id": contact["id"],
            "stage": "won",
            "value": 5,
        },
    )
    assert who(client.get(f"/api/contacts/{contact['id']}").json()) == (JANE_SMITH, SAM_LEE)


def test_deleting_a_record_changes_the_ones_it_was_linked_to(client, as_sam):
    org = make_org(client)
    contact = make_contact(client, org=org)
    deal = make_deal(client, org, contact=contact)
    as_sam("DELETE", f"/organizations/{org['id']}")
    assert who(client.get(f"/api/contacts/{contact['id']}").json()) == (JANE_SMITH, SAM_LEE)
    assert who(client.get(f"/api/deals/{deal['id']}").json()) == (JANE_SMITH, SAM_LEE)

    other = make_org(client, "Beta Ltd")
    client.patch(f"/api/deals/{deal['id']}", json={"organization_id": other["id"]})
    assert who(client.get(f"/api/deals/{deal['id']}").json()) == (JANE_SMITH, JANE_SMITH)
    as_sam("DELETE", f"/contacts/{contact['id']}")
    assert who(client.get(f"/api/deals/{deal['id']}").json()) == (JANE_SMITH, SAM_LEE)
    notes = [e for e in entries(client, f"/deals/{deal['id']}") if e["kind"] == "deleted_link"]
    assert [who(e)[0] for e in notes] == [SAM_LEE, SAM_LEE]


def test_editing_a_sample_record_keeps_who_added_it(client, as_sam):
    seed.reset()
    org = client.get("/api/organizations").json()[0]
    assert who(org) == (SAMPLE, SAMPLE)
    edited = as_sam("PATCH", f"/organizations/{org['id']}", json={"industry": "Retail"})
    assert who(edited) == (SAMPLE, SAM_LEE)


def test_timestamps_say_they_are_utc(client):
    org = make_org(client)
    assert org["created_at"].endswith("Z") and org["updated_at"].endswith("Z")
