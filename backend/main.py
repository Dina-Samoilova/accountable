"""FastAPI app: routers, error handlers, startup seeding, health, and the test reset route."""

import argparse
import json
import os
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI

from backend import seed as seed_mod
from backend.core import db, settings
from backend.core.errors import register_handlers
from backend.core.today import utc_today
from backend.crm import (
    activities,
    contacts,
    dashboard,
    deals,
    organizations,
    pipeline,
    timeline,
)  # noqa: F401  (tables registers the CRM tables on the shared metadata)


def create_app(seed_on_start: bool = True) -> FastAPI:
    @asynccontextmanager
    async def lifespan(_: FastAPI):
        db.init_engine()
        db.create_all()
        if seed_on_start:
            with db.transaction() as conn:
                if seed_mod.is_empty(conn):
                    seed_mod.seed(conn, utc_today())
        yield
        db.dispose_engine()

    app = FastAPI(title="Accountable", lifespan=lifespan)
    register_handlers(app)

    @app.get("/api/health")
    def health():
        return {"status": "ok"}

    for module in (organizations, contacts, deals, activities, timeline, pipeline, dashboard):
        app.include_router(module.router, prefix="/api")

    if settings.e2e_enabled():

        @app.post("/api/_test/reset", include_in_schema=False)
        def reset():
            seed_mod.reset()
            return {"status": "reset"}

    return app


app = create_app()


def write_openapi(path: str) -> None:
    os.environ.pop("ACCOUNTABLE_E2E", None)
    schema = create_app().openapi()
    target = Path(path)
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(json.dumps(schema, indent=2, sort_keys=True) + "\n", encoding="utf-8")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--openapi", metavar="PATH", required=True)
    write_openapi(parser.parse_args().openapi)
