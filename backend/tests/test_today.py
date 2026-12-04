from datetime import date

from backend.core.today import get_today, parse_client_date, utc_today
from backend.tests.conftest import make_deal, make_org


def test_valid_header_sets_today():
    assert get_today("2026-12-04") == date(2026, 12, 4)


def test_missing_or_malformed_header_falls_back_to_utc():
    assert get_today(None) == utc_today()
    for bad in ("", "yesterday", "2026-13-40", "12/04/2026", "20261204"):
        assert get_today(bad) == utc_today()
    assert parse_client_date("2026-02-30") is None


def test_deal_closing_on_header_date_is_not_late(client):
    org = make_org(client)
    make_deal(client, org, name="Today", close_date="2026-06-15")
    make_deal(client, org, name="Yesterday", close_date="2026-06-14")
    deals = {d["name"]: d for d in client.get("/api/deals").json()}
    assert deals["Today"]["late"] is False
    assert deals["Yesterday"]["late"] is True


def test_header_changes_what_late_means(client):
    org = make_org(client)
    make_deal(client, org, name="D", close_date="2026-06-15")
    assert (
        client.get("/api/deals", headers={"X-Client-Date": "2026-06-16"}).json()[0]["late"] is True
    )
    assert (
        client.get("/api/deals", headers={"X-Client-Date": "2026-06-15"}).json()[0]["late"] is False
    )


def test_closed_deals_are_never_late(client):
    org = make_org(client)
    make_deal(client, org, stage="won", close_date="2020-01-01")
    assert client.get("/api/deals").json()[0]["late"] is False
