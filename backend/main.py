"""FastAPI app: routers, error handlers, startup migrations and sample data, health."""

import argparse
import json
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import APIRouter, Depends, FastAPI

from backend import seed as seed_mod
from backend.core import auth, db, settings
from backend.core.errors import NotFound, register_handlers
from backend.core.frontend import DIST, frontend_router
from backend.core.today import utc_today
from backend.crm import (
    activities,
    contacts,
    dashboard,
    deals,
    organizations,
    pipeline,
    search,
    timeline,
)

MODULES = (
    auth,
    organizations,
    contacts,
    deals,
    activities,
    timeline,
    pipeline,
    dashboard,
    search,
)


def _open_routes() -> APIRouter:
    """The only routes that answer someone who isn't signed in."""
    router = APIRouter(prefix="/api")

    @router.get("/health")
    def health():
        return {"status": "ok"}

    router.include_router(auth.open_router)
    return router


def _signed_in_routes() -> APIRouter:
    """The token is checked here, for every route at once, so a new route starts out closed."""
    router = APIRouter(prefix="/api", dependencies=[Depends(auth.signed_in)])
    for module in MODULES:
        router.include_router(module.router)

    @router.api_route(
        "/{path:path}",
        methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
        include_in_schema=False,
    )
    def unknown_address(path: str):
        raise NotFound()

    return router


def create_app(seed_on_start: bool = True, dist: Path = DIST) -> FastAPI:
    @asynccontextmanager
    async def lifespan(_: FastAPI):
        settings.supabase()  # a missing setting stops the start, not the first request
        db.init_engine()
        db.prepare((lambda conn: seed_mod.seed(conn, utc_today())) if seed_on_start else None)
        yield
        db.dispose_engine()

    # FastAPI's own pages of documentation would be open to everyone
    app = FastAPI(
        title="Accountable", lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None
    )
    register_handlers(app)
    app.include_router(_open_routes())
    if settings.e2e_enabled():
        from backend.testing import testing_router

        app.include_router(testing_router())
    app.include_router(_signed_in_routes())
    app.include_router(frontend_router(dist))
    return app


app = create_app()


def write_openapi(path: str) -> None:
    schema = app.openapi()
    target = Path(path)
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(json.dumps(schema, indent=2, sort_keys=True) + "\n", encoding="utf-8")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--openapi", metavar="PATH", required=True)
    write_openapi(parser.parse_args().openapi)
