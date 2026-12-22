from backend.tests.conftest import add_deals, make_deal, make_org


def board(client, **params):
    r = client.get("/api/pipeline", params=params)
    assert r.status_code == 200, r.text
    return r.json()


def col(data, stage):
    return next(c for c in data["columns"] if c["stage"] == stage)


def test_six_columns_in_stage_order(client):
    assert [c["stage"] for c in board(client)["columns"]] == [
        "new",
        "qualified",
        "proposal",
        "negotiation",
        "won",
        "lost",
    ]


def test_won_and_lost_show_90_days_by_default_and_all_on_request(client):
    org = make_org(client)
    make_deal(client, org, name="W recent", stage="won", close_date="2026-06-05")
    make_deal(
        client, org, name="W edge", stage="won", close_date="2026-03-17"
    )  # exactly 90 days back
    make_deal(client, org, name="W old", stage="won", close_date="2025-10-01")
    make_deal(client, org, name="L old", stage="lost", close_date="2025-01-01")
    default = board(client)
    assert {c["name"] for c in col(default, "won")["cards"]} == {"W recent", "W edge"}
    assert col(default, "won")["hidden_count"] == 1
    assert col(default, "lost")["cards"] == []
    everything = board(client, closed_days="all")
    assert len(col(everything, "won")["cards"]) == 3
    assert len(col(everything, "lost")["cards"]) == 1
    assert col(everything, "won")["hidden_count"] == 0


def test_column_totals_count_every_closed_deal(client):
    org = make_org(client)
    make_deal(client, org, stage="won", value=1000, close_date="2026-06-05")
    make_deal(client, org, stage="won", value=2000, close_date="2024-01-01")
    make_deal(client, org, stage="lost", value=500, close_date="2024-01-01")
    data = board(client)
    won, lost = col(data, "won"), col(data, "lost")
    assert (won["count"], won["total"]) == (2, 3000)
    assert len(won["cards"]) == 1
    assert (lost["count"], lost["total"]) == (1, 500)


def test_board_totals_leave_out_won_and_lost(client):
    org = make_org(client)
    make_deal(client, org, stage="new", value=1000)  # 5%
    make_deal(client, org, stage="negotiation", value=2000, close_date="2026-06-01")  # 70%, late
    make_deal(client, org, stage="won", value=99999, close_date="2026-06-05")
    make_deal(client, org, stage="lost", value=88888, close_date="2026-06-05")
    data = board(client)
    assert data["open_value"] == 3000
    assert data["open_count"] == 2
    assert data["late_count"] == 1
    assert data["expected_revenue"] == 1450  # (1000*5 + 2000*70) / 100


def test_expected_revenue_per_column(client):
    org = make_org(client)
    make_deal(client, org, stage="qualified", value=1000)  # 20% -> 200
    make_deal(client, org, stage="qualified", value=2500, probability=10)  # 10% -> 250
    make_deal(client, org, stage="proposal", value=333)  # 50% -> 166.5 -> 167
    data = board(client)
    assert col(data, "qualified")["expected"] == 450
    assert col(data, "proposal")["expected"] == 167
    assert col(data, "new")["expected"] == 0


def test_cards_are_ordered_by_position_and_carry_names_and_late(client):
    org = make_org(client, "Acme")
    make_deal(client, org, name="A", stage="new", close_date="2026-06-01")
    make_deal(client, org, name="B", stage="new")
    cards = col(board(client), "new")["cards"]
    assert [c["name"] for c in cards] == ["B", "A"]
    assert cards[1]["late"] is True and cards[1]["organization_name"] == "Acme"


def test_bad_closed_days_is_422(client):
    assert client.get("/api/pipeline", params={"closed_days": "abc"}).status_code == 422


def test_totals_stay_exact_above_the_32_bit_limit(client):
    org = make_org(client)
    add_deals(org, [f"Big {i}" for i in range(40)], stage="proposal", value=99_999_999)
    board = client.get("/api/pipeline").json()
    column = next(c for c in board["columns"] if c["stage"] == "proposal")
    assert column["total"] == board["open_value"] == 40 * 99_999_999
    assert column["expected"] == board["expected_revenue"] == 1_999_999_980
