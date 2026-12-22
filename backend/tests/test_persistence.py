from sqlalchemy import delete

from backend.core import db
from backend.main import create_app
from backend.tests.conftest import signed_in_client


def test_a_record_survives_a_restart(database):
    with signed_in_client(create_app(seed_on_start=False)) as c:
        org = c.post("/api/organizations", json={"name": "Acme Corp"}).json()
        deal = c.post(
            "/api/deals",
            json={
                "name": "D",
                "organization_id": org["id"],
                "stage": "new",
                "value": 10,
                "close_date": "2026-07-01",
            },
        ).json()
        c.post(f"/api/deals/{deal['id']}/move", json={"stage": "qualified"})
    with signed_in_client(create_app(seed_on_start=False)) as c:
        assert [o["name"] for o in c.get("/api/organizations").json()] == ["Acme Corp"]
        assert c.get(f"/api/deals/{deal['id']}").json()["stage"] == "qualified"
        assert len(c.get(f"/api/deals/{deal['id']}/timeline").json()["items"]) == 1


def test_a_restart_does_not_reseed_a_database_with_data(new_database):
    with signed_in_client(create_app()) as c:
        before = len(c.get("/api/deals").json())
        c.delete(f"/api/organizations/{c.get('/api/organizations').json()[0]['id']}")
        c.delete(f"/api/deals/{c.get('/api/deals').json()[0]['id']}")
    with signed_in_client(create_app()) as c:
        assert len(c.get("/api/organizations").json()) == 9
        assert len(c.get("/api/deals").json()) == before - 1


def test_an_emptied_database_stays_empty_after_a_restart(new_database):
    with signed_in_client(create_app()):
        with db.transaction() as conn:
            for table in reversed(db.metadata.sorted_tables):
                assert conn.execute(delete(table)).rowcount > 0
    with signed_in_client(create_app()) as c:
        for kind in ("organizations", "contacts", "deals"):
            assert c.get(f"/api/{kind}").json() == []
