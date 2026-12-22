"""Response times at the --large size (1,000 organizations, 5,000 contacts, 2,000 deals,
20,000 activities)."""

import shutil
import time

import pytest
from sqlalchemy import func, select

from backend import seed
from backend.core import db
from backend.core.today import utc_today
from backend.crm.tables import activities, contacts, deals, organizations
from backend.main import create_app
from backend.tests.conftest import signed_in_client, timed_on_sqlite

pytestmark = timed_on_sqlite


@pytest.fixture(scope="module")
def big(tmp_path_factory, migrated_file):
    path = tmp_path_factory.mktemp("perf") / "large.db"
    shutil.copyfile(migrated_file, path)
    mp = pytest.MonkeyPatch()
    mp.setenv("ACCOUNTABLE_DB", str(path))
    mp.delenv("ACCOUNTABLE_E2E", raising=False)
    today = utc_today()
    with signed_in_client(create_app(seed_on_start=False)) as c:
        c.headers["X-Client-Date"] = today.isoformat()
        with db.transaction() as conn:
            seed.seed_large(conn, today)
        yield c
    mp.undo()


def timed(client, method, url, **kwargs):
    start = time.perf_counter()
    r = getattr(client, method)(url, **kwargs)
    elapsed = time.perf_counter() - start
    assert r.status_code == 200, r.text
    return elapsed, r


def test_large_sizes(big):
    with db.transaction() as conn:

        def n(t):
            return conn.execute(select(func.count()).select_from(t)).scalar_one()

        assert n(organizations) >= 1000 and n(contacts) >= 5000 and n(deals) >= 2000
        assert n(activities) >= 20000


@pytest.mark.parametrize(
    "url,rows", [("/api/organizations", 1000), ("/api/contacts", 5000), ("/api/deals", 2000)]
)
def test_lists_load_under_a_second(big, url, rows):
    elapsed, r = timed(big, "get", url)
    assert len(r.json()) >= rows
    assert elapsed < 1.0, f"{url} took {elapsed:.2f}s"


def test_timelines_first_page_under_500ms(big):
    with db.transaction() as conn:
        busiest_contact = conn.execute(
            select(activities.c.contact_id)
            .where(activities.c.contact_id.is_not(None))
            .group_by(activities.c.contact_id)
            .order_by(func.count().desc())
            .limit(1)
        ).scalar_one()
        busiest_org = conn.execute(
            select(contacts.c.organization_id)
            .where(contacts.c.organization_id.is_not(None))
            .group_by(contacts.c.organization_id)
            .order_by(func.count().desc())
            .limit(1)
        ).scalar_one()
    for url in (
        f"/api/contacts/{busiest_contact}/timeline",
        f"/api/organizations/{busiest_org}/timeline",
    ):
        elapsed, r = timed(big, "get", url)
        assert r.json()["items"]
        assert elapsed < 0.5, f"{url} took {elapsed:.2f}s"


def test_dashboard_under_a_second(big):
    elapsed, r = timed(big, "get", "/api/dashboard")
    assert r.json()["headline"]["open_count"] > 0
    assert elapsed < 1.0, f"dashboard took {elapsed:.2f}s"


def test_pipeline_board_under_a_second(big):
    elapsed, _ = timed(big, "get", "/api/pipeline")
    assert elapsed < 1.0


def test_a_search_that_matches_every_contact_under_500ms(big):
    elapsed, r = timed(big, "get", "/api/search?q=contact")
    assert len(r.json()["contacts"]) == 5
    assert elapsed < 0.5, f"search took {elapsed:.2f}s"


def test_a_move_under_200ms(big):
    with db.transaction() as conn:
        deal_id = conn.execute(
            select(deals.c.id).where(deals.c.stage == "qualified").limit(1)
        ).scalar_one()
        target = conn.execute(
            select(deals.c.id).where(deals.c.stage == "proposal").limit(1)
        ).scalar_one()
    start = time.perf_counter()
    r = big.post(f"/api/deals/{deal_id}/move", json={"stage": "proposal", "before_id": target})
    elapsed = time.perf_counter() - start
    assert r.status_code == 200, r.text
    assert elapsed < 0.2, f"move took {elapsed:.3f}s"
