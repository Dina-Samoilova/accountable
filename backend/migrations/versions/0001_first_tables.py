"""The four CRM tables, with row level security on Postgres.

Written out in full instead of using backend/crm/tables.py: a migration has to keep building the
same tables after that file moves on. A test checks that the two agree today."""

import sqlalchemy as sa
from alembic import op

revision = "0001"
down_revision = None
branch_labels = None
depends_on = None

BigInt = sa.BigInteger().with_variant(sa.Integer(), "sqlite")
KeyText = sa.String().with_variant(sa.String(collation="C"), "postgresql")


def _stamps() -> list[sa.Column]:
    return [
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.Column("updated_at", sa.DateTime(), nullable=False),
        sa.Column("created_by", sa.String()),
        sa.Column("updated_by", sa.String()),
    ]


def _organizations() -> None:
    op.create_table(
        "organizations",
        sa.Column("id", BigInt, primary_key=True),
        sa.Column("name", sa.String(), nullable=False),
        sa.Column("name_key", KeyText, nullable=False),
        sa.Column("website", sa.String()),
        sa.Column("industry", sa.String()),
        sa.Column("notes", sa.Text()),
        *_stamps(),
    )
    op.create_index("ux_organizations_name_key", "organizations", ["name_key"], unique=True)


def _contacts() -> None:
    op.create_table(
        "contacts",
        sa.Column("id", BigInt, primary_key=True),
        sa.Column("name", sa.String(), nullable=False),
        sa.Column("name_key", KeyText, nullable=False),
        sa.Column("email", sa.String()),
        sa.Column("email_key", sa.String()),
        sa.Column("phone", sa.String()),
        sa.Column("job_title", sa.String()),
        sa.Column(
            "organization_id", BigInt, sa.ForeignKey("organizations.id", ondelete="SET NULL")
        ),
        sa.Column("status", sa.String(), nullable=False),
        *_stamps(),
    )
    op.create_index("ux_contacts_email_key", "contacts", ["email_key"], unique=True)
    op.create_index("ix_contacts_organization_id", "contacts", ["organization_id"])


def _deals() -> None:
    op.create_table(
        "deals",
        sa.Column("id", BigInt, primary_key=True),
        sa.Column("name", sa.String(), nullable=False),
        sa.Column("name_key", KeyText, nullable=False),
        sa.Column(
            "organization_id", BigInt, sa.ForeignKey("organizations.id", ondelete="SET NULL")
        ),
        sa.Column("contact_id", BigInt, sa.ForeignKey("contacts.id", ondelete="SET NULL")),
        sa.Column("stage", sa.String(), nullable=False),
        sa.Column("value", BigInt, nullable=False),
        sa.Column("probability", sa.Integer(), nullable=False),
        sa.Column("close_date", sa.Date()),
        sa.Column("position", sa.Double(), nullable=False),
        *_stamps(),
    )
    op.create_index("ix_deals_organization_id", "deals", ["organization_id"])
    op.create_index("ix_deals_contact_id", "deals", ["contact_id"])
    op.create_index("ix_deals_stage_position", "deals", ["stage", "position"])
    op.create_index("ix_deals_close_date", "deals", ["close_date"])


def _activities() -> None:
    op.create_table(
        "activities",
        sa.Column("id", BigInt, primary_key=True),
        sa.Column("kind", sa.String(), nullable=False),
        sa.Column("contact_id", BigInt, sa.ForeignKey("contacts.id", ondelete="CASCADE")),
        sa.Column("deal_id", BigInt, sa.ForeignKey("deals.id", ondelete="CASCADE")),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column("date", sa.Date(), nullable=False),
        sa.Column("follow_up_date", sa.Date()),
        sa.Column("done", sa.Boolean(), nullable=False),
        sa.Column("from_value", sa.String()),
        sa.Column("to_value", sa.String()),
        sa.Column("is_automatic", sa.Boolean(), nullable=False),
        *_stamps(),
        sa.CheckConstraint(
            "(contact_id IS NULL) <> (deal_id IS NULL)", name="ck_activities_one_link"
        ),
    )
    op.create_index("ix_activities_contact_id", "activities", ["contact_id"])
    op.create_index("ix_activities_deal_id", "activities", ["deal_id"])
    op.create_index("ix_activities_date", "activities", ["date"])
    op.create_index("ix_activities_follow_up", "activities", ["follow_up_date", "done"])


def _close_to_the_public() -> None:
    """Supabase's publishable key is public. With row level security and no policies it reads
    nothing, even if the Data API is turned on. SQLAlchemy has no way to write this but SQL."""
    if op.get_context().dialect.name != "postgresql":
        return
    for table in ("organizations", "contacts", "deals", "activities", "alembic_version"):
        op.execute(f"ALTER TABLE {table} ENABLE ROW LEVEL SECURITY")


def upgrade() -> None:
    _organizations()
    _contacts()
    _deals()
    _activities()
    _close_to_the_public()
