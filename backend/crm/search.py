"""Finds organizations, contacts and deals by name, for the box in the top bar."""

from typing import Annotated

from fastapi import APIRouter, Query
from sqlalchemy import Column, FromClause, Table, case, select

from backend.core.db import transaction
from backend.crm.rules import clean
from backend.crm.schemas import SearchResults
from backend.crm.tables import contacts, deals, organizations

router = APIRouter()

PER_GROUP = 5
MAX_QUERY = 100


def _matches(conn, table: Table, detail: Column, query: str, source: FromClause) -> list:
    """Compares with name_key, which the app lowercases, so both databases give the same answer."""
    starts_with_query = table.c.name_key.startswith(query, autoescape=True)
    statement = (
        select(table.c.id, table.c.name, detail.label("detail"))
        .select_from(source)
        .where(*(table.c.name_key.contains(word, autoescape=True) for word in query.split()))
        .order_by(case((starts_with_query, 0), else_=1), table.c.name_key, table.c.id)
        .limit(PER_GROUP)
    )
    return [dict(row) for row in conn.execute(statement).mappings()]


def _matches_with_organization(conn, table: Table, query: str) -> list:
    source = table.outerjoin(organizations, organizations.c.id == table.c.organization_id)
    return _matches(conn, table, organizations.c.name, query, source)


@router.get("/search", response_model=SearchResults)
def search(q: Annotated[str, Query(max_length=MAX_QUERY)] = ""):
    query = (clean(q) or "").lower()
    if not query:
        return {"organizations": [], "contacts": [], "deals": []}
    with transaction(readonly=True) as conn:
        return {
            "organizations": _matches(
                conn, organizations, organizations.c.industry, query, organizations
            ),
            "contacts": _matches_with_organization(conn, contacts, query),
            "deals": _matches_with_organization(conn, deals, query),
        }
