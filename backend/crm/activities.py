"""Logged activities and the automatic entries Accountable writes by itself."""

from datetime import date, datetime

from fastapi import APIRouter, Depends, Response
from sqlalchemy import delete, insert, select, update
from sqlalchemy.engine import Connection

from backend.core.auth import signed_in, stamps
from backend.core.db import inserted_id, transaction
from backend.core.errors import NotFound, ReadOnly, RuleError
from backend.core.today import get_today, utc_now
from backend.crm import rules
from backend.crm.schemas import ActivityIn, ActivityOut, DoneIn
from backend.crm.tables import activities, contacts, deals

router = APIRouter()


def present(row) -> dict:
    return {**row._mapping, **stamps(row._mapping)}


def get_row(conn: Connection, activity_id: int):
    row = conn.execute(select(activities).where(activities.c.id == activity_id)).first()
    if row is None:
        raise NotFound("Activity not found")
    return row


def _get_logged(conn: Connection, activity_id: int):
    row = get_row(conn, activity_id)
    if row.is_automatic:
        raise ReadOnly("Automatic entries can't be changed")
    return row


def _check_links(conn: Connection, cleaned: dict) -> None:
    if cleaned["contact_id"] is not None:
        if (
            conn.execute(
                select(contacts.c.id).where(contacts.c.id == cleaned["contact_id"])
            ).first()
            is None
        ):
            raise RuleError({"contact_id": "Pick a contact or a deal"})
    if cleaned["deal_id"] is not None:
        if conn.execute(select(deals.c.id).where(deals.c.id == cleaned["deal_id"])).first() is None:
            raise RuleError({"deal_id": "Pick a contact or a deal"})


def create(
    conn: Connection, data: dict, today: date, by: str | None, now: datetime | None = None
) -> dict:
    cleaned = rules.validate_activity(data)
    _check_links(conn, cleaned)
    now = now or utc_now()
    result = conn.execute(
        insert(activities).values(
            **cleaned,
            from_value=None,
            to_value=None,
            is_automatic=False,
            created_at=now,
            updated_at=now,
            created_by=by,
            updated_by=by,
        )
    )
    return present(get_row(conn, inserted_id(result)))


def update_logged(
    conn: Connection, activity_id: int, changes: dict, today: date, by: str | None
) -> dict:
    row = _get_logged(conn, activity_id)
    merged = {
        "kind": row.kind,
        "description": row.description,
        "date": row.date,
        "follow_up_date": row.follow_up_date,
        "done": row.done,
        "contact_id": row.contact_id,
        "deal_id": row.deal_id,
    }
    for key in ("kind", "description", "date", "follow_up_date", "done"):
        if key in changes:
            merged[key] = changes[key]
    if (
        "follow_up_date" in changes
        and not rules.clean(changes["follow_up_date"])
        and "done" not in changes
    ):
        merged["done"] = False
    cleaned = rules.validate_activity(merged)
    conn.execute(
        update(activities)
        .where(activities.c.id == activity_id)
        .values(
            kind=cleaned["kind"],
            description=cleaned["description"],
            date=cleaned["date"],
            follow_up_date=cleaned["follow_up_date"],
            done=cleaned["done"],
            updated_at=utc_now(),
            updated_by=by,
        )
    )
    return present(get_row(conn, activity_id))


def set_done(conn: Connection, activity_id: int, done: bool, by: str | None) -> dict:
    row = _get_logged(conn, activity_id)
    if done and row.follow_up_date is None:
        raise RuleError({"done": "Add a follow-up date first"})
    conn.execute(
        update(activities)
        .where(activities.c.id == activity_id)
        .values(done=done, updated_at=utc_now(), updated_by=by)
    )
    return present(get_row(conn, activity_id))


def delete_logged(conn: Connection, activity_id: int) -> None:
    _get_logged(conn, activity_id)
    conn.execute(delete(activities).where(activities.c.id == activity_id))


# ---- Automatic entries ----


def _write_auto(
    conn: Connection,
    *,
    kind: str,
    description: str,
    when: date,
    by: str | None,
    contact_id: int | None = None,
    deal_id: int | None = None,
    from_value: str | None = None,
    to_value: str | None = None,
    now: datetime | None = None,
) -> int:
    now = now or utc_now()
    result = conn.execute(
        insert(activities).values(
            kind=kind,
            contact_id=contact_id,
            deal_id=deal_id,
            description=description,
            date=when,
            follow_up_date=None,
            done=False,
            from_value=from_value,
            to_value=to_value,
            is_automatic=True,
            created_at=now,
            updated_at=now,
            created_by=by,
            updated_by=by,
        )
    )
    return inserted_id(result)


def write_stage_change(
    conn: Connection,
    deal_id: int,
    from_stage: str,
    to_stage: str,
    today: date,
    by: str | None,
    now: datetime | None = None,
) -> int:
    text = f"Moved from {rules.STAGE_LABELS[from_stage]} to {rules.STAGE_LABELS[to_stage]}"
    return _write_auto(
        conn,
        kind="stage_change",
        description=text,
        when=today,
        by=by,
        deal_id=deal_id,
        from_value=from_stage,
        to_value=to_stage,
        now=now,
    )


def write_status_change(
    conn: Connection,
    contact_id: int,
    from_status: str,
    to_status: str,
    reason: str,
    today: date,
    by: str | None,
    now: datetime | None = None,
) -> int:
    old, new = rules.STATUS_LABELS[from_status], rules.STATUS_LABELS[to_status]
    text = f"Status changed from {old} to {new} ({reason})"
    return _write_auto(
        conn,
        kind="status_change",
        description=text,
        when=today,
        by=by,
        contact_id=contact_id,
        from_value=from_status,
        to_value=to_status,
        now=now,
    )


def write_deleted_link(
    conn: Connection,
    text: str,
    today: date,
    by: str | None,
    *,
    contact_id: int | None = None,
    deal_id: int | None = None,
    now: datetime | None = None,
) -> int:
    return _write_auto(
        conn,
        kind="deleted_link",
        description=text,
        when=today,
        by=by,
        contact_id=contact_id,
        deal_id=deal_id,
        now=now,
    )


# ---- Routes ----


@router.post("/activities", response_model=ActivityOut, status_code=201)
def create_route(body: ActivityIn, today: date = Depends(get_today), by: str = Depends(signed_in)):
    with transaction() as conn:
        return create(conn, body.model_dump(), today, by)


@router.patch("/activities/{activity_id}/done", response_model=ActivityOut)
def done_route(activity_id: int, body: DoneIn, by: str = Depends(signed_in)):
    with transaction() as conn:
        return set_done(conn, activity_id, body.done, by)


@router.patch("/activities/{activity_id}", response_model=ActivityOut)
def update_route(
    activity_id: int,
    body: ActivityIn,
    today: date = Depends(get_today),
    by: str = Depends(signed_in),
):
    with transaction() as conn:
        return update_logged(conn, activity_id, body.model_dump(exclude_unset=True), today, by)


@router.delete("/activities/{activity_id}", status_code=204)
def delete_route(activity_id: int):
    with transaction() as conn:
        delete_logged(conn, activity_id)
    return Response(status_code=204)
