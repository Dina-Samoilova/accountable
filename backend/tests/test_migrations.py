import shutil

import pytest
from alembic.autogenerate import compare_metadata
from alembic.migration import MigrationContext
from sqlalchemy import CheckConstraint, inspect

from backend.core import db
from backend.main import create_app
from backend.tests.conftest import signed_in_client

BROKEN = """
import sqlalchemy as sa
from alembic import op

revision = "9999"
down_revision = "0001"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table("half_done", sa.Column("id", sa.Integer(), primary_key=True))
    op.drop_table("activities")
    raise RuntimeError("this migration fails")
"""


def tables() -> set[str]:
    return set(inspect(db.get_engine()).get_table_names())


@pytest.fixture
def engine(new_database):
    return db.init_engine()


def test_the_migrations_build_the_tables_in_tables_py(engine):
    db.prepare()
    with engine.connect() as conn:
        context = MigrationContext.configure(conn, opts={"compare_type": True})
        assert compare_metadata(context, db.metadata) == []
        for table in db.metadata.sorted_tables:
            built = {c["name"] for c in inspect(conn).get_check_constraints(table.name)}
            named = {c.name for c in table.constraints if isinstance(c, CheckConstraint)}
            assert named == built


def test_running_them_twice_changes_nothing(engine):
    fills = []
    db.prepare(fills.append)
    before = tables()
    db.prepare(fills.append)
    assert tables() == before
    assert len(fills) == 1


@pytest.fixture
def broken_migration(tmp_path, monkeypatch):
    def add():
        folder = tmp_path / "migrations"
        shutil.copytree(db.MIGRATIONS, folder, ignore=shutil.ignore_patterns("__pycache__"))
        (folder / "versions" / "9999_broken.py").write_text(BROKEN, encoding="utf-8")
        monkeypatch.setattr(db, "MIGRATIONS", folder)

    return add


def test_a_failed_one_leaves_the_database_as_it_was(engine, broken_migration):
    db.prepare()
    before = tables()
    broken_migration()
    with pytest.raises(RuntimeError, match="this migration fails"):
        db.prepare()
    assert tables() == before


def test_a_failed_one_leaves_a_new_database_empty_and_stops_the_start(
    new_database, broken_migration
):
    broken_migration()
    with pytest.raises(RuntimeError, match="this migration fails"):
        with signed_in_client(create_app()):
            pass
    db.init_engine()
    assert tables() == set()


def test_failed_sample_data_leaves_a_new_database_empty(engine):
    def fail(conn):
        raise RuntimeError("no sample data")

    with pytest.raises(RuntimeError, match="no sample data"):
        db.prepare(fail)
    assert tables() == set()
