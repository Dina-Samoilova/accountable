"""Sample data. Run with `python -m backend.seed` (add --large for the performance sizes)."""

import argparse
import random
from dataclasses import dataclass
from datetime import date, datetime, time, timedelta

from sqlalchemy import (
    URL,
    DateTime,
    Table,
    bindparam,
    delete,
    false,
    func,
    insert,
    select,
    true,
)
from sqlalchemy.engine import Connection

from backend.core import db, settings
from backend.core.db import metadata
from backend.core.today import utc_now, utc_today
from backend.crm import activities as activities_mod
from backend.crm import contacts as contacts_mod
from backend.crm import deals as deals_mod
from backend.crm import organizations as organizations_mod
from backend.crm import rules
from backend.crm.tables import activities, contacts, deals, organizations

SEED = 42

ORGS = [
    ("Brightwave Software", "Software", "brightwave.example", "Brightwave"),
    ("Harbor Health Clinics", "Healthcare", "harborhealth.example", "Harbor Health"),
    ("Keystone Logistics", "Logistics", "keystonelogistics.example", "Keystone"),
    ("Maple & Finch Retail", "Retail", "maplefinch.example", "Maple & Finch"),
    ("Redwood Capital Partners", "Finance", "redwoodcapital.example", "Redwood"),
    ("Ironbridge Manufacturing", "Manufacturing", "ironbridge.example", "Ironbridge"),
    ("Lumen Analytics", "Software", "lumenanalytics.example", "Lumen"),
    ("Cedar Valley Medical Group", "Healthcare", "cedarvalleymed.example", "Cedar Valley"),
    ("Summit Freight Co", "Logistics", "summitfreight.example", "Summit"),
    ("Oakline Home Goods", "Retail", "oaklinehome.example", "Oakline"),
]

# (name, job title, organization index)
CONTACTS = [
    ("Maya Patel", "CTO", 0),
    ("Daniel Okoro", "Head of Product", 0),
    ("Lena Fischer", "Engineering Manager", 0),
    ("Alan Brooks", "Medical Director", 1),
    ("Priya Nair", "Operations Lead", 1),
    ("Tom Becker", "IT Manager", 1),
    ("Carlos Mendez", "Logistics Director", 2),
    ("Hannah Wu", "Procurement Manager", 2),
    ("Ibrahim Yusuf", "Fleet Manager", 2),
    ("Sophie Laurent", "Head of E-commerce", 3),
    ("Marcus Reed", "Store Operations", 3),
    ("Nina Kowalski", "Marketing Director", 3),
    ("Elena Rossi", "Partner", 4),
    ("Victor Hale", "CFO", 4),
    ("Gregor Novak", "Plant Manager", 5),
    ("Aisha Khan", "Supply Chain Lead", 5),
    ("Peter Lindqvist", "COO", 5),
    ("Ravi Menon", "CEO", 6),
    ("Julia Santos", "Data Lead", 6),
    ("Fiona Gallagher", "Practice Manager", 7),
    ("Omar Haddad", "CIO", 7),
    ("Beatrice Cole", "Operations Director", 8),
    ("Sam Ortega", "Dispatch Lead", 8),
    ("Kenji Watanabe", "Buyer", 9),
    ("Laura Bennett", "Owner", 9),
]

PROJECTS = [
    "website rebuild",
    "CRM rollout",
    "data migration",
    "support contract",
    "analytics dashboard",
    "onboarding workshop",
    "security audit",
    "mobile app",
    "annual retainer",
    "integration project",
    "training program",
    "reporting setup",
    "cloud migration",
    "process review",
    "customer portal",
    "inventory sync",
    "booking system",
    "billing automation",
    "API development",
    "staff training",
    "brand refresh",
    "compliance review",
    "pilot program",
    "platform upgrade",
    "help desk setup",
    "dashboard redesign",
    "workflow automation",
    "quarterly review",
    "network upgrade",
    "launch campaign",
]

NOTES = [
    "Sent the proposal and asked for feedback",
    "Discussed budget for next quarter",
    "Intro meeting went well",
    "Needs sign-off from finance",
    "Prefers email over phone",
    "Reviewed requirements with the team",
    "Shared a rough timeline",
    "Asked about references from similar clients",
]
CALLS = [
    "Call about pricing",
    "Checked in on timeline",
    "Walked through the demo",
    "Follow-up call on contract terms",
    "Quick call to confirm scope",
    "Discussed next steps",
]
EMAILS = [
    "Sent pricing options",
    "Shared a case study",
    "Sent meeting notes",
    "Asked for the signed contract",
    "Sent the updated quote",
    "Sent an agenda for the workshop",
]
TEXTS = {"note": NOTES, "call": CALLS, "email": EMAILS}


# The column that points at each kind of record
LINKS = {"organizations": "organization_id", "contacts": "contact_id", "deals": "deal_id"}


def _at(day: date, hour: int = 10, minute: int = 0) -> datetime:
    """Capped at now, so seeded rows never outrank what the app writes next."""
    return min(datetime.combine(day, time(hour, minute)), utc_now())


@dataclass
class PlannedDeal:
    name: str
    org_index: int
    contact_index: int
    stage: str
    value: int
    close: date
    created: date | None = None


def _plan_close_date(rng: random.Random, today: date, stage: str, days: dict, open_seen: int):
    if stage == "won":
        return today - timedelta(days=next(days["won"]))
    if stage == "lost":
        return today - timedelta(days=next(days["lost"]))
    if open_seen <= 4:
        return today - timedelta(days=next(days["late"]))
    return today + timedelta(days=rng.randint(3, 120))


def _plan_deals(rng: random.Random, today: date) -> list[PlannedDeal]:
    """The deal plan comes first, so contacts who won deals can be made customers."""
    stages = (
        ["won"] * 8
        + ["lost"] * 5
        + ["new"] * 5
        + ["qualified"] * 4
        + ["proposal"] * 4
        + ["negotiation"] * 4
    )
    rng.shuffle(stages)
    projects = PROJECTS[:]
    rng.shuffle(projects)
    days = {
        "won": iter([0, 12, 33, 61, 98, 140, 200, 280]),
        "lost": iter([7, 25, 52, 120, 220]),
        "late": iter([3, 9, 17, 26]),
    }
    plan = []
    open_seen = 0
    for i, stage in enumerate(stages):
        org_index = rng.randrange(len(ORGS))
        members = [j for j, c in enumerate(CONTACTS) if c[2] == org_index]
        contact_index = rng.choice(members)
        value = rng.randrange(4, 41) * 500
        if stage not in rules.CLOSED_STAGES:
            open_seen += 1
        close = _plan_close_date(rng, today, stage, days, open_seen)
        name = f"{ORGS[org_index][3]} {projects[i]}"
        plan.append(PlannedDeal(name, org_index, contact_index, stage, value, close))
    return plan


def _seed_organizations(conn: Connection, today: date, stamp: datetime) -> list[int]:
    return [
        organizations_mod.create(
            conn,
            {
                "name": name,
                "website": site,
                "industry": industry,
                "notes": f"{industry} client." if i % 3 == 0 else None,
            },
            today,
            by=None,
            now=stamp,
        )["id"]
        for i, (name, industry, site, _short) in enumerate(ORGS)
    ]


def _seed_contacts(
    conn: Connection,
    rng: random.Random,
    today: date,
    stamp: datetime,
    org_ids: list[int],
    plan: list[PlannedDeal],
) -> list[int]:
    customer_contacts = {p.contact_index for p in plan if p.stage == "won"}
    non_customer = ["lead", "lead", "lead", "qualified", "qualified", "customer"]
    contact_ids = []
    for i, (name, title, org_index) in enumerate(CONTACTS):
        status = "customer" if i in customer_contacts else rng.choice(non_customer)
        first, last = name.lower().split(" ", 1)
        email = f"{first}.{last.replace(' ', '')}@{ORGS[org_index][2]}"
        phone = f"555-01{i:02d}" if i % 5 != 4 else None
        contact_ids.append(
            contacts_mod.create(
                conn,
                {
                    "name": name,
                    "job_title": title,
                    "organization_id": org_ids[org_index],
                    "email": email,
                    "phone": phone,
                    "status": status,
                },
                today,
                by=None,
                now=stamp,
            )["id"]
        )
    return contact_ids


def _created_date(rng: random.Random, today: date, p: PlannedDeal) -> date:
    if p.stage in rules.CLOSED_STAGES:
        created = max(p.close - timedelta(days=rng.randint(25, 90)), today - timedelta(days=360))
    else:
        created = today - timedelta(days=rng.randint(15, 300))
    return min(created, today - timedelta(days=2))


def _seed_deals(
    conn: Connection,
    rng: random.Random,
    today: date,
    org_ids: list[int],
    contact_ids: list[int],
    plan: list[PlannedDeal],
) -> list[int]:
    deal_ids = []
    for p in plan:
        p.created = _created_date(rng, today, p)
        deal_ids.append(
            deals_mod.create(
                conn,
                {
                    "name": p.name,
                    "organization_id": org_ids[p.org_index],
                    "contact_id": contact_ids[p.contact_index],
                    "stage": p.stage,
                    "value": p.value,
                    "probability": rules.DEFAULT_PROBABILITY[p.stage],
                    "close_date": p.close.isoformat(),
                },
                today,
                by=None,
                now=_at(p.created, 9),
            )["id"]
        )
    return deal_ids


def _stage_path(rng: random.Random, today: date, p: PlannedDeal) -> tuple[list[str], date]:
    """The stages a deal passed through, and the day it reached the last one."""
    assert p.created is not None
    if p.stage == "won":
        return rules.OPEN_STAGES + ["won"], p.close
    if p.stage == "lost":
        last_open = rng.randrange(len(rules.OPEN_STAGES))
        return rules.OPEN_STAGES[: last_open + 1] + ["lost"], p.close
    path = rules.OPEN_STAGES[: rules.OPEN_STAGES.index(p.stage) + 1]
    return path, max(p.created, today - timedelta(days=rng.randint(1, 12)))


def _seed_stage_histories(
    conn: Connection,
    rng: random.Random,
    today: date,
    plan: list[PlannedDeal],
    deal_ids: list[int],
    contact_ids: list[int],
) -> None:
    """Stage histories that end at each deal's current stage."""
    for p, deal_id in zip(plan, deal_ids):
        assert p.created is not None
        path, end = _stage_path(rng, today, p)
        steps = len(path) - 1
        span = (end - p.created).days
        for n in range(1, steps + 1):
            when = p.created + timedelta(days=round(span * n / steps)) if span else p.created
            activities_mod.write_stage_change(
                conn, deal_id, path[n - 1], path[n], when, by=None, now=_at(when, 9 + n)
            )
        if p.stage == "won":
            activities_mod.write_status_change(
                conn,
                contact_ids[p.contact_index],
                rng.choice(["lead", "qualified"]),
                "customer",
                f"{p.name} won",
                p.close,
                by=None,
                now=_at(p.close, 14),
            )


def _seed_logged_activities(
    conn: Connection,
    rng: random.Random,
    today: date,
    plan: list[PlannedDeal],
    deal_ids: list[int],
    contact_ids: list[int],
) -> None:
    def log(
        kind: str,
        when: date,
        contact: int | None,
        deal: int | None,
        follow: date | None = None,
        done=False,
    ):
        activities_mod.create(
            conn,
            {
                "kind": kind,
                "description": rng.choice(TEXTS[kind]),
                "date": when.isoformat(),
                "contact_id": contact,
                "deal_id": deal,
                "follow_up_date": follow.isoformat() if follow else None,
                "done": done,
            },
            today,
            by=None,
            now=_at(when, rng.randint(8, 17), rng.randint(0, 59)),
        )

    def target():
        if rng.random() < 0.55:
            return rng.choice(contact_ids), None
        return None, rng.choice(deal_ids)

    open_deal_ids = [d for d, p in zip(deal_ids, plan) if p.stage in rules.OPEN_STAGES]
    for _ in range(56):
        c, d = target()
        log(
            rng.choice(["note", "call", "email"]), today - timedelta(days=rng.randint(0, 358)), c, d
        )
    for _ in range(8):
        c, d = target()
        when = today - timedelta(days=rng.randint(30, 200))
        log(
            rng.choice(["call", "email"]),
            when,
            c,
            d,
            follow=when + timedelta(days=rng.randint(3, 10)),
            done=True,
        )
    for ahead in (0, 1, 3, 5, 9, 13):
        d = rng.choice(open_deal_ids)
        log(
            rng.choice(["call", "email"]),
            today - timedelta(days=rng.randint(1, 6)),
            None,
            d,
            follow=today + timedelta(days=ahead),
        )
    for behind in (2, 5, 9, 16):
        if behind % 2:
            log(
                "call",
                today - timedelta(days=behind + 5),
                rng.choice(contact_ids),
                None,
                follow=today - timedelta(days=behind),
            )
        else:
            log(
                "email",
                today - timedelta(days=behind + 5),
                None,
                rng.choice(open_deal_ids),
                follow=today - timedelta(days=behind),
            )


def _build(conn: Connection, today: date) -> None:
    """The small sample data set. Same output every run for a given date."""
    rng = random.Random(SEED)
    stamp = _at(today - timedelta(days=360), 9)
    org_ids = _seed_organizations(conn, today, stamp)
    plan = _plan_deals(rng, today)
    contact_ids = _seed_contacts(conn, rng, today, stamp, org_ids, plan)
    deal_ids = _seed_deals(conn, rng, today, org_ids, contact_ids, plan)
    _seed_stage_histories(conn, rng, today, plan, deal_ids, contact_ids)
    _seed_logged_activities(conn, rng, today, plan, deal_ids, contact_ids)


def _insert_numbered(conn: Connection, table: Table, rows: list[dict]) -> list[int]:
    """Insert rows together and give their new ids, in the same order."""
    query = insert(table).returning(table.c.id, sort_by_parameter_order=True)
    return list(conn.execute(query, rows).scalars())


def _copy(source: Connection, conn: Connection) -> None:
    """Copy every record, pointing the links at the ids the records get in `conn`."""
    new_ids: dict[str, dict[int | None, int | None]] = {}
    for table in (organizations, contacts, deals, activities):
        old_ids, rows = [], []
        for record in source.execute(select(table).order_by(table.c.id)).mappings():
            row = dict(record)
            old_ids.append(row.pop("id"))
            for link, ids in new_ids.items():
                if link in row:
                    row[link] = ids[row[link]]
            rows.append(row)
        numbered = zip(old_ids, _insert_numbered(conn, table, rows))
        new_ids[LINKS.get(table.name, "")] = {None: None, **dict(numbered)}


def seed(conn: Connection, today: date) -> None:
    """Add the sample data. It is built in memory and copied over in four inserts, because building
    it takes hundreds of queries, and each one would be a trip over the internet to Supabase."""
    memory = db.sqlite_engine(URL.create("sqlite"))
    with memory.begin() as source:
        metadata.create_all(source)
        _build(source, today)
        _copy(source, conn)
    memory.dispose()


def _insert_activities(conn: Connection, rows: list[dict], is_automatic: bool) -> None:
    """`at` fills both timestamps. Values shared by every row go in the statement and empty columns
    are left out, which halves the time for 30,000 rows."""
    at = bindparam("at", type_=DateTime)
    query = insert(activities).values(
        is_automatic=true() if is_automatic else false(), created_at=at, updated_at=at
    )
    for start in range(0, len(rows), 5000):
        conn.execute(query, rows[start : start + 5000])


def _large_organizations(rng: random.Random, now: datetime) -> list[dict]:
    industries = [
        "Software",
        "Healthcare",
        "Logistics",
        "Retail",
        "Finance",
        "Manufacturing",
        "Education",
        "Energy",
    ]
    return [
        {
            "name": f"Large Org {i:04d}",
            "name_key": f"large org {i:04d}",
            "website": f"https://org{i}.example",
            "industry": rng.choice(industries),
            "created_at": now,
            "updated_at": now,
        }
        for i in range(1000)
    ]


def _large_contacts(rng: random.Random, now: datetime, org_ids: list[int]) -> list[dict]:
    return [
        {
            "name": f"Contact {i:04d}",
            "name_key": f"contact {i:04d}",
            "email": f"contact{i}@large.example",
            "email_key": f"contact{i}@large.example",
            "phone": f"555-{i:04d}",
            "job_title": rng.choice(["Manager", "Director", "Buyer", "CEO", None]),
            "organization_id": rng.choice(org_ids),
            "status": rng.choice(rules.STATUSES),
            "created_at": now,
            "updated_at": now,
        }
        for i in range(5000)
    ]


def _large_deals(
    rng: random.Random, today: date, org_ids: list[int], contact_ids: list[int]
) -> list[dict]:
    weights = [8, 7, 6, 5, 44, 30]
    positions = {s: 0 for s in rules.STAGES}
    rows = []
    for i in range(2000):
        stage = rng.choices(rules.STAGES, weights)[0]
        if stage in rules.CLOSED_STAGES:
            close = today - timedelta(days=rng.randint(0, 700))
        else:
            close = today + timedelta(days=rng.randint(-30, 150))
        created = min(close - timedelta(days=rng.randint(20, 120)), today - timedelta(days=1))
        positions[stage] += 1
        rows.append(
            {
                "name": f"Large deal {i:04d}",
                "name_key": f"large deal {i:04d}",
                "organization_id": rng.choice(org_ids),
                "contact_id": rng.choice(contact_ids),
                "stage": stage,
                "value": rng.randrange(2, 41) * 500,
                "probability": rules.DEFAULT_PROBABILITY[stage],
                "close_date": close,
                "position": float(positions[stage]),
                "created_at": _at(created, 9),
                "updated_at": _at(created, 9),
            }
        )
    return rows


def _large_stage_changes(
    rng: random.Random, today: date, deal_ids: list[int], deal_rows: list[dict]
) -> list[dict]:
    rows = []
    for deal_id, deal in zip(deal_ids, deal_rows):
        stage, close, created = deal["stage"], deal["close_date"], deal["created_at"].date()
        if stage == "won":
            path, end = rules.OPEN_STAGES + ["won"], close
        elif stage == "lost":
            path, end = rules.OPEN_STAGES[: rng.randint(1, 4)] + ["lost"], close
        else:
            path = rules.OPEN_STAGES[: rules.OPEN_STAGES.index(stage) + 1]
            end = max(created, min(today - timedelta(days=1), close))
        steps = len(path) - 1
        span = max((end - created).days, 0)
        for n in range(1, steps + 1):
            when = created + timedelta(days=round(span * n / steps))
            old, new = path[n - 1], path[n]
            rows.append(
                {
                    "kind": "stage_change",
                    "deal_id": deal_id,
                    "description": f"Moved from {rules.STAGE_LABELS[old]} "
                    f"to {rules.STAGE_LABELS[new]}",
                    "date": when,
                    "from_value": old,
                    "to_value": new,
                    "at": _at(when, 9 + n),
                }
            )
    return rows


def _large_logged(rng: random.Random, today: date, link: str, ids: list[int]) -> list[dict]:
    """10,000 logged activities on the contacts or the deals in `ids`."""
    size = 10_000
    latest = utc_now()
    midnight = datetime.combine(today, time())
    picks = zip(
        rng.choices(rules.LOGGED_KINDS, k=size),
        rng.choices(ids, k=size),
        rng.choices(range(420), k=size),  # days ago
        rng.choices(range(8 * 60, 18 * 60), k=size),  # minutes into the day
        rng.choices([None, *range(1, 15)], [0.92] + [0.08 / 14] * 14, k=size),  # days to follow up
    )
    rows = []
    for kind, linked_id, days_ago, minutes, days_later in picks:
        when = today - timedelta(days=days_ago)
        follow_up = when + timedelta(days=days_later) if days_later else None
        is_past = follow_up is not None and follow_up < today
        rows.append(
            {
                "kind": kind,
                link: linked_id,
                "description": rng.choice(TEXTS[kind]),
                "date": when,
                "follow_up_date": follow_up,
                "done": is_past and rng.random() < 0.8,
                "at": min(midnight + timedelta(days=-days_ago, minutes=minutes), latest),
            }
        )
    return rows


def seed_large(conn: Connection, today: date) -> None:
    """Add the R8 sizes: 1,000 organizations, 5,000 contacts, 2,000 deals, 20,000 activities."""
    rng = random.Random(SEED + 1)
    now = _at(today, 8)
    org_ids = _insert_large(conn, organizations, _large_organizations(rng, now))
    contact_ids = _insert_large(conn, contacts, _large_contacts(rng, now, org_ids))
    deal_rows = _large_deals(rng, today, org_ids, contact_ids)
    deal_ids = _insert_large(conn, deals, deal_rows)
    _insert_activities(conn, _large_stage_changes(rng, today, deal_ids, deal_rows), True)
    _insert_activities(conn, _large_logged(rng, today, "contact_id", contact_ids), False)
    _insert_activities(conn, _large_logged(rng, today, "deal_id", deal_ids), False)


def _insert_large(conn: Connection, table: Table, rows: list[dict]) -> list[int]:
    """Quicker than _insert_numbered on SQLite. The caller holds the write lock, so the new ids are
    the highest ones, in order."""
    conn.execute(insert(table), rows)
    newest = select(table.c.id).order_by(table.c.id.desc()).limit(len(rows))
    return list(conn.execute(newest).scalars())[::-1]


def _empty(conn: Connection) -> None:
    for table in reversed(metadata.sorted_tables):
        conn.execute(delete(table))


def reset(today: date | None = None, large: bool = False) -> None:
    """Replace every record with the sample data, in one transaction."""
    today = today or utc_today()
    with db.transaction() as conn:
        db.migrate(conn)
        _empty(conn)
        seed(conn, today)
        if large:
            seed_large(conn, today)


def _confirmed(url: URL) -> bool:
    """Names the database, never its password, and asks. No answer means no."""
    print(f"Database: {url.database} on {url.host or 'this computer'}")
    print("Everyone's records in it will be wiped and replaced with the sample data.")
    try:
        return input("Type wipe to go ahead: ").strip() == "wipe"
    except EOFError:
        return False


def main(arguments: list[str] | None = None) -> None:
    parser = argparse.ArgumentParser(description="Reset the database to the sample data")
    parser.add_argument(
        "--large", action="store_true", help="also add the large performance data set"
    )
    args = parser.parse_args(arguments)
    url = settings.database_url()
    if not _confirmed(url):
        print("Stopped. Nothing was changed.")
        return
    db.init_engine(url)
    reset(large=args.large)
    with db.transaction(readonly=True) as conn:
        counts = {
            t.name: conn.execute(select(func.count()).select_from(t)).scalar_one()
            for t in (organizations, contacts, deals, activities)
        }
    db.dispose_engine()
    print("Database reset")
    print(", ".join(f"{n} {name}" for name, n in counts.items()))


if __name__ == "__main__":
    main()
