"""Organizations: routes and functions."""

from datetime import date, datetime

from fastapi import APIRouter, Depends, Response
from sqlalchemy import delete, func, insert, select, update
from sqlalchemy.engine import Connection
from sqlalchemy.exc import IntegrityError

from backend.core.auth import signed_in, stamps
from backend.core.db import inserted_id, transaction
from backend.core.errors import DuplicateError, NotFound
from backend.core.today import get_today, utc_now
from backend.crm import activities as activities_mod
from backend.crm import contacts as contacts_mod
from backend.crm import deals as deals_mod
from backend.crm import rules
from backend.crm.schemas import (
    DeletePreview,
    OrganizationDetail,
    OrganizationIn,
    OrganizationListItem,
    OrganizationOut,
)
from backend.crm.tables import contacts, deals, organizations

router = APIRouter()

_FIELDS = ("name", "website", "industry", "notes")


def present(row) -> dict:
    m = row._mapping
    return {**{k: m[k] for k in ("id", *_FIELDS)}, **stamps(m)}


def get_row(conn: Connection, org_id: int):
    row = conn.execute(select(organizations).where(organizations.c.id == org_id)).first()
    if row is None:
        raise NotFound("Organization not found")
    return row


def _check_duplicate(conn: Connection, key: str, own_id: int | None = None) -> None:
    query = select(organizations.c.id, organizations.c.name).where(organizations.c.name_key == key)
    if own_id is not None:
        query = query.where(organizations.c.id != own_id)
    existing = conn.execute(query).first()
    if existing:
        raise DuplicateError(existing.id, existing.name, f"{existing.name} already exists.")


def list_all(conn: Connection) -> list[dict]:
    contact_counts = (
        select(contacts.c.organization_id.label("oid"), func.count().label("n"))
        .group_by(contacts.c.organization_id)
        .subquery()
    )
    deal_counts = (
        select(
            deals.c.organization_id.label("oid"),
            func.count().label("n"),
            func.coalesce(
                func.sum(deals.c.value).filter(deals.c.stage.in_(rules.OPEN_STAGES)), 0
            ).label("open_value"),
        )
        .group_by(deals.c.organization_id)
        .subquery()
    )
    query = (
        select(
            organizations,
            func.coalesce(contact_counts.c.n, 0).label("contact_count"),
            func.coalesce(deal_counts.c.n, 0).label("deal_count"),
            func.coalesce(deal_counts.c.open_value, 0).label("open_pipeline_value"),
        )
        .select_from(
            organizations.outerjoin(
                contact_counts, contact_counts.c.oid == organizations.c.id
            ).outerjoin(deal_counts, deal_counts.c.oid == organizations.c.id)
        )
        .order_by(organizations.c.name_key)
    )
    out = []
    for row in conn.execute(query):
        item = present(row)
        item["contact_count"] = row.contact_count
        item["deal_count"] = row.deal_count
        item["open_pipeline_value"] = int(row.open_pipeline_value)  # a decimal on Postgres
        out.append(item)
    return out


def get_detail(conn: Connection, org_id: int, today: date) -> dict:
    item = present(get_row(conn, org_id))
    item["contacts"] = contacts_mod.list_all(conn, organization_id=org_id)
    item["deals"] = deals_mod.list_all(conn, today, organization_id=org_id)
    return item


def create(
    conn: Connection, data: dict, today: date, by: str | None, now: datetime | None = None
) -> dict:
    cleaned = rules.validate_organization(data)
    key = rules.name_key(cleaned["name"])
    _check_duplicate(conn, key)
    now = now or utc_now()
    try:
        with conn.begin_nested():  # Postgres refuses more queries after an error without this
            result = conn.execute(
                insert(organizations).values(
                    **cleaned,
                    name_key=key,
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


def update_org(conn: Connection, org_id: int, changes: dict, today: date, by: str | None) -> dict:
    row = get_row(conn, org_id)
    merged = {f: getattr(row, f) for f in _FIELDS}
    merged.update({k: v for k, v in changes.items() if k in _FIELDS})
    cleaned = rules.validate_organization(merged)
    key = rules.name_key(cleaned["name"])
    _check_duplicate(conn, key, own_id=org_id)
    try:
        with conn.begin_nested():
            conn.execute(
                update(organizations)
                .where(organizations.c.id == org_id)
                .values(**cleaned, name_key=key, updated_at=utc_now(), updated_by=by)
            )
    except IntegrityError:
        _check_duplicate(conn, key, own_id=org_id)
        raise
    return present(get_row(conn, org_id))


def delete_preview(conn: Connection, org_id: int) -> dict:
    row = get_row(conn, org_id)
    n_contacts = conn.execute(
        select(func.count()).select_from(contacts).where(contacts.c.organization_id == org_id)
    ).scalar_one()
    n_deals = conn.execute(
        select(func.count()).select_from(deals).where(deals.c.organization_id == org_id)
    ).scalar_one()
    return {"name": row.name, "contacts": n_contacts, "deals": n_deals, "activities": 0}


def delete_org(conn: Connection, org_id: int, today: date, by: str | None) -> None:
    """Contacts and deals are kept with no organization, each with a note."""
    row = get_row(conn, org_id)
    text = f"Organization {row.name} (deleted)"
    for c in conn.execute(select(contacts.c.id).where(contacts.c.organization_id == org_id)).all():
        conn.execute(
            update(contacts)
            .where(contacts.c.id == c.id)
            .values(organization_id=None, updated_at=utc_now(), updated_by=by)
        )
        activities_mod.write_deleted_link(conn, text, today, by, contact_id=c.id)
    for d in conn.execute(select(deals.c.id).where(deals.c.organization_id == org_id)).all():
        conn.execute(
            update(deals)
            .where(deals.c.id == d.id)
            .values(organization_id=None, updated_at=utc_now(), updated_by=by)
        )
        activities_mod.write_deleted_link(conn, text, today, by, deal_id=d.id)
    conn.execute(delete(organizations).where(organizations.c.id == org_id))


# ---- Routes ----


@router.get("/organizations", response_model=list[OrganizationListItem])
def list_route():
    with transaction(readonly=True) as conn:
        return list_all(conn)


@router.post("/organizations", response_model=OrganizationOut, status_code=201)
def create_route(
    body: OrganizationIn, today: date = Depends(get_today), by: str = Depends(signed_in)
):
    with transaction() as conn:
        return create(conn, body.model_dump(), today, by)


@router.get("/organizations/{org_id}", response_model=OrganizationDetail)
def get_route(org_id: int, today: date = Depends(get_today)):
    with transaction(readonly=True) as conn:
        return get_detail(conn, org_id, today)


@router.patch("/organizations/{org_id}", response_model=OrganizationOut)
def update_route(
    org_id: int,
    body: OrganizationIn,
    today: date = Depends(get_today),
    by: str = Depends(signed_in),
):
    with transaction() as conn:
        return update_org(conn, org_id, body.model_dump(exclude_unset=True), today, by)


@router.get("/organizations/{org_id}/delete-preview", response_model=DeletePreview)
def preview_route(org_id: int):
    with transaction(readonly=True) as conn:
        return delete_preview(conn, org_id)


@router.delete("/organizations/{org_id}", status_code=204)
def delete_route(org_id: int, today: date = Depends(get_today), by: str = Depends(signed_in)):
    with transaction() as conn:
        delete_org(conn, org_id, today, by)
    return Response(status_code=204)
