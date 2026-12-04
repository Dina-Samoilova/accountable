"""Settings read from the environment. Read at call time so tests can change them."""

import os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
DEFAULT_DB = ROOT / "data" / "accountable.db"


def db_path() -> Path:
    return Path(os.environ.get("ACCOUNTABLE_DB") or DEFAULT_DB)


def e2e_enabled() -> bool:
    return os.environ.get("ACCOUNTABLE_E2E") == "1"
