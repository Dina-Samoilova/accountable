import builtins

import pytest

from backend import seed
from backend.core import db
from backend.tests.conftest import make_org


def answer(monkeypatch, reply):
    def respond(prompt=""):
        if reply is None:
            raise EOFError  # nobody there to answer
        return reply

    monkeypatch.setattr(builtins, "input", respond)


def names(client) -> list[str]:
    return [o["name"] for o in client.get("/api/organizations").json()]


def test_wipe_replaces_everything_with_the_sample_data(client, monkeypatch, capsys):
    make_org(client, "Zed Corp")
    answer(monkeypatch, "wipe")
    seed.main([])
    db.init_engine()  # the command closes its connection, which this process shares
    found = names(client)
    assert len(found) == 10 and "Zed Corp" not in found
    assert "10 organizations, 25 contacts, 30 deals" in capsys.readouterr().out


@pytest.mark.parametrize("reply", ["", "y", "yes", "WIPE", "wipe it", None])
def test_anything_else_changes_nothing(client, monkeypatch, capsys, reply):
    make_org(client, "Zed Corp")
    answer(monkeypatch, reply)
    seed.main([])
    assert names(client) == ["Zed Corp"]
    assert "Nothing was changed" in capsys.readouterr().out


def test_it_names_the_database_and_host_and_never_the_password(monkeypatch, capsys):
    monkeypatch.delenv("ACCOUNTABLE_DB", raising=False)
    monkeypatch.setenv(
        "DATABASE_URL", "postgresql://someone:secret-word@db.example.com:5432/customers"
    )
    answer(monkeypatch, "no")
    seed.main([])
    shown = capsys.readouterr().out
    assert "customers on db.example.com" in shown
    assert "Everyone's records" in shown
    assert "secret-word" not in shown


def test_large_is_passed_on(database, monkeypatch):
    asked = []
    monkeypatch.setattr(seed, "seed_large", lambda conn, today: asked.append(today))
    answer(monkeypatch, "wipe")
    seed.main(["--large"])
    assert len(asked) == 1
