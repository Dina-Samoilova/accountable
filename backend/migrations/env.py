"""Alembic's entry point. `backend.core.db.migrate` runs it in the app's own transaction."""

from alembic import context

import backend.crm.tables  # noqa: F401  (registers the CRM tables on the shared metadata)
from backend.core.db import metadata

context.configure(
    connection=context.config.attributes["connection"],
    target_metadata=metadata,
    render_as_batch=True,  # SQLite can't alter most things in place
)
with context.begin_transaction():
    context.run_migrations()
