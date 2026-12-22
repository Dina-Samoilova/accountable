"""Contacts: routes and functions."""

from datetime import date, datetime

from fastapi import APIRouter, Depends, Response
from sqlalchemy import delete, func, insert, select, update
from sqlalchemy.engine import Connection
from sqlalchemy.exc import IntegrityError

from backend.core.auth import signed_in, stamps
from backend.core.db import inserted_id, transaction
from backend.core.errors import DuplicateError, NotFound, RuleError
from backend.core.today import get_today, utc_now
from backend.crm import activities as activities_mod
from backend.crm import deals as deals_mod
from backend.crm import rules
from backend.crm.schemas import ContactDetail, ContactIn, ContactOut, DeletePreview
from backend.crm.tables import activities, contacts, deals, organizations

router = APIRouter()

_FIELDS = ("name", "email", "phone", "job_title", "organization_id", "status")


def _select():
    return select(contacts, organizations.c.name.label("organization_name")).select_from(
        contacts.outerjoin(organizations, organizations.c.id == contacts.c.organization_id)
    )


def present(row) -> dict:
    m = row._mapping
    return {**{k: m[k] for k in ("id", *_FIELDS, "organization_name")}, **stamps(m)}


def get_row(conn: Connection, contact_id: int):
    row = conn.execute(_select().where(contacts.c.id == contact_id)).first()
    if row is None:
        raise NotFound("Contact not found")
    return row


def list_all(
    conn: Connection, status: str | None = None, organization_id: int | None = None
) -> list[dict]:
    status = rules.clean(status)
    query = _select().order_by(contacts.c.name_key, contacts.c.id)
    if status:
        query = query.where(contacts.c.status == status)
    if organization_id is not None:
        query = query.where(contacts.c.organization_id == organization_id)
    return [present(r) for r in conn.execute(query)]


def get_detail(conn: Connection, contact_id: int, today: date) -> dict:
    item = present(get_row(conn, contact_id))
    item["deals"] = deals_mod.list_all(conn, today, contact_id=contact_id)
    return item


def _check_duplicate(conn: Connection, key: str | None, own_id: int | None = None) -> None:
    if key is None:
        return
    query = select(contacts.c.id, contacts.c.name).where(contacts.c.email_key == key)
    if own_id is not None:
        query = query.where(contacts.c.id != own_id)
    existing = conn.execute(query).first()
    if existing:
        raise DuplicateError(
            existing.id, existing.name, f"{existing.name} already uses this email."
        )


def _check_organization(conn: Connection, org_id: int | None) -> None:
    if (
        org_id is not None
        and conn.execute(select(organizations.c.id).where(organizations.c.id == org_id)).first()
        is None
    ):
        raise RuleError({"organization_id": "Pick an organization"})


def create(
    conn: Connection, data: dict, today: date, by: str | None, now: datetime | None = None
) -> dict:
    cleaned = rules.validate_contact(data)
    key = rules.email_key(cleaned["email"])
    _check_duplicate(conn, key)
    _check_organization(conn, cleaned["organization_id"])
    now = now or utc_now()
    try:
        with conn.begin_nested():  # Postgres refuses more queries after an error without this
            result = conn.execute(
                insert(contacts).values(
                    **cleaned,
                    name_key=rules.name_key(cleaned["name"]),
                    email_key=key,
                    created_at=now,
                    updated_at=now,
                    created_by=by,
                    updated_by=by,
                )
            )
    except IntegrityError:
        _check_duplicate(conn, key)  # a save that raced this one: report it as a duplicate
        raise
    return present(get_row(conn, inserted_id(result)))


def update_contact(
    conn: Connection, contact_id: int, changes: dict, today: date, by: str | None
) -> dict:
    row = get_row(conn, contact_id)
    merged = {f: getattr(row, f) for f in _FIELDS}
    merged.update({k: v for k, v in changes.items() if k in _FIELDS})
    cleaned = rules.validate_contact(merged)
    key = rules.email_key(cleaned["email"])
    _check_duplicate(conn, key, own_id=contact_id)
    _check_organization(conn, cleaned["organization_id"])
    try:
        with conn.begin_nested():
            conn.execute(
                update(contacts)
                .where(contacts.c.id == contact_id)
                .values(
                    **cleaned,
                    name_key=rules.name_key(cleaned["name"]),
                    email_key=key,
                    updated_at=utc_now(),
                    updated_by=by,
                )
            )
    except IntegrityError:
        _check_duplicate(conn, key, own_id=contact_id)
        raise
    return present(get_row(conn, contact_id))


def upgrade_to_customer(
    conn: Connection, contact_id: int, deal_name: str, today: date, by: str | None
) -> bool:
    """A won deal makes a Lead or Qualified main contact a Customer. Never lowers a status."""
    row = conn.execute(select(contacts.c.status).where(contacts.c.id == contact_id)).first()
    if row is None or row.status not in ("lead", "qualified"):
        return False
    conn.execute(
        update(contacts)
        .where(contacts.c.id == contact_id)
        .values(status="customer", updated_at=utc_now(), updated_by=by)
    )
    activities_mod.write_status_change(
        conn, contact_id, row.status, "customer", f"{deal_name} won", today, by
    )
    return True


def delete_preview(conn: Connection, contact_id: int) -> dict:
    row = get_row(conn, contact_id)
    n_deals = conn.execute(
        select(func.count()).select_from(deals).where(deals.c.contact_id == contact_id)
    ).scalar_one()
    n_acts = conn.execute(
        select(func.count()).select_from(activities).where(activities.c.contact_id == contact_id)
    ).scalar_one()
    return {"name": row.name, "contacts": 0, "deals": n_deals, "activities": n_acts}


def delete_contact(conn: Connection, contact_id: int, today: date, by: str | None) -> None:
    """Its activities are deleted. Its deals are kept with no main contact, each with a note."""
    row = get_row(conn, contact_id)
    who = f"{row.name}, {row.job_title}" if row.job_title else row.name
    text = f"Main contact {who} (deleted)"
    for d in conn.execute(select(deals.c.id).where(deals.c.contact_id == contact_id)).all():
        conn.execute(
            update(deals)
            .where(deals.c.id == d.id)
            .values(contact_id=None, updated_at=utc_now(), updated_by=by)
        )
        activities_mod.write_deleted_link(conn, text, today, by, deal_id=d.id)
    conn.execute(delete(activities).where(activities.c.contact_id == contact_id))
    conn.execute(delete(contacts).where(contacts.c.id == contact_id))


# ---- Routes ----


@router.get("/contacts", response_model=list[ContactOut])
def list_route(status: str | None = None):
    with transaction(readonly=True) as conn:
        return list_all(conn, status=status)


@router.post("/contacts", response_model=ContactOut, status_code=201)
def create_route(body: ContactIn, today: date = Depends(get_today), by: str = Depends(signed_in)):
    with transaction() as conn:
        return create(conn, body.model_dump(), today, by)


@router.get("/contacts/{contact_id}", response_model=ContactDetail)
def get_route(contact_id: int, today: date = Depends(get_today)):
    with transaction(readonly=True) as conn:
        return get_detail(conn, contact_id, today)


@router.patch("/contacts/{contact_id}", response_model=ContactOut)
def update_route(
    contact_id: int,
    body: ContactIn,
    today: date = Depends(get_today),
    by: str = Depends(signed_in),
):
    with transaction() as conn:
        return update_contact(conn, contact_id, body.model_dump(exclude_unset=True), today, by)


@router.get("/contacts/{contact_id}/delete-preview", response_model=DeletePreview)
def preview_route(contact_id: int):
    with transaction(readonly=True) as conn:
        return delete_preview(conn, contact_id)


@router.delete("/contacts/{contact_id}", status_code=204)
def delete_route(contact_id: int, today: date = Depends(get_today), by: str = Depends(signed_in)):
    with transaction() as conn:
        delete_contact(conn, contact_id, today, by)
    return Response(status_code=204)
