"""The pipeline board: cards by stage with column and board totals."""

from datetime import date, timedelta

from fastapi import APIRouter, Depends, Query
from sqlalchemy import func, select
from sqlalchemy.engine import Connection

from backend.core.db import transaction
from backend.core.errors import RuleError
from backend.core.today import get_today
from backend.crm import deals as deals_mod
from backend.crm import rules
from backend.crm.schemas import PipelineOut
from backend.crm.tables import deals

router = APIRouter()

MAX_CLOSED_DAYS = 36500


def parse_closed_days(value: str) -> int | None:
    """None means all."""
    if value == "all":
        return None
    try:
        days = int(value)
    except ValueError:
        raise RuleError({"closed_days": "Use a number of days or all"})
    if days < 0 or days > MAX_CLOSED_DAYS:
        raise RuleError({"closed_days": "Use a number of days or all"})
    return days


def board(conn: Connection, today: date, closed_days: int | None = 90) -> dict:
    totals = {
        r.stage: r
        for r in conn.execute(
            select(
                deals.c.stage,
                func.count().label("n"),
                func.coalesce(func.sum(deals.c.value), 0).label("total"),
                func.coalesce(func.sum(deals.c.value * deals.c.probability), 0).label("weighted"),
            ).group_by(deals.c.stage)
        )
    }
    late_count = conn.execute(
        select(func.count())
        .select_from(deals)
        .where(deals.c.stage.in_(rules.OPEN_STAGES), deals.c.close_date < today)
    ).scalar_one()

    columns = []
    open_value = open_weighted = open_count = 0
    for stage in rules.STAGES:
        t = totals.get(stage)
        count = t.n if t else 0
        total = int(t.total) if t else 0
        weighted = int(t.weighted) if t else 0
        query = (
            deals_mod._select().where(deals.c.stage == stage).order_by(deals.c.position, deals.c.id)
        )
        if stage in rules.CLOSED_STAGES and closed_days is not None:
            query = query.where(deals.c.close_date >= today - timedelta(days=closed_days))
        cards = [deals_mod.present(r, today) for r in conn.execute(query)]
        columns.append(
            {
                "stage": stage,
                "count": count,
                "total": total,
                "expected": rules.whole_dollars_half_up(weighted),
                "hidden_count": count - len(cards),
                "cards": cards,
            }
        )
        if stage in rules.OPEN_STAGES:
            open_value += total
            open_weighted += weighted
            open_count += count
    return {
        "columns": columns,
        "open_value": open_value,
        "expected_revenue": rules.whole_dollars_half_up(open_weighted),
        "open_count": open_count,
        "late_count": late_count,
    }


@router.get("/pipeline", response_model=PipelineOut)
def pipeline_route(closed_days: str = Query("90"), today: date = Depends(get_today)):
    days = parse_closed_days(closed_days)
    with transaction(readonly=True) as conn:
        return board(conn, today, days)
