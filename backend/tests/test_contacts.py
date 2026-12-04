from backend.tests.conftest import make_contact, make_org


def test_email_or_phone_is_required(client):
    r = client.post("/api/contacts", json={"name": "Jane", "status": "lead"})
    assert r.status_code == 422
    assert r.json() == {"errors": {"email": "Add an email or a phone number"}}
    assert (
        client.post(
            "/api/contacts", json={"name": "Jane", "status": "lead", "phone": "555"}
        ).status_code
        == 201
    )


def test_duplicate_email_is_409(client):
    first = make_contact(client, "Jane Smith", email="jane@acme.com")
    r = client.post(
        "/api/contacts", json={"name": "Other", "status": "lead", "email": " JANE@acme.com "}
    )
    assert r.status_code == 409
    assert r.json()["id"] == first["id"]
    assert r.json()["name"] == "Jane Smith"


def test_empty_email_is_allowed_several_times(client):
    for name in ("A", "B", "C"):
        r = client.post(
            "/api/contacts", json={"name": name, "status": "lead", "phone": "555", "email": ""}
        )
        assert r.status_code == 201
    assert len(client.get("/api/contacts").json()) == 3


def test_status_filter(client):
    make_contact(client, "A", status="lead")
    make_contact(client, "B", status="qualified")
    make_contact(client, "C", status="customer")
    make_contact(client, "D", status="lead")
    assert {c["name"] for c in client.get("/api/contacts", params={"status": "lead"}).json()} == {
        "A",
        "D",
    }
    assert len(client.get("/api/contacts").json()) == 4


def test_list_has_organization_name_and_detail_has_deals(client):
    org = make_org(client, "Acme Corp")
    c = make_contact(client, "Jane", org=org)
    assert client.get("/api/contacts").json()[0]["organization_name"] == "Acme Corp"
    assert client.get(f"/api/contacts/{c['id']}").json()["deals"] == []


def test_update_keeps_other_fields_and_checks_rules(client):
    c = make_contact(client, "Jane", job_title="CFO")
    r = client.patch(f"/api/contacts/{c['id']}", json={"status": "qualified"})
    assert r.json()["status"] == "qualified" and r.json()["job_title"] == "CFO"
    bad = client.patch(f"/api/contacts/{c['id']}", json={"email": "nope"})
    assert bad.status_code == 422


def test_unknown_organization_is_422(client):
    r = client.post(
        "/api/contacts", json={"name": "J", "status": "lead", "phone": "5", "organization_id": 99}
    )
    assert r.status_code == 422
