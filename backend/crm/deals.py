"""Deals: routes, stage changes and card positions."""

from datetime import date, datetime

from fastapi import APIRouter, Depends, Response
from sqlalchemy import delete, func, insert, select, update
from sqlalchemy.engine import Connection

from backend.core.auth import signed_in, stamps
from backend.core.db import inserted_id, transaction
from backend.core.errors import NotFound, RuleError
from backend.core.today import get_today, utc_now
from backend.crm import activities as activities_mod
from backend.crm import contacts as contacts_mod
from backend.crm import rules
from backend.crm.schemas import DealIn, DealOut, DeletePreview, MoveIn
from backend.crm.tables import activities, contacts, deals, organizations

router = APIRouter()

MIN_GAP = 1e-9

_FORM_FIELDS = (
    "name",
    "organization_id",
    "contact_id",
    "stage",
    "value",
    "probability",
    "close_date",
)


# ---- Reading ----


def _select():
    return select(
        deals,
        organizations.c.name.label("organization_name"),
        contacts.c.name.label("contact_name"),
    ).select_from(
        deals.outerjoin(organizations, organizations.c.id == deals.c.organization_id).outerjoin(
            contacts, contacts.c.id == deals.c.contact_id
        )
    )


def is_late(stage: str, close_date: date | None, today: date) -> bool:
    return stage in rules.OPEN_STAGES and close_date is not None and close_date < today


def present(row, today: date) -> dict:
    m = row._mapping
    item = {
        k: m[k]
        for k in (
            "id",
            "name",
            "organization_id",
            "organization_name",
            "contact_id",
            "contact_name",
            "stage",
            "value",
            "probability",
            "close_date",
            "position",
        )
    }
    item["late"] = is_late(m["stage"], m["close_date"], today)
    return {**item, **stamps(m)}


def get_row(conn: Connection, deal_id: int):
    row = conn.execute(_select().where(deals.c.id == deal_id)).first()
    if row is None:
        raise NotFound("Deal not found")
    return row


def get_deal(conn: Connection, deal_id: int, today: date) -> dict:
    return present(get_row(conn, deal_id), today)


def list_all(
    conn: Connection, today: date, organization_id: int | None = None, contact_id: int | None = None
) -> list[dict]:
    query = _select().order_by(deals.c.close_date.desc(), deals.c.id)
    if organization_id is not None:
        query = query.where(deals.c.organization_id == organization_id)
    if contact_id is not None:
        query = query.where(deals.c.contact_id == contact_id)
    return [present(r, today) for r in conn.execute(query)]


# ---- Card positions ----


def top_position(conn: Connection, stage: str, exclude_id: int | None = None) -> float:
    query = select(func.min(deals.c.position)).where(deals.c.stage == stage)
    if exclude_id is not None:
        query = query.where(deals.c.id != exclude_id)
    lowest = conn.execute(query).scalar_one()
    return 1.0 if lowest is None else lowest - 1.0


def position_between(before: float | None, after: float | None) -> float:
    """Position for a card placed below `before` and above `after` (either may be missing)."""
    if before is not None and after is not None:
        return (before + after) / 2
    if before is not None:
        return before + 1.0
    if after is not None:
        return after - 1.0
    return 1.0


def renumber_column(conn: Connection, stage: str, exclude_id: int | None = None) -> None:
    """Renumber a column 1, 2, 3 in its current order."""
    query = select(deals.c.id).where(deals.c.stage == stage).order_by(deals.c.position, deals.c.id)
    if exclude_id is not None:
        query = query.where(deals.c.id != exclude_id)
    for i, row in enumerate(conn.execute(query).all(), start=1):
        conn.execute(update(deals).where(deals.c.id == row.id).values(position=float(i)))


def _neighbour(conn: Connection, neighbour_id: int | None, stage: str, deal_id: int):
    if neighbour_id is None:
        return None
    row = conn.execute(
        select(deals.c.id, deals.c.stage, deals.c.position).where(deals.c.id == neighbour_id)
    ).first()
    if row is None or row.stage != stage or row.id == deal_id:
        raise RuleError({"before_id": "That card isn't in this column any more"})
    return row


def place(
    conn: Connection, deal_id: int, stage: str, before_id: int | None, after_id: int | None
) -> float:
    """Work out and store the position for a card in `stage`. Neither neighbour means the top."""
    if before_id is None and after_id is None:
        pos = top_position(conn, stage, exclude_id=deal_id)
    else:
        before = _neighbour(conn, before_id, stage, deal_id)
        after = _neighbour(conn, after_id, stage, deal_id)
        if (
            before is not None
            and after is not None
            and abs(after.position - before.position) < MIN_GAP
        ):
            renumber_column(conn, stage, exclude_id=deal_id)
            before = _neighbour(conn, before_id, stage, deal_id)
            after = _neighbour(conn, after_id, stage, deal_id)
        pos = position_between(
            before.position if before else None, after.position if after else None
        )
    conn.execute(update(deals).where(deals.c.id == deal_id).values(position=pos))
    return pos


# ---- Stage changes ----


def change_stage(
    conn: Connection,
    deal_id: int,
    stage: str | None,
    before_id: int | None,
    after_id: int | None,
    close_date: date | None,
    today: date,
    by: str | None,
) -> dict:
    """Move a deal to a stage and place it, in the caller's transaction."""
    if stage not in rules.STAGES:
        raise RuleError({"stage": "Pick a stage"})
    row = get_row(conn, deal_id)
    old = row.stage
    if stage == old:
        if before_id is not None or after_id is not None:
            place(conn, deal_id, stage, before_id, after_id)
        return get_deal(conn, deal_id, today)

    values: dict = {
        "stage": stage,
        "probability": rules.DEFAULT_PROBABILITY[stage],
        "updated_at": utc_now(),
        "updated_by": by,
    }
    if stage in rules.CLOSED_STAGES:
        values["close_date"] = today
    elif old in rules.CLOSED_STAGES:
        if close_date is None:
            raise RuleError({"close_date": "Add an expected close date"})
        if close_date < today:
            raise RuleError({"close_date": "Pick a date of today or later"})
        values["close_date"] = close_date
    elif close_date is not None:
        values["close_date"] = close_date
    conn.execute(update(deals).where(deals.c.id == deal_id).values(**values))
    place(conn, deal_id, stage, before_id, after_id)
    activities_mod.write_stage_change(conn, deal_id, old, stage, today, by)
    if stage == "won" and row.contact_id is not None:
        contacts_mod.upgrade_to_customer(conn, row.contact_id, row.name, today, by)
    return get_deal(conn, deal_id, today)


def _check_links(conn: Connection, cleaned: dict) -> None:
    if (
        cleaned["organization_id"] is not None
        and conn.execute(
            select(organizations.c.id).where(organizations.c.id == cleaned["organization_id"])
        ).first()
        is None
    ):
        raise RuleError({"organization_id": "Pick an organization"})
    if (
        cleaned["contact_id"] is not None
        and conn.execute(
            select(contacts.c.id).where(contacts.c.id == cleaned["contact_id"])
        ).first()
        is None
    ):
        raise RuleError({"contact_id": "Pick a contact"})


# ---- Create, update, delete ----


def create(
    conn: Connection, data: dict, today: date, by: str | None, now: datetime | None = None
) -> dict:
    cleaned = rules.validate_deal(data)
    _check_links(conn, cleaned)
    stage = cleaned["stage"]
    probability = cleaned["probability"]
    if probability is None:
        probability = rules.DEFAULT_PROBABILITY[stage]
    close_date = cleaned["close_date"]
    if close_date is None:
        close_date = today  # only reachable for a closed stage
    now = now or utc_now()
    result = conn.execute(
        insert(deals).values(
            name=cleaned["name"],
            name_key=rules.name_key(cleaned["name"]),
            organization_id=cleaned["organization_id"],
            contact_id=cleaned["contact_id"],
            stage=stage,
            value=cleaned["value"],
            probability=probability,
            close_date=close_date,
            position=top_position(conn, stage),
            created_at=now,
            updated_at=now,
            created_by=by,
            updated_by=by,
        )
    )
    deal_id = inserted_id(result)
    if stage == "won" and cleaned["contact_id"] is not None:
        contacts_mod.upgrade_to_customer(conn, cleaned["contact_id"], cleaned["name"], today, by)
    return get_deal(conn, deal_id, today)


def update_deal(conn: Connection, deal_id: int, changes: dict, today: date, by: str | None) -> dict:
    row = get_row(conn, deal_id)
    merged = {f: getattr(row, f) for f in _FORM_FIELDS}
    merged.update({k: v for k, v in changes.items() if k in _FORM_FIELDS})
    new_stage = merged["stage"]
    reopening = row.stage in rules.CLOSED_STAGES and new_stage in rules.OPEN_STAGES
    if reopening:
        merged["close_date"] = changes.get("close_date")
    cleaned = rules.validate_deal(merged)
    _check_links(conn, cleaned)
    if reopening and cleaned["close_date"] is not None and cleaned["close_date"] < today:
        raise RuleError({"close_date": "Pick a date of today or later"})

    stage_changing = cleaned["stage"] != row.stage
    values = {
        "name": cleaned["name"],
        "name_key": rules.name_key(cleaned["name"]),
        "organization_id": cleaned["organization_id"],
        "contact_id": cleaned["contact_id"],
        "value": cleaned["value"],
        "updated_at": utc_now(),
        "updated_by": by,
    }
    if cleaned["stage"] in rules.OPEN_STAGES and row.stage in rules.OPEN_STAGES:
        values["close_date"] = cleaned["close_date"]
    elif not stage_changing:
        values["close_date"] = (
            cleaned["close_date"] or row.close_date
        )  # Won or Lost: date can be edited
    if cleaned["probability"] is not None and not stage_changing:
        values["probability"] = cleaned["probability"]
    conn.execute(update(deals).where(deals.c.id == deal_id).values(**values))

    if stage_changing:
        change_stage(conn, deal_id, cleaned["stage"], None, None, cleaned["close_date"], today, by)
        if "probability" in changes and cleaned["probability"] is not None:
            conn.execute(
                update(deals)
                .where(deals.c.id == deal_id)
                .values(probability=cleaned["probability"])
            )
    return get_deal(conn, deal_id, today)


def delete_preview(conn: Connection, deal_id: int) -> dict:
    row = get_row(conn, deal_id)
    n = conn.execute(
        select(func.count()).select_from(activities).where(activities.c.deal_id == deal_id)
    ).scalar_one()
    return {"name": row.name, "contacts": 0, "deals": 0, "activities": n}


def delete_deal(conn: Connection, deal_id: int) -> None:
    get_row(conn, deal_id)
    conn.execute(delete(activities).where(activities.c.deal_id == deal_id))
    conn.execute(delete(deals).where(deals.c.id == deal_id))


def _parse_move_date(value) -> date | None:
    try:
        return rules.parse_date(value)
    except ValueError:
        raise RuleError({"close_date": "Enter a valid date"})


# ---- Routes ----


@router.get("/deals", response_model=list[DealOut])
def list_route(today: date = Depends(get_today)):
    with transaction(readonly=True) as conn:
        return list_all(conn, today)


@router.post("/deals", response_model=DealOut, status_code=201)
def create_route(body: DealIn, today: date = Depends(get_today), by: str = Depends(signed_in)):
    with transaction() as conn:
        return create(conn, body.model_dump(), today, by)


@router.get("/deals/{deal_id}", response_model=DealOut)
def get_route(deal_id: int, today: date = Depends(get_today)):
    with transaction(readonly=True) as conn:
        return get_deal(conn, deal_id, today)


@router.patch("/deals/{deal_id}", response_model=DealOut)
def update_route(
    deal_id: int,
    body: DealIn,
    today: date = Depends(get_today),
    by: str = Depends(signed_in),
):
    with transaction() as conn:
        return update_deal(conn, deal_id, body.model_dump(exclude_unset=True), today, by)


@router.post("/deals/{deal_id}/move", response_model=DealOut)
def move_route(
    deal_id: int,
    body: MoveIn,
    today: date = Depends(get_today),
    by: str = Depends(signed_in),
):
    with transaction() as conn:
        return change_stage(
            conn,
            deal_id,
            body.stage,
            body.before_id,
            body.after_id,
            _parse_move_date(body.close_date),
            today,
            by,
        )


@router.get("/deals/{deal_id}/delete-preview", response_model=DeletePreview)
def preview_route(deal_id: int):
    with transaction(readonly=True) as conn:
        return delete_preview(conn, deal_id)


@router.delete("/deals/{deal_id}", status_code=204)
def delete_route(deal_id: int):
    with transaction() as conn:
        delete_deal(conn, deal_id)
    return Response(status_code=204)
