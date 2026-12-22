import pytest
from fastapi.testclient import TestClient

from backend import serve
from backend.core import db, settings
from backend.core.settings import SettingsError
from backend.main import create_app

ADDRESS = "postgresql://someone:secret-word@db.example.com:5432/postgres"
NAMES = ("DATABASE_URL", "SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY")


@pytest.fixture
def env_file(tmp_path, monkeypatch):
    """No settings in the environment, and a .env of the test's own."""
    for name in ("ACCOUNTABLE_DB", "ACCOUNTABLE_E2E", *NAMES):
        monkeypatch.delenv(name, raising=False)
    path = tmp_path / ".env"
    monkeypatch.setattr(settings, "ENV_FILE", path)
    return path


def write(path, **values):
    path.write_text("".join(f"{k}={v}\n" for k, v in values.items()), encoding="utf-8")


def start():
    with TestClient(create_app()):
        pass


ALL = {
    "DATABASE_URL": ADDRESS,
    "SUPABASE_URL": "https://p.supabase.test/",
    "SUPABASE_PUBLISHABLE_KEY": "publishable",
}


@pytest.mark.parametrize("missing", NAMES)
def test_a_missing_setting_stops_the_start_and_is_named(env_file, missing):
    write(env_file, **{k: v for k, v in ALL.items() if k != missing})
    with pytest.raises(SettingsError, match=missing):
        start()


def test_a_blank_setting_counts_as_missing(env_file):
    write(env_file, **{**ALL, "DATABASE_URL": " "})
    with pytest.raises(SettingsError, match="DATABASE_URL"):
        start()


def test_settings_come_from_the_env_file_and_the_environment_wins(env_file, monkeypatch):
    write(env_file, **ALL)
    assert settings.supabase().url == "https://p.supabase.test"
    url = settings.database_url()
    assert (url.drivername, url.host) == ("postgresql+psycopg", "db.example.com")
    monkeypatch.setenv("SUPABASE_URL", "https://other.supabase.test")
    assert settings.supabase().url == "https://other.supabase.test"


def test_a_test_database_wins_and_the_env_file_is_not_read(env_file, tmp_path, monkeypatch):
    write(env_file, **ALL)
    monkeypatch.setenv("DATABASE_URL", ADDRESS)
    monkeypatch.setenv("ACCOUNTABLE_DB", str(tmp_path / "test.db"))
    assert settings.database_url().get_backend_name() == "sqlite"
    with pytest.raises(SettingsError, match="SUPABASE_URL"):
        settings.supabase()


def test_the_test_sign_in_refuses_to_start_on_postgres(env_file, monkeypatch):
    write(env_file, **ALL)
    monkeypatch.setenv("ACCOUNTABLE_E2E", "1")
    with pytest.raises(SettingsError, match="ACCOUNTABLE_E2E"):
        start()


@pytest.mark.parametrize(
    "value",
    [
        "sqlite:///data.db",
        "mysql://a:secret-word@h/d",
        "secret-word",
        "postgresql://a:secret-word@h:port/d",
    ],
)
def test_an_address_that_is_not_postgres_is_refused_without_showing_it(value):
    with pytest.raises(SettingsError) as error:
        settings.postgres_url(value)
    assert "secret-word" not in str(error.value)
    assert error.value.__suppress_context__ or error.value.__context__ is None


@pytest.mark.parametrize(
    "address,encryption",
    [
        (ADDRESS, {"sslmode": "require"}),
        (f"{ADDRESS}?sslmode=verify-full", {}),  # what the address asks for stands
        ("postgresql://postgres@localhost/test", {}),
    ],
)
def test_few_connections_checked_before_use_and_encrypted(monkeypatch, address, encryption):
    made = {}
    monkeypatch.setattr(db, "create_engine", lambda url, **options: made.update(options))
    db.postgres_engine(settings.postgres_url(address))
    assert made["pool_size"] + made["max_overflow"] == 5
    assert made["pool_pre_ping"] is True
    assert made["connect_args"] == encryption


def test_render_names_the_port(monkeypatch):
    monkeypatch.delenv("PORT", raising=False)
    assert serve.address() == ("127.0.0.1", 8000)
    monkeypatch.setenv("PORT", "10000")
    assert serve.address() == ("0.0.0.0", 10000)


def test_npm_start_serves_the_app_at_that_address(monkeypatch):
    calls = []
    monkeypatch.setattr(serve.uvicorn, "run", lambda *a, **k: calls.append((a, k)))
    monkeypatch.setenv("PORT", "10000")
    serve.main()
    assert calls == [(("backend.main:app",), {"host": "0.0.0.0", "port": 10000})]
