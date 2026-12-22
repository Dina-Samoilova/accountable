"""Finds organizations, contacts and deals by name, for the box in the top bar."""

import unicodedata
from typing import Annotated

from fastapi import APIRouter, Query
from sqlalchemy import Column, FromClause, Table, select

from backend.core.db import transaction
from backend.crm.rules import clean
from backend.crm.schemas import SearchResults
from backend.crm.tables import contacts, deals, organizations

router = APIRouter()

PER_GROUP = 5
MAX_QUERY = 100


def _alphabetical(name_key: str) -> str:
    """The name without its accents, so "Émile" sorts among the names that start with E."""
    decomposed = unicodedata.normalize("NFKD", name_key)
    return "".join(letter for letter in decomposed if not unicodedata.combining(letter))


def _matches(conn, table: Table, detail: Column, query: str, source: FromClause) -> list:
    """Compares with name_key, which the app lowercases, and sorts here instead of in the database,
    so SQLite and Postgres give the same answer."""
    statement = (
        select(table.c.id, table.c.name, table.c.name_key, detail.label("detail"))
        .select_from(source)
        .where(*(table.c.name_key.contains(word, autoescape=True) for word in query.split()))
    )

    def position(row) -> tuple:
        is_later = not row.name_key.startswith(query)
        return is_later, _alphabetical(row.name_key), row.name_key, row.id

    found = sorted(conn.execute(statement), key=position)[:PER_GROUP]
    return [{"id": row.id, "name": row.name, "detail": row.detail} for row in found]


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
