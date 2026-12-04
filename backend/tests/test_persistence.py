from fastapi.testclient import TestClient

from backend.main import create_app


def test_a_record_survives_a_restart(db_file):
    with TestClient(create_app(seed_on_start=False)) as c:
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
    with TestClient(create_app(seed_on_start=False)) as c:
        assert [o["name"] for o in c.get("/api/organizations").json()] == ["Acme Corp"]
        assert c.get(f"/api/deals/{deal['id']}").json()["stage"] == "qualified"
        assert len(c.get(f"/api/deals/{deal['id']}/timeline").json()["items"]) == 1


def test_a_restart_does_not_reseed_a_database_with_data(db_file):
    with TestClient(create_app(seed_on_start=True)) as c:
        before = len(c.get("/api/deals").json())
        c.delete("/api/organizations/1")
        c.delete(f"/api/deals/{c.get('/api/deals').json()[0]['id']}")
    with TestClient(create_app(seed_on_start=True)) as c:
        assert len(c.get("/api/organizations").json()) == 9
        assert len(c.get("/api/deals").json()) == before - 1
