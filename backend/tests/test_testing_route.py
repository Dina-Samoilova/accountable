from fastapi.testclient import TestClient

from backend.main import create_app


def test_reset_route_is_404_unless_e2e_is_on(db_file):
    with TestClient(create_app(seed_on_start=False)) as c:
        assert c.post("/api/_test/reset").status_code == 404


def test_reset_route_restores_sample_data_when_e2e_is_on(db_file, monkeypatch):
    monkeypatch.setenv("ACCOUNTABLE_E2E", "1")
    with TestClient(create_app(seed_on_start=False)) as c:
        assert c.post("/api/_test/reset").status_code == 200
        assert len(c.get("/api/organizations").json()) == 10
        c.post("/api/organizations", json={"name": "Extra"})
        c.post("/api/_test/reset")
        assert len(c.get("/api/organizations").json()) == 10
