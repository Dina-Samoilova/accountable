"""Request and response shapes that belong to no product area."""

from datetime import datetime, timezone
from typing import Annotated

from pydantic import AfterValidator, BaseModel


def _mark_utc(value: datetime) -> datetime:
    return value.replace(tzinfo=timezone.utc) if value.tzinfo is None else value


# Stored without a time zone, always in UTC. The answer says so, so the browser can convert it.
UtcDatetime = Annotated[datetime, AfterValidator(_mark_utc)]


class Config(BaseModel):
    supabase_url: str
    supabase_publishable_key: str


class Me(BaseModel):
    name: str
    initials: str
    email: str


class Person(BaseModel):
    name: str
    email: str | None


class Stamps(BaseModel):
    created_at: UtcDatetime
    updated_at: UtcDatetime
    created_by: Person
    updated_by: Person
