from backend.tests.conftest import TODAY, make_contact, make_deal, make_org


def move(client, deal, stage, **extra):
    return client.post(f"/api/deals/{deal['id']}/move", json={"stage": stage, **extra})


def timeline(client, deal):
    return client.get(f"/api/deals/{deal['id']}/timeline").json()["items"]


def test_default_probability_is_set_on_a_move(client):
    org = make_org(client)
    deal = make_deal(client, org, stage="new")
    for stage, prob in [("qualified", 20), ("proposal", 50), ("negotiation", 70), ("won", 100)]:
        assert move(client, deal, stage).json()["probability"] == prob
    assert move(client, deal, "lost", close_date="2026-07-01").json()["probability"] == 0


def test_hand_set_probability_is_kept_until_the_stage_changes(client):
    org = make_org(client)
    deal = make_deal(client, org, stage="qualified")
    r = client.patch(f"/api/deals/{deal['id']}", json={"probability": 33})
    assert r.json()["probability"] == 33
    assert (
        client.patch(f"/api/deals/{deal['id']}", json={"name": "Renamed"}).json()["probability"]
        == 33
    )
    assert move(client, deal, "proposal").json()["probability"] == 50


def test_won_or_lost_sets_the_close_date_to_today(client):
    org = make_org(client)
    a, b = make_deal(client, org, name="A"), make_deal(client, org, name="B")
    assert move(client, a, "won").json()["close_date"] == TODAY
    assert move(client, b, "lost").json()["close_date"] == TODAY


def test_close_date_of_a_closed_deal_can_be_edited_to_the_past(client):
    org = make_org(client)
    deal = make_deal(client, org)
    move(client, deal, "won")
    r = client.patch(f"/api/deals/{deal['id']}", json={"close_date": "2025-01-31"})
    assert r.status_code == 200
    assert client.get(f"/api/deals/{deal['id']}").json()["close_date"] == "2025-01-31"


def test_reopening_needs_a_new_date_of_today_or_later(client):
    org = make_org(client)
    deal = make_deal(client, org)
    move(client, deal, "won")
    missing = move(client, deal, "negotiation")
    assert missing.status_code == 422 and "close_date" in missing.json()["errors"]
    past = move(client, deal, "negotiation", close_date="2026-06-14")
    assert past.status_code == 422
    assert client.get(f"/api/deals/{deal['id']}").json()["stage"] == "won"
    ok = move(client, deal, "negotiation", close_date=TODAY)
    assert ok.status_code == 200
    assert ok.json()["close_date"] == TODAY and ok.json()["stage"] == "negotiation"


def test_reopening_from_the_form_asks_for_a_date_too(client):
    org = make_org(client)
    deal = make_deal(client, org)
    move(client, deal, "lost")
    r = client.patch(f"/api/deals/{deal['id']}", json={"stage": "new"})
    assert r.status_code == 422 and "close_date" in r.json()["errors"]
    r = client.patch(f"/api/deals/{deal['id']}", json={"stage": "new", "close_date": "2026-06-14"})
    assert r.status_code == 422
    r = client.patch(f"/api/deals/{deal['id']}", json={"stage": "new", "close_date": "2026-08-01"})
    assert r.status_code == 200 and r.json()["close_date"] == "2026-08-01"


def test_moved_from_entry_has_from_and_to_values(client):
    org = make_org(client)
    deal = make_deal(client, org, stage="proposal")
    move(client, deal, "negotiation")
    entry = timeline(client, deal)[0]
    assert entry["description"] == "Moved from Proposal to Negotiation"
    assert (entry["kind"], entry["from_value"], entry["to_value"]) == (
        "stage_change",
        "proposal",
        "negotiation",
    )
    assert entry["is_automatic"] is True and entry["date"] == TODAY


def test_a_move_inside_a_column_writes_no_entry(client):
    org = make_org(client)
    a, b = make_deal(client, org, name="A"), make_deal(client, org, name="B")
    assert move(client, a, "new", before_id=b["id"]).status_code == 200
    assert timeline(client, a) == []


def test_winning_upgrades_a_lead_main_contact(client):
    org = make_org(client, "Acme")
    jane = make_contact(client, "Jane Smith", org=org, status="lead")
    deal = make_deal(client, org, name="Acme website rebuild", contact=jane)
    move(client, deal, "won")
    assert client.get(f"/api/contacts/{jane['id']}").json()["status"] == "customer"
    entries = client.get(f"/api/contacts/{jane['id']}/timeline").json()["items"]
    status = next(e for e in entries if e["kind"] == "status_change")
    assert (
        status["description"] == "Status changed from Lead to Customer (Acme website rebuild won)"
    )
    assert (status["from_value"], status["to_value"]) == ("lead", "customer")


def test_qualified_contact_is_upgraded_too(client):
    org = make_org(client)
    c = make_contact(client, status="qualified")
    move(client, make_deal(client, org, contact=c), "won")
    assert client.get(f"/api/contacts/{c['id']}").json()["status"] == "customer"


def test_a_customer_is_not_changed(client):
    org = make_org(client)
    c = make_contact(client, status="customer")
    move(client, make_deal(client, org, contact=c), "won")
    entries = client.get(f"/api/contacts/{c['id']}/timeline").json()["items"]
    assert not [e for e in entries if e["kind"] == "status_change"]


def test_reopening_does_not_lower_the_status(client):
    org = make_org(client)
    c = make_contact(client, status="lead")
    deal = make_deal(client, org, contact=c)
    move(client, deal, "won")
    move(client, deal, "proposal", close_date="2026-09-01")
    assert client.get(f"/api/contacts/{c['id']}").json()["status"] == "customer"


def test_a_deal_with_no_organization_can_still_be_moved(client):
    org = make_org(client)
    deal = make_deal(client, org)
    client.delete(f"/api/organizations/{org['id']}")
    r = move(client, deal, "qualified")
    assert r.status_code == 200 and r.json()["organization_id"] is None


def test_a_form_stage_change_behaves_like_a_move(client):
    org = make_org(client)
    contact = make_contact(client, status="lead")
    top = make_deal(client, org, name="Existing", stage="proposal")
    deal = make_deal(client, org, name="Moving", stage="new", contact=contact)
    r = client.patch(f"/api/deals/{deal['id']}", json={"stage": "proposal", "probability": 55})
    got = r.json()
    assert got["stage"] == "proposal"
    assert got["probability"] == 55  # a probability sent with the stage is kept
    assert got["position"] < top["position"]  # lands at the top
    assert timeline(client, deal)[0]["description"] == "Moved from New to Proposal"
    client.patch(f"/api/deals/{deal['id']}", json={"stage": "won"})
    assert client.get(f"/api/contacts/{contact['id']}").json()["status"] == "customer"
    assert client.get(f"/api/deals/{deal['id']}").json()["close_date"] == TODAY


def test_form_stage_change_uses_stage_default_when_no_probability_sent(client):
    org = make_org(client)
    deal = make_deal(client, org, stage="new")
    assert (
        client.patch(f"/api/deals/{deal['id']}", json={"stage": "negotiation"}).json()[
            "probability"
        ]
        == 70
    )


def test_unknown_stage_is_422(client):
    org = make_org(client)
    deal = make_deal(client, org)
    assert move(client, deal, "banana").status_code == 422
