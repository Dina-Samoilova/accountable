from datetime import date

import pytest
from sqlalchemy import func, select

from backend.core import db
from backend.crm import activities as activities_mod
from backend.crm import organizations as organizations_mod
from backend.crm.tables import activities, contacts, deals, organizations
from backend.tests.conftest import (
    make_activity,
    make_contact,
    make_deal,
    make_org,
)


def entries(client, path):
    return client.get(path).json()["items"]


def test_previews(client):
    org = make_org(client, "Acme Corp")
    jane = make_contact(client, "Jane Smith", org=org)
    make_contact(client, "Bob Jones", org=org)
    d1 = make_deal(client, org, name="D1", contact=jane)
    make_deal(client, org, name="D2")
    make_activity(client, contact=jane)
    make_activity(client, contact=jane)
    make_activity(client, deal=d1)
    assert client.get(f"/api/organizations/{org['id']}/delete-preview").json() == {
        "name": "Acme Corp",
        "contacts": 2,
        "deals": 2,
        "activities": 0,
    }
    assert client.get(f"/api/contacts/{jane['id']}/delete-preview").json() == {
        "name": "Jane Smith",
        "contacts": 0,
        "deals": 1,
        "activities": 2,
    }
    assert client.get(f"/api/deals/{d1['id']}/delete-preview").json() == {
        "name": "D1",
        "contacts": 0,
        "deals": 0,
        "activities": 1,
    }


def test_deleting_an_organization_keeps_contacts_and_deals_with_a_note(client):
    org = make_org(client, "Acme Corp")
    c = make_contact(client, "Jane", org=org)
    d = make_deal(client, org)
    assert client.delete(f"/api/organizations/{org['id']}").status_code == 204
    assert client.get(f"/api/organizations/{org['id']}").status_code == 404
    got_c = client.get(f"/api/contacts/{c['id']}").json()
    got_d = client.get(f"/api/deals/{d['id']}").json()
    assert got_c["organization_id"] is None and got_d["organization_id"] is None
    note_c = entries(client, f"/api/contacts/{c['id']}/timeline")
    note_d = entries(client, f"/api/deals/{d['id']}/timeline")
    assert note_c[0]["description"] == "Organization Acme Corp (deleted)"
    assert note_d[0]["description"] == "Organization Acme Corp (deleted)"
    assert note_c[0]["kind"] == "deleted_link" and note_c[0]["is_automatic"] is True


def test_deleting_a_contact_deletes_its_activities_and_unlinks_its_deals(client):
    org = make_org(client)
    jane = make_contact(client, "Jane Smith", job_title="CFO", org=org)
    d = make_deal(client, org, contact=jane)
    make_activity(client, contact=jane)
    on_deal = make_activity(client, deal=d)
    assert client.delete(f"/api/contacts/{jane['id']}").status_code == 204
    got = client.get(f"/api/deals/{d['id']}").json()
    assert got["contact_id"] is None
    items = entries(client, f"/api/deals/{d['id']}/timeline")
    assert items[0]["description"] == "Main contact Jane Smith, CFO (deleted)"
    assert on_deal["id"] in [i["id"] for i in items]  # deal activities stay
    with db.transaction() as conn:
        assert (
            conn.execute(
                select(func.count())
                .select_from(activities)
                .where(activities.c.contact_id.is_not(None))
            ).scalar_one()
            == 0
        )


def test_contact_without_a_job_title(client):
    org = make_org(client)
    jane = make_contact(client, "Jane Smith")
    d = make_deal(client, org, contact=jane)
    client.delete(f"/api/contacts/{jane['id']}")
    assert (
        entries(client, f"/api/deals/{d['id']}/timeline")[0]["description"]
        == "Main contact Jane Smith (deleted)"
    )


def test_deleting_a_deal_deletes_its_activities(client):
    org = make_org(client)
    d = make_deal(client, org)
    make_activity(client, deal=d)
    client.post(f"/api/deals/{d['id']}/move", json={"stage": "qualified"})
    assert client.delete(f"/api/deals/{d['id']}").status_code == 204
    assert client.get(f"/api/deals/{d['id']}").status_code == 404
    with db.transaction() as conn:
        assert conn.execute(select(func.count()).select_from(activities)).scalar_one() == 0


def test_a_failure_part_way_leaves_everything_unchanged(client, monkeypatch):
    org = make_org(client, "Acme Corp")
    make_contact(client, "A", org=org)
    make_contact(client, "B", org=org)
    make_deal(client, org)
    calls = {"n": 0}
    real = activities_mod.write_deleted_link

    def flaky(*args, **kwargs):
        calls["n"] += 1
        if calls["n"] == 2:
            raise RuntimeError("boom")
        return real(*args, **kwargs)

    monkeypatch.setattr(activities_mod, "write_deleted_link", flaky)
    with pytest.raises(RuntimeError):
        with db.transaction() as conn:
            organizations_mod.delete_org(conn, org["id"], date(2026, 6, 15), by=None)
    with db.transaction() as conn:
        assert conn.execute(select(func.count()).select_from(organizations)).scalar_one() == 1
        assert (
            conn.execute(
                select(func.count())
                .select_from(contacts)
                .where(contacts.c.organization_id == org["id"])
            ).scalar_one()
            == 2
        )
        assert (
            conn.execute(
                select(func.count()).select_from(deals).where(deals.c.organization_id == org["id"])
            ).scalar_one()
            == 1
        )
        assert conn.execute(select(func.count()).select_from(activities)).scalar_one() == 0
