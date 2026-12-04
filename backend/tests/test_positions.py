from sqlalchemy import select

from backend.core import db
from backend.crm import deals as deals_mod
from backend.crm.tables import deals
from backend.tests.conftest import make_deal, make_org


def column(client, stage):
    board = client.get("/api/pipeline").json()
    return next(c for c in board["columns"] if c["stage"] == stage)["cards"]


def names(client, stage):
    return [c["name"] for c in column(client, stage)]


def move(client, deal, stage, before=None, after=None):
    body = {"stage": stage, "before_id": before["id"] if before else None, "after_id": after["id"] if after else None}
    r = client.post(f"/api/deals/{deal['id']}/move", json=body)
    assert r.status_code == 200, r.text
    return r.json()


def test_position_between_helpers():
    assert deals_mod.position_between(1.0, 2.0) == 1.5
    assert deals_mod.position_between(None, 4.0) == 3.0
    assert deals_mod.position_between(4.0, None) == 5.0
    assert deals_mod.position_between(None, None) == 1.0


def setup_column(client):
    org = make_org(client)
    # Created in this order, so the column reads D, C, B, A from the top.
    return [make_deal(client, org, name=n, stage="qualified") for n in "ABCD"], org


def test_midpoint_between_two_cards(client):
    (a, b, c, d), org = setup_column(client)
    x = make_deal(client, org, name="X", stage="new")
    moved = move(client, x, "qualified", before=c, after=b)   # between C and B
    assert names(client, "qualified") == ["D", "C", "X", "B", "A"]
    assert moved["position"] == (c["position"] + b["position"]) / 2


def test_top_and_bottom_of_a_column(client):
    (a, b, c, d), org = setup_column(client)
    x = make_deal(client, org, name="X", stage="new")
    y = make_deal(client, org, name="Y", stage="new")
    move(client, x, "qualified", before=None, after=d)    # above D
    move(client, y, "qualified", before=a, after=None)    # below A
    assert names(client, "qualified") == ["X", "D", "C", "B", "A", "Y"]


def test_moving_inside_the_same_column(client):
    (a, b, c, d), _ = setup_column(client)
    move(client, d, "qualified", before=b, after=a)   # D goes between B and A
    assert names(client, "qualified") == ["C", "B", "D", "A"]


def test_dropping_into_an_empty_column(client):
    org = make_org(client)
    x = make_deal(client, org, name="X", stage="new")
    moved = move(client, x, "proposal")
    assert moved["position"] == 1.0


def test_renumbers_after_60_drops_in_one_gap_and_keeps_order(client):
    org = make_org(client)
    make_deal(client, org, name="Top", stage="qualified")
    make_deal(client, org, name="Bottom", stage="qualified")
    # bottom was created last so it is above `top`; define upper/lower from the board
    upper, lower = column(client, "qualified")[0], column(client, "qualified")[1]
    movers = [make_deal(client, org, name=f"M{i:02d}", stage="new") for i in range(60)]
    dropped, below = [], lower
    for m in movers:
        move(client, m, "qualified", before=upper, after=below)  # right below `upper`, above the last drop
        below = m
        dropped.append(m["name"])
    expected = [upper["name"]] + list(reversed(dropped)) + [lower["name"]]
    assert names(client, "qualified") == expected
    positions = [c["position"] for c in column(client, "qualified")]
    assert positions == sorted(positions)
    assert len(set(positions)) == len(positions)
    assert min(b - a for a, b in zip(positions, positions[1:])) > 0


def test_a_neighbour_from_another_column_is_refused(client):
    org = make_org(client)
    a = make_deal(client, org, name="A", stage="qualified")
    x = make_deal(client, org, name="X", stage="new")
    r = client.post(f"/api/deals/{x['id']}/move", json={"stage": "proposal", "before_id": a["id"]})
    assert r.status_code == 422
