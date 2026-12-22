"""What only Postgres can show. Runs with `npm run test:postgres`, which CI does on every push."""

import threading
from datetime import date

import pytest
from sqlalchemy import func, select, text

from backend import seed
from backend.core import db
from backend.crm import deals as deals_mod
from backend.crm.tables import deals, organizations
from backend.tests.conftest import JANE, add_deals, make_org, postgres_only

pytestmark = postgres_only


def run_together(*jobs) -> None:
    """Start every job at the same moment, each on its own connection, and pass on any failure."""
    barrier = threading.Barrier(len(jobs))
    failures = []

    def run(job):
        try:
            barrier.wait(timeout=10)
            job()
        except Exception as error:
            failures.append(error)

    threads = [threading.Thread(target=run, args=(job,)) for job in jobs]
    for thread in threads:
        thread.start()
    for thread in threads:
        thread.join(timeout=30)
    assert not any(thread.is_alive() for thread in threads)
    assert failures == []


def test_row_level_security_is_on_for_every_table(database):
    engine = db.init_engine()
    with engine.connect() as conn:
        found = conn.execute(
            text(
                "SELECT relname, relrowsecurity FROM pg_class"
                " WHERE relkind = 'r' AND relnamespace = 'public'::regnamespace"
            )
        ).all()
        policies = conn.execute(text("SELECT count(*) FROM pg_policies")).scalar_one()
    protected = {name: is_on for name, is_on in found}
    assert set(protected) == {t.name for t in db.metadata.sorted_tables} | {"alembic_version"}
    assert all(protected.values())
    assert policies == 0


def test_two_writes_at_once_wait_for_each_other(database):
    db.init_engine()
    first_has_lock, order = threading.Event(), []

    def first():
        with db.transaction():
            first_has_lock.set()
            waiting.wait(timeout=0.3)  # long enough for the second to get in, if it could
            order.append("first")

    def second():
        first_has_lock.wait(timeout=10)
        with db.transaction():
            order.append("second")
            waiting.set()

    waiting = threading.Event()
    run_together(first, second)
    assert order == ["first", "second"]


def test_reads_do_not_wait_for_a_write(database):
    db.init_engine()
    with db.transaction():
        with db.transaction(readonly=True) as conn:
            assert conn.execute(select(func.count()).select_from(deals)).scalar_one() == 0


def test_a_read_sees_one_moment_even_if_someone_saves_meanwhile(client):
    count = select(func.count()).select_from(organizations)
    with db.transaction(readonly=True) as conn:
        before = conn.execute(count).scalar_one()
        make_org(client)
        assert conn.execute(count).scalar_one() == before
    with db.transaction(readonly=True) as conn:
        assert conn.execute(count).scalar_one() == before + 1


def test_card_positions_stay_sound_when_two_people_drag_at_once(client):
    org = make_org(client)
    upper, lower = add_deals(org, ["Upper", "Lower"], stage="qualified")
    movers = add_deals(org, [f"M{i}" for i in range(8)])

    def drop(deal):
        with db.transaction() as conn:
            deals_mod.change_stage(
                conn, deal["id"], "qualified", None, None, None, date(2026, 6, 15), JANE
            )

    for pair in zip(movers[::2], movers[1::2]):
        run_together(*(lambda deal=deal: drop(deal) for deal in pair))
    column = client.get("/api/pipeline").json()["columns"][1]["cards"]
    positions = [card["position"] for card in column]
    assert len(positions) == 10
    assert len(set(positions)) == 10
    assert {upper["id"], lower["id"]} == {card["id"] for card in column[-2:]}


def test_two_copies_starting_at_once_set_up_only_once(new_database):
    db.init_engine()

    def start():
        db.prepare(lambda conn: seed.seed(conn, date(2026, 6, 15)))

    run_together(start, start)
    with db.transaction(readonly=True) as conn:
        assert conn.execute(select(func.count()).select_from(organizations)).scalar_one() == 10
        assert conn.execute(select(func.count()).select_from(deals)).scalar_one() == 30


@pytest.mark.parametrize("name", ["Ac\x00me", "\x00Acme"])
def test_a_zero_byte_is_dropped(client, name):
    assert make_org(client, name)["name"] == "Acme"
