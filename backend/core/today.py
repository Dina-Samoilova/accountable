"""The only place the backend works out "today" and "now"."""

import re
from datetime import date, datetime, timezone

from fastapi import Header

_DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")


def utc_now() -> datetime:
    """Naive UTC timestamp, the way every timestamp is stored."""
    return datetime.now(timezone.utc).replace(tzinfo=None)


def utc_today() -> date:
    return datetime.now(timezone.utc).date()


def parse_client_date(value: str | None) -> date | None:
    if not value or not _DATE_RE.match(value.strip()):
        return None
    try:
        return date.fromisoformat(value.strip())
    except ValueError:
        return None


def get_today(x_client_date: str | None = Header(default=None)) -> date:
    """Today from the browser's X-Client-Date header, or the UTC date."""
    return parse_client_date(x_client_date) or utc_today()
