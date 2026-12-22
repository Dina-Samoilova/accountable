"""Timelines for contacts, deals and organizations: one query each, newest first, paged."""

from datetime import date, datetime

from fastapi import APIRouter
from sqlalchemy import and_, or_, select
from sqlalchemy.engine import Connection

from backend.core.auth import stamps
from backend.core.db import transaction
from backend.core.errors import NotFound, RuleError
from backend.crm.schemas import TimelinePage
from backend.crm.tables import activities, contacts, deals, organizations

router = APIRouter()

PAGE_SIZE = 50


def entry_query():
    """Activities with the label of their contact or deal."""
    d = deals.alias("label_deal")
    c = contacts.alias("label_contact")
    query = select(
        activities,
        d.c.name.label("deal_name"),
        c.c.name.label("contact_name"),
    ).select_from(
        activities.outerjoin(d, d.c.id == activities.c.deal_id).outerjoin(
            c, c.c.id == activities.c.contact_id
        )
    )
    return query


def present_entry(row, label_for: str = "all") -> dict:
    """label_for: 'deal' or 'contact' labels only that kind, 'all' labels whatever the entry
    belongs to, 'none' adds no label."""
    m = row._mapping
    item = {
        k: m[k]
        for k in (
            "id",
            "kind",
            "contact_id",
            "deal_id",
            "description",
            "date",
            "follow_up_date",
            "done",
            "from_value",
            "to_value",
            "is_automatic",
        )
    }
    item |= stamps(m)
    item["label"] = item["label_type"] = item["label_id"] = None
    if m["deal_id"] is not None and label_for in ("all", "deal"):
        item["label"], item["label_type"], item["label_id"] = m["deal_name"], "deal", m["deal_id"]
    elif m["contact_id"] is not None and label_for in ("all", "contact"):
        item["label"], item["label_type"], item["label_id"] = (
            m["contact_name"],
            "contact",
            m["contact_id"],
        )
    return item


def _encode(row) -> str:
    return f"{row.date.isoformat()}|{row.created_at.isoformat()}|{row.id}"


def _decode(cursor: str) -> tuple[date, datetime, int]:
    try:
        d, c, i = cursor.split("|")
        return date.fromisoformat(d), datetime.fromisoformat(c), int(i)
    except ValueError:
        raise RuleError({"cursor": "Check this value"})


def page(conn: Connection, condition, cursor: str | None, label_for: str) -> dict:
    query = entry_query().where(condition)
    if cursor:
        d, c, i = _decode(cursor)
        query = query.where(
            or_(
                activities.c.date < d,
                and_(activities.c.date == d, activities.c.created_at < c),
                and_(activities.c.date == d, activities.c.created_at == c, activities.c.id < i),
            )
        )
    query = query.order_by(
        activities.c.date.desc(), activities.c.created_at.desc(), activities.c.id.desc()
    ).limit(PAGE_SIZE + 1)
    rows = conn.execute(query).all()
    more = len(rows) > PAGE_SIZE
    rows = rows[:PAGE_SIZE]
    return {
        "items": [present_entry(r, label_for) for r in rows],
        "next_cursor": _encode(rows[-1]) if more else None,
    }


def contact_timeline(conn: Connection, contact_id: int, cursor: str | None = None) -> dict:
    if conn.execute(select(contacts.c.id).where(contacts.c.id == contact_id)).first() is None:
        raise NotFound("Contact not found")
    main_deals = select(deals.c.id).where(deals.c.contact_id == contact_id)
    condition = or_(activities.c.contact_id == contact_id, activities.c.deal_id.in_(main_deals))
    return page(conn, condition, cursor, "deal")


def deal_timeline(conn: Connection, deal_id: int, cursor: str | None = None) -> dict:
    if conn.execute(select(deals.c.id).where(deals.c.id == deal_id)).first() is None:
        raise NotFound("Deal not found")
    return page(conn, activities.c.deal_id == deal_id, cursor, "none")


def organization_timeline(conn: Connection, org_id: int, cursor: str | None = None) -> dict:
    if conn.execute(select(organizations.c.id).where(organizations.c.id == org_id)).first() is None:
        raise NotFound("Organization not found")
    org_contacts = select(contacts.c.id).where(contacts.c.organization_id == org_id)
    org_deals = select(deals.c.id).where(
        or_(deals.c.organization_id == org_id, deals.c.contact_id.in_(org_contacts))
    )
    condition = or_(activities.c.contact_id.in_(org_contacts), activities.c.deal_id.in_(org_deals))
    return page(conn, condition, cursor, "all")


@router.get("/contacts/{contact_id}/timeline", response_model=TimelinePage)
def contact_route(contact_id: int, cursor: str | None = None):
    with transaction(readonly=True) as conn:
        return contact_timeline(conn, contact_id, cursor)


@router.get("/deals/{deal_id}/timeline", response_model=TimelinePage)
def deal_route(deal_id: int, cursor: str | None = None):
    with transaction(readonly=True) as conn:
        return deal_timeline(conn, deal_id, cursor)


@router.get("/organizations/{org_id}/timeline", response_model=TimelinePage)
def organization_route(org_id: int, cursor: str | None = None):
    with transaction(readonly=True) as conn:
        return organization_timeline(conn, org_id, cursor)
