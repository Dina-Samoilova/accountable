import jwt
import pytest
from fastapi.testclient import TestClient

from backend import testing
from backend.main import create_app
from backend.tests.conftest import JANE, as_person, sqlite_only

AUTH = "/api/_test/supabase/auth/v1"
SIGN_IN = f"{AUTH}/token?grant_type=password"
GOOD = {"email": "jane.smith@example.com", "password": testing.PASSWORD}


@pytest.fixture
def e2e(database, monkeypatch):
    monkeypatch.setenv("ACCOUNTABLE_E2E", "1")
    with TestClient(create_app(seed_on_start=False)) as c:
        keys = c.get(f"{AUTH}/.well-known/jwks.json").json()
        monkeypatch.setattr(jwt.PyJWKClient, "fetch_data", lambda self: keys)
        yield c


def test_none_of_it_exists_in_a_normal_run(database):
    with TestClient(create_app(seed_on_start=False)) as c:
        for method, path in (
            ("POST", "/api/_test/reset"),
            ("POST", SIGN_IN),
            ("GET", f"{AUTH}/.well-known/jwks.json"),
        ):
            assert c.request(method, path, json=GOOD).status_code == 401
            r = c.request(method, path, json=GOOD, headers=as_person(JANE))
            assert r.status_code == 404


def sign_in(client) -> dict:
    session = client.post(SIGN_IN, json=GOOD).json()
    client.headers["Authorization"] = f"Bearer {session['access_token']}"
    return session


@sqlite_only
def test_the_reset_route_restores_the_sample_data(e2e):
    sign_in(e2e)
    assert e2e.post("/api/_test/reset").status_code == 200
    assert len(e2e.get("/api/organizations").json()) == 10
    e2e.post("/api/organizations", json={"name": "Extra"})
    e2e.post("/api/_test/reset")
    assert len(e2e.get("/api/organizations").json()) == 10


@sqlite_only
def test_the_stand_in_signs_people_in_and_renews_their_session(e2e):
    session = sign_in(e2e)
    assert e2e.get("/api/me").json()["name"] == "Jane Smith"
    renewed = e2e.post(
        f"{AUTH}/token?grant_type=refresh_token", json={"refresh_token": session["refresh_token"]}
    )
    assert renewed.json()["user"]["email"] == GOOD["email"]
    assert e2e.post(f"{AUTH}/logout?scope=local").status_code == 204


@sqlite_only
@pytest.mark.parametrize(
    "body", [{**GOOD, "password": "wrong"}, {**GOOD, "email": "nobody@example.com"}, {}]
)
def test_the_stand_in_refuses_a_wrong_sign_in(e2e, body):
    r = e2e.post(SIGN_IN, json=body)
    assert (r.status_code, r.json()["error_code"]) == (400, "invalid_credentials")
    assert e2e.post(f"{AUTH}/token?grant_type=refresh_token", json={}).status_code == 400
