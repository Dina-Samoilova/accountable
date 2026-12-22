import pytest
from fastapi.testclient import TestClient

from backend.main import create_app
from backend.tests.conftest import JANE, as_person

PAGE = "<!doctype html><title>Accountable</title>"


@pytest.fixture
def built(database, tmp_path):
    dist = tmp_path / "site" / "dist"
    (dist / "assets").mkdir(parents=True)
    (dist / "index.html").write_text(PAGE, encoding="utf-8")
    (dist / "assets" / "app-1a2b.js").write_text("run()", encoding="utf-8")
    (dist.parent / "secret.txt").write_text("private", encoding="utf-8")
    with TestClient(create_app(seed_on_start=False, dist=dist)) as c:
        yield c


@pytest.mark.parametrize("path", ["/", "/deals", "/organizations/3", "/assets/missing.js"])
def test_a_page_address_gets_the_app(built, path):
    r = built.get(path)
    assert (r.status_code, r.text) == (200, PAGE)
    assert r.headers["cache-control"] == "no-cache"


def test_a_file_gets_the_file(built):
    r = built.get("/assets/app-1a2b.js")
    assert r.text == "run()"
    assert "javascript" in r.headers["content-type"]
    assert "immutable" in r.headers["cache-control"]


@pytest.mark.parametrize("method", ["GET", "POST", "PATCH", "DELETE"])
def test_an_unknown_api_address_is_a_json_404(built, method):
    r = built.request(method, "/api/nothing-here", headers=as_person(JANE))
    assert r.status_code == 404
    assert r.json() == {"message": "Not found"}


@pytest.mark.parametrize(
    "path",
    [
        "/../secret.txt",
        "/%2e%2e/secret.txt",
        "/assets/..%2f..%2f..%2fsecret.txt",
        "/..%5csecret.txt",
        "/%00",
    ],
)
def test_a_path_cannot_climb_out_of_the_folder(built, path):
    r = built.get(path)
    assert (r.status_code, r.text) == (200, PAGE)


def test_without_a_build_it_says_what_to_run(database, tmp_path):
    with TestClient(create_app(seed_on_start=False, dist=tmp_path / "none")) as c:
        r = c.get("/")
        assert r.status_code == 404
        assert "npm run build" in r.json()["message"]
        assert c.get("/api/health").status_code == 200
