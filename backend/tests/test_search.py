import pytest

from backend.tests.conftest import make_contact, make_deal, make_org


def search(client, q) -> dict:
    r = client.get("/api/search", params={"q": q})
    assert r.status_code == 200, r.text
    return r.json()


def names(client, q, group="organizations") -> list[str]:
    return [found["name"] for found in search(client, q)[group]]


def test_finds_each_kind_by_part_of_its_name(client):
    org = client.post("/api/organizations", json={"name": "Acme Corp", "industry": "Retail"}).json()
    contact = make_contact(client, "Jo McAcmeson", org=org)
    alone = make_contact(client, "Acmena Diaz", email="other@example.com")
    deal = make_deal(client, org, name="The ACME deal")
    assert search(client, "acme") == {
        "organizations": [{"id": org["id"], "name": "Acme Corp", "detail": "Retail"}],
        "contacts": [
            {"id": alone["id"], "name": "Acmena Diaz", "detail": None},
            {"id": contact["id"], "name": "Jo McAcmeson", "detail": "Acme Corp"},
        ],
        "deals": [{"id": deal["id"], "name": "The ACME deal", "detail": "Acme Corp"}],
    }


@pytest.mark.parametrize("q", ["harbor", "HARBOR", "  Harbor ", "arbo"])
def test_any_case_and_any_part(client, q):
    make_org(client, "Harbor Foods")
    make_org(client, "Zed")
    assert names(client, q) == ["Harbor Foods"]


@pytest.mark.parametrize("q", ["émile", "ÉMILE", "Émile"])
def test_accented_letters_in_any_case(client, q):
    make_org(client, "Émile et Fils")
    make_org(client, "Emile")
    assert names(client, q) == ["Émile et Fils"]


def test_every_word_has_to_appear_in_any_order(client):
    make_org(client, "Harbor Foods Ltd")
    make_org(client, "Harbor Lights")
    assert names(client, "foods harbor") == ["Harbor Foods Ltd"]
    assert names(client, "harbor zed") == []


def test_five_at_most_in_each_group(client):
    org = make_org(client, "Alpha 0")
    for i in range(1, 7):
        make_org(client, f"Alpha {i}")
        make_deal(client, org, name=f"Alpha {i}")
    found = search(client, "alpha")
    assert [o["name"] for o in found["organizations"]] == [f"Alpha {i}" for i in range(5)]
    assert len(found["deals"]) == 5


def test_names_that_start_with_it_come_first_then_the_alphabet(client):
    for name in ("Big Sun", "Sunrise", "Asunder", "sundial", "Sun Two"):
        make_org(client, name)
    assert names(client, "sun") == ["Sun Two", "sundial", "Sunrise", "Asunder", "Big Sun"]


def test_accented_names_sort_with_their_plain_letter(client):
    for name in ("Zoe Ltd", "Émile Ltd", "Frank Ltd", "Adam Ltd", "Dan Ltd", "Yves Ltd"):
        make_org(client, name)
    assert names(client, "ltd") == ["Adam Ltd", "Dan Ltd", "Émile Ltd", "Frank Ltd", "Yves Ltd"]


@pytest.mark.parametrize(
    "q,expected", [("%", "100% Wool"), ("_", "snake_case"), ("\\", "back\\slash")]
)
def test_wildcards_are_ordinary_characters(client, q, expected):
    for name in ("100% Wool", "snake_case", "back\\slash", "Plain"):
        make_org(client, name)
    assert names(client, q) == [expected]


@pytest.mark.parametrize("q", ["", "   ", "\x00"])
def test_an_empty_search_finds_nothing(client, q):
    make_org(client)
    assert search(client, q) == {"organizations": [], "contacts": [], "deals": []}
    assert client.get("/api/search").json()["organizations"] == []


def test_a_very_long_search_is_refused(client):
    assert client.get("/api/search", params={"q": "a" * 100}).status_code == 200
    r = client.get("/api/search", params={"q": "a" * 101})
    assert r.status_code == 422
    assert "q" in r.json()["errors"]


def test_a_renamed_record_is_found_by_its_new_name(client):
    org = make_org(client, "Old Name")
    contact = make_contact(client, "Old Person")
    deal = make_deal(client, org, name="Old Deal")
    client.patch(f"/api/organizations/{org['id']}", json={"name": "Neu"})
    client.patch(f"/api/contacts/{contact['id']}", json={"name": "Neu"})
    client.patch(f"/api/deals/{deal['id']}", json={"name": "Neu"})
    assert all(not found for found in search(client, "old").values())
    assert all(len(found) == 1 for found in search(client, "neu").values())
