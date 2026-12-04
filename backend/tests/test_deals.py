from backend.tests.conftest import make_contact, make_deal, make_org


def test_saving_the_form_requires_an_organization(client):
    r = client.post(
        "/api/deals", json={"name": "X", "stage": "new", "value": 5, "close_date": "2026-07-01"}
    )
    assert r.status_code == 422
    assert r.json()["errors"] == {"organization_id": "Pick an organization"}


def test_open_deal_requires_a_close_date(client):
    org = make_org(client)
    r = client.post(
        "/api/deals", json={"name": "X", "organization_id": org["id"], "stage": "new", "value": 5}
    )
    assert r.status_code == 422
    assert r.json()["errors"] == {"close_date": "Add an expected close date"}


def test_probability_defaults_to_the_stage_value(client):
    org = make_org(client)
    assert make_deal(client, org, stage="proposal")["probability"] == 50
    assert make_deal(client, org, name="B", stage="new", probability=33)["probability"] == 33


def test_late_flag(client):
    org = make_org(client)
    late = make_deal(client, org, name="Late", close_date="2026-06-14")
    ok = make_deal(client, org, name="Ok", close_date="2026-06-15")
    assert late["late"] is True
    assert ok["late"] is False


def test_new_deal_goes_to_the_top_of_its_column(client):
    org = make_org(client)
    a = make_deal(client, org, name="A", stage="qualified")
    b = make_deal(client, org, name="B", stage="qualified")
    c = make_deal(client, org, name="C", stage="proposal")
    assert b["position"] < a["position"]
    assert c["position"] == 1.0


def test_deal_with_no_organization_asks_for_one_on_edit(client):
    org = make_org(client)
    deal = make_deal(client, org)
    client.delete(f"/api/organizations/{org['id']}")
    got = client.get(f"/api/deals/{deal['id']}").json()
    assert got["organization_id"] is None
    r = client.patch(f"/api/deals/{deal['id']}", json={"name": "Renamed"})
    assert r.status_code == 422
    assert r.json()["errors"] == {"organization_id": "Pick an organization"}
    org2 = make_org(client, "Other")
    r = client.patch(
        f"/api/deals/{deal['id']}", json={"name": "Renamed", "organization_id": org2["id"]}
    )
    assert r.status_code == 200


def test_list_names_and_value_ranges(client):
    org = make_org(client, "Acme Corp")
    c = make_contact(client, "Jane", org=org)
    make_deal(client, org, contact=c)
    row = client.get("/api/deals").json()[0]
    assert row["organization_name"] == "Acme Corp" and row["contact_name"] == "Jane"
    r = client.post(
        "/api/deals", json={"name": "X", "organization_id": org["id"], "stage": "won", "value": -5}
    )
    assert r.status_code == 422


def test_won_deal_close_date_can_be_edited(client):
    org = make_org(client)
    deal = make_deal(client, org, stage="won", close_date="2026-06-01")
    r = client.patch(f"/api/deals/{deal['id']}", json={"close_date": "2026-01-10"})
    assert r.status_code == 200
    assert r.json()["close_date"] == "2026-01-10"
