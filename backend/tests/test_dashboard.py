"""The dashboard against a small dataset worked out by hand. Today is 2026-06-15 (a Monday)."""

from datetime import date, datetime

from backend.core import db
from backend.crm import activities as activities_mod
from backend.crm import deals as deals_mod
from backend.crm import rules
from backend.tests.conftest import TODAY, make_activity, make_contact, make_deal, make_org

D = date.fromisoformat


def add_deal(conn, org_id, name, stage, value, close, created, path=(), contact_id=None):
    deal = deals_mod.create(
        conn,
        {
            "name": name,
            "organization_id": org_id,
            "contact_id": contact_id,
            "stage": stage,
            "value": value,
            "probability": rules.DEFAULT_PROBABILITY[stage],
            "close_date": close,
        },
        D(TODAY),
        by=None,
        now=datetime.combine(D(created), datetime.min.time()),
    )
    for i in range(1, len(path)):
        activities_mod.write_stage_change(
            conn,
            deal["id"],
            path[i - 1],
            path[i],
            D(created),
            by=None,
            now=datetime(2026, 1, 1, 9 + i),
        )
    return deal


def build(client):
    org = make_org(client)
    with db.transaction() as conn:
        open_path = ["new", "qualified", "proposal", "negotiation"]
        add_deal(conn, org["id"], "A", "new", 1000, "2026-07-01", "2026-01-01")
        add_deal(conn, org["id"], "B", "qualified", 2000, "2026-06-10", "2026-01-01", open_path[:2])
        add_deal(conn, org["id"], "C", "proposal", 3000, "2026-08-01", "2026-01-01", open_path[:3])
        add_deal(
            conn, org["id"], "D", "negotiation", 4000, "2026-05-01", "2026-01-01", open_path[:4]
        )
        add_deal(
            conn, org["id"], "W1", "won", 5000, "2026-06-02", "2026-03-01", open_path + ["won"]
        )
        add_deal(conn, org["id"], "W2", "won", 3000, "2026-04-20", "2026-02-01")
        add_deal(conn, org["id"], "W3", "won", 2000, "2025-07-10", "2025-06-20")
        add_deal(conn, org["id"], "W4", "won", 9999, "2025-05-15", "2025-04-01")  # 13 months ago
        add_deal(
            conn,
            org["id"],
            "L1",
            "lost",
            1500,
            "2026-05-20",
            "2026-03-01",
            ["new", "qualified", "proposal", "lost"],
        )  # lost from Proposal
        add_deal(conn, org["id"], "L2", "lost", 700, "2026-02-01", "2025-12-01", ["new", "lost"])
    return org


def dash(client):
    r = client.get("/api/dashboard")
    assert r.status_code == 200, r.text
    return r.json()


def test_empty_database(client):
    data = dash(client)
    assert data["headline"] == {
        "expected_revenue": 0,
        "open_value": 0,
        "open_count": 0,
        "won_this_month": 0,
        "win_rate": None,
        "late_count": 0,
    }
    assert len(data["months"]) == 12
    assert [s["count"] for s in data["funnel"]] == [0, 0, 0, 0, 0]
    assert data["follow_ups"] == [] and data["recent_activity"] == []


def test_headline(client):
    build(client)
    h = dash(client)["headline"]
    assert h["open_value"] == 10000
    assert h["open_count"] == 4
    assert h["expected_revenue"] == 4750  # (1000*5 + 2000*20 + 3000*50 + 4000*70) / 100
    assert h["late_count"] == 2  # B and D
    assert h["won_this_month"] == 5000  # W1 only
    assert h["win_rate"] == 66.7  # won W1, W2 vs lost L1 within 90 days; W3 and L2 are older


def test_open_pipeline_by_stage(client):
    build(client)
    blocks = {b["stage"]: b for b in dash(client)["pipeline"]}
    assert list(blocks) == ["new", "qualified", "proposal", "negotiation"]
    assert blocks["qualified"] == {"stage": "qualified", "count": 1, "value": 2000, "expected": 400}
    assert blocks["negotiation"]["expected"] == 2800


def test_months_include_empty_ones_and_leave_out_13_months_ago(client):
    build(client)
    months = dash(client)["months"]
    assert [m["month"] for m in months][0] == "2025-07"
    assert [m["month"] for m in months][-1] == "2026-06"
    assert len(months) == 12
    by = {m["month"]: m for m in months}
    assert by["2026-06"] == {"month": "2026-06", "revenue": 5000, "count": 1}
    assert by["2026-04"] == {"month": "2026-04", "revenue": 3000, "count": 1}
    assert by["2025-07"] == {"month": "2025-07", "revenue": 2000, "count": 1}
    assert by["2026-01"] == {"month": "2026-01", "revenue": 0, "count": 0}
    assert sum(m["revenue"] for m in months) == 10000  # W4 (9,999) is not in the window


def test_funnel_values_and_shares(client):
    build(client)
    funnel = {f["stage"]: f for f in dash(client)["funnel"]}
    # Deals created in the last 12 months: everything except W4.
    assert (funnel["new"]["count"], funnel["new"]["value"]) == (9, 22200)
    # Qualified: B, C, D, W1, W2, W3 and L1 (lost from Proposal). Not A or L2.
    assert (funnel["qualified"]["count"], funnel["qualified"]["value"]) == (7, 20500)
    assert (funnel["proposal"]["count"], funnel["proposal"]["value"]) == (6, 18500)
    assert (funnel["negotiation"]["count"], funnel["negotiation"]["value"]) == (4, 14000)
    assert (funnel["won"]["count"], funnel["won"]["value"]) == (3, 10000)
    assert [funnel[s]["share"] for s in ("new", "qualified", "proposal", "negotiation", "won")] == [
        None,
        92,
        90,
        76,
        71,
    ]


def test_a_lost_deal_reaches_only_the_stages_before_it_was_lost(client):
    org = make_org(client)
    with db.transaction() as conn:
        add_deal(
            conn,
            org["id"],
            "L",
            "lost",
            1000,
            "2026-05-20",
            "2026-03-01",
            ["new", "qualified", "lost"],
        )
    f = {s["stage"]: s["count"] for s in dash(client)["funnel"]}
    assert f == {"new": 1, "qualified": 1, "proposal": 0, "negotiation": 0, "won": 0}


def test_a_deal_created_directly_at_a_later_stage_counts_for_earlier_ones(client):
    org = make_org(client)
    with db.transaction() as conn:
        add_deal(conn, org["id"], "P", "proposal", 1000, "2026-07-01", "2026-04-01")
    f = {s["stage"]: s["count"] for s in dash(client)["funnel"]}
    assert f["new"] == f["qualified"] == f["proposal"] and f["negotiation"] == 0


def test_follow_ups(client):
    c = make_contact(client)
    org = make_org(client)
    d = make_deal(client, org)
    f6 = make_activity(client, contact=c, follow_up_date="2026-06-01", description="oldest")
    f1 = make_activity(client, deal=d, follow_up_date="2026-06-10")
    f2 = make_activity(client, contact=c, follow_up_date="2026-06-15")
    f3 = make_activity(client, contact=c, follow_up_date="2026-06-29")  # exactly 14 days out
    make_activity(client, contact=c, follow_up_date="2026-06-30")  # 15 days out
    done = make_activity(client, contact=c, follow_up_date="2026-06-02")
    client.patch(f"/api/activities/{done['id']}/done", json={"done": True})
    make_activity(client, contact=c)  # no follow-up
    client.post(
        f"/api/deals/{d['id']}/move", json={"stage": "qualified"}
    )  # automatic entries never count
    items = dash(client)["follow_ups"]
    assert [i["id"] for i in items] == [f6["id"], f1["id"], f2["id"], f3["id"]]
    assert items[1]["label"] == d["name"] and items[1]["label_type"] == "deal"
    assert items[0]["label"] == "Jane Smith" and items[0]["label_type"] == "contact"


def test_ticking_a_follow_up_removes_it(client):
    c = make_contact(client)
    a = make_activity(client, contact=c, follow_up_date="2026-06-16")
    assert len(dash(client)["follow_ups"]) == 1
    client.patch(f"/api/activities/{a['id']}/done", json={"done": True})
    assert dash(client)["follow_ups"] == []


def test_recent_activity_is_the_latest_10_by_saved_time(client):
    c = make_contact(client)
    org = make_org(client)
    d = make_deal(client, org)
    ids = [
        make_activity(client, contact=c, description=f"n{i}", date="2026-01-01")["id"]
        for i in range(12)
    ]
    client.post(f"/api/deals/{d['id']}/move", json={"stage": "qualified"})  # newest, automatic
    items = dash(client)["recent_activity"]
    assert len(items) == 10
    assert items[0]["kind"] == "stage_change" and items[0]["label"] == d["name"]
    assert [i["id"] for i in items[1:]] == list(reversed(ids))[:9]


def test_totals_stay_exact_above_the_32_bit_limit(client):
    org = make_org(client)
    with db.transaction() as conn:
        for i in range(40):
            add_deal(
                conn, org["id"], f"B{i}", "negotiation", 99_999_999, "2026-07-01", "2026-01-01"
            )
        for i in range(30):
            add_deal(conn, org["id"], f"W{i}", "won", 99_999_999, "2026-06-01", "2026-01-01")
    data = client.get("/api/dashboard").json()
    assert data["headline"]["open_value"] == 40 * 99_999_999
    assert data["headline"]["expected_revenue"] == 2_799_999_972
    assert data["headline"]["won_this_month"] == 30 * 99_999_999
    assert data["pipeline"][3]["value"] == 40 * 99_999_999
    assert data["months"][-1]["revenue"] == 30 * 99_999_999
    assert data["funnel"][0]["value"] == 70 * 99_999_999
    listed = client.get("/api/organizations").json()[0]
    assert listed["open_pipeline_value"] == 40 * 99_999_999
