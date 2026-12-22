from backend.tests.conftest import (
    add_activities,
    make_activity,
    make_contact,
    make_deal,
    make_org,
)


def tl(client, kind, id, cursor=None):
    params = {"cursor": cursor} if cursor else {}
    r = client.get(f"/api/{kind}/{id}/timeline", params=params)
    assert r.status_code == 200, r.text
    return r.json()


def test_contact_timeline_includes_main_deal_activities_with_the_deal_label(client):
    org = make_org(client)
    jane = make_contact(client, "Jane", org=org)
    deal = make_deal(client, org, name="Big deal", contact=jane)
    own = make_activity(client, contact=jane, description="own")
    onDeal = make_activity(client, deal=deal, description="on deal")
    items = tl(client, "contacts", jane["id"])["items"]
    by_id = {i["id"]: i for i in items}
    assert by_id[own["id"]]["label"] is None
    assert by_id[onDeal["id"]]["label"] == "Big deal"
    assert (
        by_id[onDeal["id"]]["label_type"] == "deal"
        and by_id[onDeal["id"]]["label_id"] == deal["id"]
    )


def test_changing_the_main_contact_moves_entries_but_status_entries_stay(client):
    org = make_org(client)
    jane = make_contact(client, "Jane", status="lead")
    bob = make_contact(client, "Bob")
    deal = make_deal(client, org, name="D", contact=jane)
    note = make_activity(client, deal=deal, description="on deal")
    client.post(f"/api/deals/{deal['id']}/move", json={"stage": "won"})  # Jane becomes a customer
    jane_ids = {i["id"] for i in tl(client, "contacts", jane["id"])["items"]}
    assert note["id"] in jane_ids
    client.patch(f"/api/deals/{deal['id']}", json={"contact_id": bob["id"]})
    jane_items = tl(client, "contacts", jane["id"])["items"]
    bob_ids = {i["id"] for i in tl(client, "contacts", bob["id"])["items"]}
    assert note["id"] in bob_ids
    assert note["id"] not in {i["id"] for i in jane_items}
    assert [i["kind"] for i in jane_items] == ["status_change"]
    client.patch(f"/api/deals/{deal['id']}", json={"contact_id": None})
    assert note["id"] not in {i["id"] for i in tl(client, "contacts", bob["id"])["items"]}


def test_deal_timeline_has_only_its_entries(client):
    org = make_org(client)
    a, b = make_deal(client, org, name="A"), make_deal(client, org, name="B")
    na = make_activity(client, deal=a)
    make_activity(client, deal=b)
    assert [i["id"] for i in tl(client, "deals", a["id"])["items"]] == [na["id"]]


def test_organization_timeline_shows_each_entry_once_with_the_right_label(client):
    acme, other = make_org(client, "Acme"), make_org(client, "Other")
    jane = make_contact(client, "Jane", org=acme)
    outsider = make_contact(client, "Outsider", org=other)
    d_acme = make_deal(
        client, acme, name="Acme deal", contact=outsider
    )  # deal at Acme, contact elsewhere
    d_other = make_deal(
        client, other, name="Other deal", contact=jane
    )  # deal elsewhere, contact at Acme
    d_unrelated = make_deal(client, other, name="Unrelated", contact=outsider)
    n1 = make_activity(client, contact=jane, description="jane note")
    n2 = make_activity(client, deal=d_acme, description="acme deal note")
    n3 = make_activity(client, deal=d_other, description="other deal note")
    make_activity(client, deal=d_unrelated)
    make_activity(client, contact=outsider)
    items = tl(client, "organizations", acme["id"])["items"]
    ids = [i["id"] for i in items]
    assert len(ids) == len(set(ids))
    labels = {i["id"]: (i["label"], i["label_type"]) for i in items if not i["is_automatic"]}
    assert labels == {
        n1["id"]: ("Jane", "contact"),
        n2["id"]: ("Acme deal", "deal"),
        n3["id"]: ("Other deal", "deal"),
    }


def test_order_is_date_then_created_time_newest_first(client):
    c = make_contact(client)
    old = make_activity(client, contact=c, date="2026-06-01", description="old")
    first_today = make_activity(client, contact=c, date="2026-06-10", description="first")
    second_today = make_activity(client, contact=c, date="2026-06-10", description="second")
    future = make_activity(client, contact=c, date="2026-07-01", description="future")
    ids = [i["id"] for i in tl(client, "contacts", c["id"])["items"]]
    assert ids == [future["id"], second_today["id"], first_today["id"], old["id"]]


def test_cursor_paging_returns_every_entry_once(client):
    c = make_contact(client)
    org = make_org(client)
    d = make_deal(client, org, contact=c)
    links = [{"deal_id": d["id"]}, {"contact_id": c["id"]}]
    made = [
        entry["id"]
        for entry in add_activities(
            [{**links[i % 2], "date": f"2026-05-{(i % 20) + 1:02d}"} for i in range(120)]
        )
    ]
    seen, cursor, pages = [], None, 0
    while True:
        page = tl(client, "contacts", c["id"], cursor)
        assert len(page["items"]) <= 50
        seen += [i["id"] for i in page["items"]]
        pages += 1
        cursor = page["next_cursor"]
        if not cursor:
            break
    assert pages == 3
    assert sorted(seen) == sorted(made)
    assert len(seen) == len(set(seen))


def test_unknown_record_is_404(client):
    assert client.get("/api/contacts/99/timeline").status_code == 404
    assert client.get("/api/deals/99/timeline").status_code == 404
    assert client.get("/api/organizations/99/timeline").status_code == 404
