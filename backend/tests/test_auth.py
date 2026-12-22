import time

import jwt
import pytest
from fastapi.testclient import TestClient

from backend.core import auth
from backend.main import app, create_app
from backend.tests.conftest import (
    JANE,
    PUBLISHABLE_KEY,
    SAM,
    SIGNER,
    SUPABASE_URL,
    Signer,
    as_person,
    make_org,
)

OPEN = {("GET", "/api/health"), ("GET", "/api/config")}
RECORDS = "/api/organizations"


def api_routes() -> set[tuple[str, str]]:
    """Every method and address under /api, from the app's own list, hidden ones included."""
    contexts = [c for group in app.routes for c in getattr(group, "effective_route_contexts")()]
    found = {
        (method, c.path) for c in contexts if c.path.startswith("/api") for method in c.methods
    }
    documented = {
        (method.upper(), path)
        for path, methods in app.openapi()["paths"].items()
        for method in methods
    }
    assert documented and documented <= found  # so a change in FastAPI can't empty the list
    return found


@pytest.fixture
def signed_out(database):
    with TestClient(create_app(seed_on_start=False)) as c:
        yield c


def test_every_route_but_two_refuses_someone_signed_out(signed_out):
    refused = set()
    for method, path in api_routes():
        address = path.replace("{path:path}", "nothing-here")
        address = "/".join("1" if part.startswith("{") else part for part in address.split("/"))
        if signed_out.request(method, address).status_code == 401:
            refused.add((method, path))
    assert api_routes() - refused == OPEN


def test_no_documentation_pages_are_open(signed_out):
    for path in ("/docs", "/redoc", "/openapi.json"):
        assert "/api/organizations" not in signed_out.get(path).text


def bad_tokens() -> dict[str, str]:
    now = int(time.time())
    claims = {"aud": "authenticated", "iss": f"{SUPABASE_URL}/auth/v1", "email": JANE}
    unsigned = jwt.encode({**claims, "exp": now + 60}, "", algorithm="none")
    shared_secret = jwt.encode(
        {**claims, "exp": now + 60},
        "a-shared-secret-that-is-long-enough",
        algorithm="HS256",
        headers={"kid": SIGNER.key_id},
    )
    return {
        "expired": SIGNER.token(exp=now - 60),
        "no expiry": SIGNER.token(exp=None),
        "signed with another key": Signer(SIGNER.key_id).token(),
        "a key nobody published": Signer("unknown").token(),
        "unsigned": unsigned,
        "signed with a shared secret": shared_secret,
        "another issuer": SIGNER.token(iss="https://other.supabase.test/auth/v1"),
        "another audience": SIGNER.token(aud="anon"),
        "no email": SIGNER.token(email=None),
        "an empty email": SIGNER.token(email=""),
        "not a token": "hello",
    }


@pytest.mark.parametrize("problem", bad_tokens())
def test_a_bad_token_is_refused(signed_out, problem):
    headers = {"Authorization": f"Bearer {bad_tokens()[problem]}"}
    r = signed_out.post(RECORDS, json={"name": "Acme"}, headers=headers)
    assert r.status_code == 401
    assert signed_out.get(RECORDS, headers=as_person(JANE)).json() == []


def test_a_signed_out_body_that_is_not_json_gets_a_422_and_saves_nothing(signed_out):
    r = signed_out.post(RECORDS, content="{", headers={"Content-Type": "application/json"})
    assert r.status_code == 422
    assert signed_out.get(RECORDS, headers=as_person(JANE)).json() == []
    r = signed_out.post(RECORDS, json={"name": ""})
    assert r.status_code == 401


def test_a_good_token_is_let_in(signed_out):
    assert signed_out.get(RECORDS, headers=as_person(JANE)).status_code == 200


def test_nobody_is_let_in_when_the_public_keys_cannot_be_fetched(signed_out, monkeypatch):
    def unreachable(self):
        raise jwt.PyJWKClientConnectionError("no internet")

    monkeypatch.setattr(jwt.PyJWKClient, "fetch_data", unreachable)
    assert signed_out.get(RECORDS, headers=as_person(JANE)).status_code == 503


def test_a_project_with_no_public_keys_is_a_503(signed_out, monkeypatch):
    monkeypatch.setattr(jwt.PyJWKClient, "fetch_data", lambda self: {"keys": []})
    assert signed_out.get(RECORDS, headers=as_person(JANE)).status_code == 503


def test_the_public_keys_are_kept_between_requests(signed_out, monkeypatch):
    fetches = []

    def fetch(self):
        fetches.append(self.uri)
        self.jwk_set_cache.put(SIGNER.public_keys())
        return SIGNER.public_keys()

    monkeypatch.setattr(jwt.PyJWKClient, "fetch_data", fetch)
    for _ in range(3):
        assert signed_out.get(RECORDS, headers=as_person(JANE)).status_code == 200
    assert fetches == [f"{SUPABASE_URL}/auth/v1/.well-known/jwks.json"]
    assert auth.KEYS_KEPT_SECONDS == 600


def test_a_person_named_in_the_request_is_ignored(client):
    r = client.post(
        RECORDS,
        json={"name": "Acme", "created_by": SAM, "updated_by": SAM, "email": SAM, "by": SAM},
        params={"by": SAM},
        headers={"X-User": SAM, "X-Forwarded-User": SAM, "by": SAM},
    )
    assert r.json()["created_by"]["email"] == JANE
    assert r.json()["updated_by"]["email"] == JANE


def test_config_holds_only_what_the_browser_needs(signed_out):
    assert signed_out.get("/api/config").json() == {
        "supabase_url": SUPABASE_URL,
        "supabase_publishable_key": PUBLISHABLE_KEY,
    }


def test_me(client):
    make_org(client)
    assert client.get("/api/me").json() == {"name": "Jane Smith", "initials": "JS", "email": JANE}
