"""Sample data. Run with `python -m backend.seed` (add --large for the performance sizes)."""

import argparse
import random
from dataclasses import dataclass
from datetime import date, datetime, time, timedelta

from sqlalchemy import func, insert, select
from sqlalchemy.engine import Connection

from backend.core import db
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


def _at(day: date, hour: int = 10, minute: int = 0) -> datetime:
    """Capped at now, so seeded rows never outrank what the app writes next."""
    return min(datetime.combine(day, time(hour, minute)), utc_now())


def is_empty(conn: Connection) -> bool:
    for table in (organizations, contacts, deals, activities):
        if conn.execute(select(func.count()).select_from(table)).scalar_one() > 0:
            return False
    return True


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
                conn, deal_id, path[n - 1], path[n], when, now=_at(when, 9 + n)
            )
        if p.stage == "won":
            activities_mod.write_status_change(
                conn,
                contact_ids[p.contact_index],
                rng.choice(["lead", "qualified"]),
                "customer",
                f"{p.name} won",
                p.close,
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


def seed(conn: Connection, today: date) -> None:
    """The small sample data set. Same output every run for a given date."""
    rng = random.Random(SEED)
    stamp = _at(today - timedelta(days=360), 9)
    org_ids = _seed_organizations(conn, today, stamp)
    plan = _plan_deals(rng, today)
    contact_ids = _seed_contacts(conn, rng, today, stamp, org_ids, plan)
    deal_ids = _seed_deals(conn, rng, today, org_ids, contact_ids, plan)
    _seed_stage_histories(conn, rng, today, plan, deal_ids, contact_ids)
    _seed_logged_activities(conn, rng, today, plan, deal_ids, contact_ids)


def seed_large(conn: Connection, today: date) -> None:
    """Add the R8 sizes with bulk inserts: 1,000 organizations, 5,000 contacts, 2,000 deals,
    20,000 activities."""
    rng = random.Random(SEED + 1)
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
    now = _at(today, 8)

    def stamp(day: date) -> datetime:
        return _at(day, rng.randint(8, 17), rng.randint(0, 59))

    conn.execute(
        insert(organizations),
        [
            {
                "name": f"Large Org {i:04d}",
                "name_key": f"large org {i:04d}",
                "website": f"https://org{i}.example",
                "industry": rng.choice(industries),
                "notes": None,
                "created_at": now,
                "updated_at": now,
            }
            for i in range(1000)
        ],
    )
    org_ids = [
        r.id
        for r in conn.execute(
            select(organizations.c.id).where(organizations.c.name_key.like("large org %"))
        )
    ]
    conn.execute(
        insert(contacts),
        [
            {
                "name": f"Contact {i:04d}",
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
        ],
    )
    contact_ids = [
        r.id
        for r in conn.execute(
            select(contacts.c.id).where(contacts.c.email_key.like("%@large.example"))
        )
    ]
    weights = [8, 7, 6, 5, 44, 30]
    deal_rows, plan = [], []
    positions = {s: 0 for s in rules.STAGES}
    for i in range(2000):
        stage = rng.choices(rules.STAGES, weights)[0]
        if stage in rules.CLOSED_STAGES:
            close = today - timedelta(days=rng.randint(0, 700))
        else:
            close = today + timedelta(days=rng.randint(-30, 150))
        created = min(close - timedelta(days=rng.randint(20, 120)), today - timedelta(days=1))
        positions[stage] += 1
        deal_rows.append(
            {
                "name": f"Large deal {i:04d}",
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
        plan.append((stage, created, close))
    conn.execute(insert(deals), deal_rows)
    large_deals = [
        r.id
        for r in conn.execute(
            select(deals.c.id).where(deals.c.name.like("Large deal %")).order_by(deals.c.id)
        )
    ]

    rows = []
    for deal_id, (stage, created, close) in zip(large_deals, plan):
        if stage == "new":
            continue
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
            at = _at(when, 9 + n)
            rows.append(
                {
                    "kind": "stage_change",
                    "contact_id": None,
                    "deal_id": deal_id,
                    "description": "Moved from "
                    f"{rules.STAGE_LABELS[path[n - 1]]} to {rules.STAGE_LABELS[path[n]]}",
                    "date": when,
                    "follow_up_date": None,
                    "done": False,
                    "from_value": path[n - 1],
                    "to_value": path[n],
                    "is_automatic": True,
                    "created_at": at,
                    "updated_at": at,
                }
            )
    for _ in range(20000):
        kind = rng.choice(["note", "call", "email"])
        when = today - timedelta(days=rng.randint(0, 420))
        follow = when + timedelta(days=rng.randint(1, 14)) if rng.random() < 0.08 else None
        on_contact = rng.random() < 0.5
        at = stamp(when)
        rows.append(
            {
                "kind": kind,
                "contact_id": rng.choice(contact_ids) if on_contact else None,
                "deal_id": None if on_contact else rng.choice(large_deals),
                "description": rng.choice(TEXTS[kind]),
                "date": when,
                "follow_up_date": follow,
                "done": bool(follow and follow < today and rng.random() < 0.8),
                "from_value": None,
                "to_value": None,
                "is_automatic": False,
                "created_at": at,
                "updated_at": at,
            }
        )
    for start in range(0, len(rows), 5000):
        conn.execute(insert(activities), rows[start : start + 5000])


def reset(today: date | None = None, large: bool = False) -> None:
    """Drop everything and load the sample data."""
    today = today or utc_today()
    db.drop_all()
    db.create_all()
    with db.transaction() as conn:
        seed(conn, today)
        if large:
            seed_large(conn, today)


def main() -> None:
    parser = argparse.ArgumentParser(description="Reset the database to the sample data")
    parser.add_argument(
        "--large", action="store_true", help="also add the large performance data set"
    )
    args = parser.parse_args()
    engine = db.init_engine()
    reset(large=args.large)
    with db.transaction() as conn:
        counts = {
            t.name: conn.execute(select(func.count()).select_from(t)).scalar_one()
            for t in (organizations, contacts, deals, activities)
        }
    print(f"Database reset: {engine.url.database}")
    print(", ".join(f"{n} {name}" for name, n in counts.items()))


if __name__ == "__main__":
    main()
