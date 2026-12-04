import json
import os

from backend.core import settings
from backend.main import create_app


def test_committed_openapi_matches_the_backend():
    os.environ.pop("ACCOUNTABLE_E2E", None)
    committed = json.loads(
        (settings.ROOT / "frontend" / "src" / "api" / "openapi.json").read_text(encoding="utf-8")
    )
    current = json.loads(json.dumps(create_app().openapi()))
    assert committed == current, "openapi.json is out of date. Run `npm run types`."
