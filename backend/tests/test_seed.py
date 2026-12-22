from datetime import date, timedelta

from sqlalchemy import func, select

from backend import seed
from backend.core import db
from backend.core.today import utc_now, utc_today
from backend.crm import rules
from backend.crm.tables import activities, contacts, deals, organizations
from backend.main import create_app
from backend.tests.conftest import signed_in_client

FIXED = date(2026, 6, 15)


def rows(conn, table):
    return [dict(r._mapping) for r in conn.execute(select(table).order_by(table.c.id))]


def test_no_row_is_stamped_after_now(client):
    seed.reset(utc_today())
    with db.transaction() as conn:
        newest = conn.execute(select(func.max(activities.c.created_at))).scalar_one()
    assert newest <= utc_now()


def test_counts_are_in_range(client):
    seed.reset(FIXED)
    with db.transaction() as conn:

        def n(t, *w):
            return conn.execute(select(func.count()).select_from(t).where(*w)).scalar_one()

        assert n(organizations) == 10
        assert n(contacts) == 25
        assert n(deals) == 30
        assert n(activities, activities.c.is_automatic.is_(False)) > 70
        assert {r.industry for r in conn.execute(select(organizations.c.industry))} >= {
            "Software",
            "Healthcare",
            "Logistics",
            "Retail",
            "Finance",
            "Manufacturing",
        }
        assert {r.status for r in conn.execute(select(contacts.c.status))} == set(rules.STATUSES)
        values = [r.value for r in conn.execute(select(deals.c.value))]
        assert min(values) >= 2000 and max(values) <= 20000


def test_every_record_passes_the_rules(client):
    seed.reset(FIXED)
    with db.transaction() as conn:
        for r in rows(conn, organizations):
            rules.validate_organization(r)
        for r in rows(conn, contacts):
            rules.validate_contact(r)
            assert r["email"] or r["phone"]
        for r in rows(conn, deals):
            rules.validate_deal(r)
            assert r["organization_id"] is not None
        for r in rows(conn, activities):
            if not r["is_automatic"]:
                rules.validate_activity(r)
            assert (r["contact_id"] is None) != (r["deal_id"] is None)
        keys = [r["name_key"] for r in rows(conn, organizations)]
        assert len(keys) == len(set(keys))
        emails = [r["email_key"] for r in rows(conn, contacts) if r["email_key"]]
        assert len(emails) == len(set(emails))


def test_links_survive_the_copy(client):
    """The sample data is built in memory and copied, so its links are worked out again."""
    seed.reset(FIXED)
    for contact in client.get("/api/contacts").json():
        domain = contact["email"].split("@")[1].split(".")[0]
        plain = contact["organization_name"].lower().replace(" ", "").replace("&", "")
        assert domain[:5] == plain[:5]
    for deal in client.get("/api/deals").json():
        contact = client.get(f"/api/contacts/{deal['contact_id']}").json()
        assert contact["organization_id"] == deal["organization_id"]


def test_the_sample_data_belongs_to_nobody(client):
    seed.reset(FIXED)
    with db.transaction() as conn:
        for table in (organizations, contacts, deals, activities):
            assert all(r["created_by"] is r["updated_by"] is None for r in rows(conn, table))


def test_every_name_can_be_searched(client):
    seed.reset(FIXED)
    with db.transaction() as conn:
        for table in (organizations, contacts, deals):
            assert all(r["name_key"] == rules.name_key(r["name"]) for r in rows(conn, table))


def test_deal_mix(client):
    seed.reset(FIXED)
    data = client.get("/api/deals").json()
    stages = [d["stage"] for d in data]
    for stage in rules.OPEN_STAGES:
        assert stage in stages
    assert stages.count("won") == 8 and stages.count("lost") == 5
    assert 3 <= sum(d["late"] for d in data) <= 4
    open_deals = [d for d in data if d["stage"] in rules.OPEN_STAGES]
    assert all(d["close_date"] for d in open_deals)
    assert all(
        date.fromisoformat(d["close_date"]) <= FIXED + timedelta(days=125) for d in open_deals
    )
    closed = [
        date.fromisoformat(d["close_date"]) for d in data if d["stage"] in rules.CLOSED_STAGES
    ]
    assert min(closed) >= FIXED - timedelta(days=365) and max(closed) <= FIXED


def test_stage_history_ends_at_the_current_stage(client):
    seed.reset(FIXED)
    with db.transaction() as conn:
        for d in rows(conn, deals):
            history = [
                r
                for r in conn.execute(
                    select(activities)
                    .where(activities.c.deal_id == d["id"], activities.c.kind == "stage_change")
                    .order_by(activities.c.created_at, activities.c.id)
                )
            ]
            if d["stage"] == "new":
                assert history == []
                continue
            assert history[-1].to_value == d["stage"]
            for a, b in zip(history, history[1:]):
                assert a.to_value == b.from_value
            assert history[0].from_value == "new"
            if d["stage"] in rules.CLOSED_STAGES:
                assert history[-1].date == d["close_date"]


def test_won_deals_have_customer_contacts_with_a_status_entry(client):
    seed.reset(FIXED)
    with db.transaction() as conn:
        for d in rows(conn, deals):
            if d["stage"] == "won" and d["contact_id"]:
                c = conn.execute(select(contacts).where(contacts.c.id == d["contact_id"])).first()
                assert c.status == "customer"


def test_follow_ups_are_due_soon_and_overdue(client):
    seed.reset(FIXED)
    items = client.get("/api/dashboard").json()["follow_ups"]
    overdue = [i for i in items if date.fromisoformat(i["follow_up_date"]) < FIXED]
    soon = [i for i in items if date.fromisoformat(i["follow_up_date"]) >= FIXED]
    assert len(soon) == 6 and len(overdue) == 4


def test_same_output_every_run_for_a_fixed_date(client):
    def without_ids(row):  # Postgres goes on counting after the records are deleted
        return {k: v for k, v in row.items() if k != "id" and not k.endswith("_id")}

    def dump():
        seed.reset(FIXED)
        with db.transaction() as conn:
            tables = (organizations, contacts, deals, activities)
            return [[without_ids(r) for r in rows(conn, t)] for t in tables]

    assert dump() == dump()


def test_dates_follow_the_run_date(client):
    seed.reset(date(2027, 1, 20))
    data = client.get("/api/deals", headers={"X-Client-Date": "2027-01-20"}).json()
    assert 3 <= sum(d["late"] for d in data) <= 4


def test_startup_seeds_a_new_database_and_leaves_one_with_data_alone(new_database):
    with signed_in_client(create_app()) as c:
        assert len(c.get("/api/organizations").json()) == 10
        c.post("/api/organizations", json={"name": "Zed Corp"})
    with signed_in_client(create_app()) as c:
        names = [o["name"] for o in c.get("/api/organizations").json()]
        assert len(names) == 11 and "Zed Corp" in names


def test_seed_resets(client):
    seed.reset(FIXED)
    client.post("/api/organizations", json={"name": "Extra"})
    client.delete(f"/api/organizations/{client.get('/api/organizations').json()[0]['id']}")
    seed.reset(FIXED)
    names = [o["name"] for o in client.get("/api/organizations").json()]
    assert len(names) == 10 and "Extra" not in names


def test_seed_uses_the_utc_date_by_default(client):
    seed.reset()
    won = [d for d in client.get("/api/deals").json() if d["stage"] == "won"]
    assert utc_today().isoformat() in {d["close_date"] for d in won}
