from backend.tests.conftest import make_contact, make_deal, make_org


def test_create_get_update(client):
    org = make_org(client, "Acme Corp", website="acme.com", industry="Software", notes="Big")
    assert org["website"] == "https://acme.com"
    got = client.get(f"/api/organizations/{org['id']}").json()
    assert got["name"] == "Acme Corp"
    assert got["contacts"] == [] and got["deals"] == []
    r = client.patch(f"/api/organizations/{org['id']}", json={"industry": "Retail"})
    assert r.status_code == 200
    assert r.json()["industry"] == "Retail"
    assert r.json()["name"] == "Acme Corp"


def test_list_has_counts_and_open_pipeline_value(client):
    acme = make_org(client, "Acme Corp")
    make_org(client, "Beta Ltd")
    c = make_contact(client, "Jane Smith", org=acme)
    make_deal(client, acme, name="A", stage="new", value=1000, contact=c)
    make_deal(client, acme, name="B", stage="negotiation", value=2500)
    make_deal(client, acme, name="C", stage="won", value=9000)
    make_deal(client, acme, name="D", stage="lost", value=7000)
    rows = {o["name"]: o for o in client.get("/api/organizations").json()}
    assert rows["Acme Corp"]["contact_count"] == 1
    assert rows["Acme Corp"]["deal_count"] == 4
    assert rows["Acme Corp"]["open_pipeline_value"] == 3500
    assert rows["Beta Ltd"]["contact_count"] == 0
    assert rows["Beta Ltd"]["open_pipeline_value"] == 0


def test_detail_lists_contacts_and_deals(client):
    acme = make_org(client)
    c = make_contact(client, org=acme)
    d = make_deal(client, acme, contact=c)
    got = client.get(f"/api/organizations/{acme['id']}").json()
    assert [x["id"] for x in got["contacts"]] == [c["id"]]
    assert [x["id"] for x in got["deals"]] == [d["id"]]


def test_duplicate_name_ignores_case_and_spaces(client):
    org = make_org(client, "Acme Corp")
    r = client.post("/api/organizations", json={"name": "  acme CORP "})
    assert r.status_code == 409
    assert r.json() == {
        "id": org["id"],
        "name": "Acme Corp",
        "message": "Acme Corp already exists.",
    }


def test_update_to_a_duplicate_name_is_refused_but_own_name_is_fine(client):
    make_org(client, "Acme Corp")
    beta = make_org(client, "Beta Ltd")
    assert (
        client.patch(f"/api/organizations/{beta['id']}", json={"name": "ACME corp"}).status_code
        == 409
    )
    assert (
        client.patch(f"/api/organizations/{beta['id']}", json={"name": " beta ltd "}).status_code
        == 200
    )


def test_missing_name_is_422(client):
    r = client.post("/api/organizations", json={"name": ""})
    assert r.status_code == 422
    assert r.json() == {"errors": {"name": "Add a name"}}


def test_not_found(client):
    assert client.get("/api/organizations/999").status_code == 404
    assert client.patch("/api/organizations/999", json={"name": "X"}).status_code == 404
