"""Every dashboard figure, worked out in one call."""

import calendar
from datetime import date, datetime, timedelta

from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.engine import Connection

from backend.core.db import transaction
from backend.core.today import get_today
from backend.crm import rules
from backend.crm.schemas import DashboardOut
from backend.crm.tables import activities, deals
from backend.crm.timeline import entry_query, present_entry

router = APIRouter()

FUNNEL_STAGES = ["new", "qualified", "proposal", "negotiation", "won"]
FOLLOW_UP_DAYS = 14
FOLLOW_UP_LIMIT = 100  # the panel shows 10, and "Show all" opens at most this many
WIN_RATE_DAYS = 90


def add_months(day: date, months: int) -> date:
    index = day.year * 12 + (day.month - 1) + months
    year, month = divmod(index, 12)
    month += 1
    return date(year, month, min(day.day, calendar.monthrange(year, month)[1]))


def month_start(day: date) -> date:
    return day.replace(day=1)


def _headline(conn: Connection, today: date) -> dict:
    open_row = conn.execute(
        select(
            func.count(),
            func.coalesce(func.sum(deals.c.value), 0),
            func.coalesce(func.sum(deals.c.value * deals.c.probability), 0),
        ).where(deals.c.stage.in_(rules.OPEN_STAGES))
    ).one()
    late = conn.execute(
        select(func.count()).where(deals.c.stage.in_(rules.OPEN_STAGES), deals.c.close_date < today)
    ).scalar_one()
    start = month_start(today)
    next_start = add_months(start, 1)
    won_month = conn.execute(
        select(func.coalesce(func.sum(deals.c.value), 0)).where(
            deals.c.stage == "won", deals.c.close_date >= start, deals.c.close_date < next_start
        )
    ).scalar_one()
    since = today - timedelta(days=WIN_RATE_DAYS)
    counts = {
        r.stage: r.n
        for r in conn.execute(
            select(deals.c.stage, func.count().label("n"))
            .where(
                deals.c.stage.in_(rules.CLOSED_STAGES),
                deals.c.close_date >= since,
                deals.c.close_date <= today,
            )
            .group_by(deals.c.stage)
        )
    }
    won, lost = counts.get("won", 0), counts.get("lost", 0)
    win_rate = round(won * 100 / (won + lost), 1) if won + lost else None
    return {
        "expected_revenue": rules.whole_dollars_half_up(int(open_row[2])),
        "open_value": int(open_row[1]),
        "open_count": open_row[0],
        "won_this_month": int(won_month),
        "win_rate": win_rate,
        "late_count": late,
    }


def _pipeline(conn: Connection) -> list[dict]:
    rows = {
        r.stage: r
        for r in conn.execute(
            select(
                deals.c.stage,
                func.count().label("n"),
                func.coalesce(func.sum(deals.c.value), 0).label("value"),
                func.coalesce(func.sum(deals.c.value * deals.c.probability), 0).label("weighted"),
            )
            .where(deals.c.stage.in_(rules.OPEN_STAGES))
            .group_by(deals.c.stage)
        )
    }
    out = []
    for stage in rules.OPEN_STAGES:
        r = rows.get(stage)
        out.append(
            {
                "stage": stage,
                "count": r.n if r else 0,
                "value": int(r.value) if r else 0,
                "expected": rules.whole_dollars_half_up(int(r.weighted)) if r else 0,
            }
        )
    return out


def _months(conn: Connection, today: date) -> list[dict]:
    first = add_months(month_start(today), -11)
    end = add_months(month_start(today), 1)
    won = conn.execute(
        select(deals.c.close_date, deals.c.value).where(
            deals.c.stage == "won", deals.c.close_date >= first, deals.c.close_date < end
        )
    ).all()
    buckets = {add_months(first, i).strftime("%Y-%m"): [0, 0] for i in range(12)}
    for r in won:
        key = r.close_date.strftime("%Y-%m")
        buckets[key][0] += r.value
        buckets[key][1] += 1
    return [{"month": k, "revenue": v[0], "count": v[1]} for k, v in buckets.items()]


def _reach(stage: str, history: set[str]) -> int:
    """Index of the furthest funnel step a deal reached."""
    reached = 0
    if stage in FUNNEL_STAGES:
        reached = FUNNEL_STAGES.index(stage)
    if stage == "won":
        reached = len(FUNNEL_STAGES) - 1
    for value in history:
        if value in FUNNEL_STAGES:
            reached = max(reached, FUNNEL_STAGES.index(value))
    return reached


def _funnel(conn: Connection, today: date) -> list[dict]:
    cutoff = datetime.combine(add_months(today, -12), datetime.min.time())
    deal_rows = conn.execute(
        select(deals.c.id, deals.c.stage, deals.c.value).where(deals.c.created_at >= cutoff)
    ).all()
    history: dict[int, set[str]] = {}
    for r in conn.execute(
        select(activities.c.deal_id, activities.c.from_value, activities.c.to_value)
        .select_from(activities.join(deals, deals.c.id == activities.c.deal_id))
        .where(activities.c.kind == "stage_change", deals.c.created_at >= cutoff)
    ):
        history.setdefault(r.deal_id, set()).update(v for v in (r.from_value, r.to_value) if v)
    counts = [0] * len(FUNNEL_STAGES)
    values = [0] * len(FUNNEL_STAGES)
    for d in deal_rows:
        if d.stage == "lost" and d.id not in history:
            continue  # no history, so no known stage it reached before it was lost
        for i in range(_reach(d.stage, history.get(d.id, set())) + 1):
            counts[i] += 1
            values[i] += d.value
    steps = []
    for i, stage in enumerate(FUNNEL_STAGES):
        share = None
        if i > 0 and values[i - 1] > 0:
            share = rules.whole_dollars_half_up(values[i] * 100, values[i - 1])
        steps.append({"stage": stage, "count": counts[i], "value": values[i], "share": share})
    return steps


def _follow_ups(conn: Connection, today: date) -> list[dict]:
    query = (
        entry_query()
        .where(
            activities.c.is_automatic.is_(False),
            activities.c.done.is_(False),
            activities.c.follow_up_date.is_not(None),
            activities.c.follow_up_date <= today + timedelta(days=FOLLOW_UP_DAYS),
        )
        .order_by(activities.c.follow_up_date, activities.c.id)
        .limit(FOLLOW_UP_LIMIT)
    )
    return [present_entry(r) for r in conn.execute(query)]


def _recent(conn: Connection) -> list[dict]:
    query = entry_query().order_by(activities.c.created_at.desc(), activities.c.id.desc()).limit(10)
    return [present_entry(r) for r in conn.execute(query)]


def build(conn: Connection, today: date) -> dict:
    return {
        "headline": _headline(conn, today),
        "pipeline": _pipeline(conn),
        "months": _months(conn, today),
        "funnel": _funnel(conn, today),
        "follow_ups": _follow_ups(conn, today),
        "recent_activity": _recent(conn),
    }


@router.get("/dashboard", response_model=DashboardOut)
def dashboard_route(today: date = Depends(get_today)):
    with transaction(readonly=True) as conn:
        return build(conn, today)
