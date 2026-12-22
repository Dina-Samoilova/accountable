"""The four CRM tables, registered on the shared metadata."""

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Column,
    Date,
    DateTime,
    Double,
    ForeignKey,
    Index,
    Integer,
    String,
    Table,
    Text,
)

from backend.core.db import BigInt, KeyText, metadata


def _stamps() -> list[Column]:
    """When a record was added and last changed, and by whom: the person's email address, or null
    for the sample data."""
    return [
        Column("created_at", DateTime, nullable=False),
        Column("updated_at", DateTime, nullable=False),
        Column("created_by", String),
        Column("updated_by", String),
    ]


organizations = Table(
    "organizations",
    metadata,
    Column("id", BigInt, primary_key=True),
    Column("name", String, nullable=False),
    Column("name_key", KeyText, nullable=False),
    Column("website", String),
    Column("industry", String),
    Column("notes", Text),
    *_stamps(),
    Index("ux_organizations_name_key", "name_key", unique=True),
)

contacts = Table(
    "contacts",
    metadata,
    Column("id", BigInt, primary_key=True),
    Column("name", String, nullable=False),
    Column("name_key", KeyText, nullable=False),
    Column("email", String),
    Column("email_key", String),
    Column("phone", String),
    Column("job_title", String),
    Column("organization_id", BigInt, ForeignKey("organizations.id", ondelete="SET NULL")),
    Column("status", String, nullable=False),
    *_stamps(),
    Index("ux_contacts_email_key", "email_key", unique=True),
    Index("ix_contacts_organization_id", "organization_id"),
)

deals = Table(
    "deals",
    metadata,
    Column("id", BigInt, primary_key=True),
    Column("name", String, nullable=False),
    Column("name_key", KeyText, nullable=False),
    Column("organization_id", BigInt, ForeignKey("organizations.id", ondelete="SET NULL")),
    Column("contact_id", BigInt, ForeignKey("contacts.id", ondelete="SET NULL")),
    Column("stage", String, nullable=False),
    Column("value", BigInt, nullable=False),
    Column("probability", Integer, nullable=False),
    Column("close_date", Date),
    Column("position", Double, nullable=False),
    *_stamps(),
    Index("ix_deals_organization_id", "organization_id"),
    Index("ix_deals_contact_id", "contact_id"),
    Index("ix_deals_stage_position", "stage", "position"),
    Index("ix_deals_close_date", "close_date"),
)

activities = Table(
    "activities",
    metadata,
    Column("id", BigInt, primary_key=True),
    Column("kind", String, nullable=False),
    Column("contact_id", BigInt, ForeignKey("contacts.id", ondelete="CASCADE")),
    Column("deal_id", BigInt, ForeignKey("deals.id", ondelete="CASCADE")),
    Column("description", Text, nullable=False),
    Column("date", Date, nullable=False),
    Column("follow_up_date", Date),
    Column("done", Boolean, nullable=False, default=False),
    Column("from_value", String),
    Column("to_value", String),
    Column("is_automatic", Boolean, nullable=False, default=False),
    *_stamps(),
    CheckConstraint("(contact_id IS NULL) <> (deal_id IS NULL)", name="ck_activities_one_link"),
    Index("ix_activities_contact_id", "contact_id"),
    Index("ix_activities_deal_id", "deal_id"),
    Index("ix_activities_date", "date"),
    Index("ix_activities_follow_up", "follow_up_date", "done"),
)
