"""Serves the built frontend, so one server can answer for the whole app."""

from pathlib import Path

from fastapi import APIRouter
from fastapi.responses import FileResponse

from backend.core import settings
from backend.core.errors import NotFound

DIST = settings.ROOT / "frontend" / "dist"

# File names in assets/ change with their content. index.html doesn't, and it names the others.
KEEP = {"Cache-Control": "public, max-age=31536000, immutable"}
CHECK_FIRST = {"Cache-Control": "no-cache"}


def frontend_router(dist: Path) -> APIRouter:
    router = APIRouter()
    # Listed once, so an address can only ever name one of these files
    files = {p.relative_to(dist).as_posix(): p for p in dist.rglob("*") if p.is_file()}

    @router.get("/{path:path}", include_in_schema=False)
    def page_or_file(path: str):
        if path in files:
            return FileResponse(
                files[path], headers=KEEP if path.startswith("assets/") else CHECK_FIRST
            )
        if "index.html" not in files:
            raise NotFound("The frontend isn't built. Run `npm run build`.")
        return FileResponse(files["index.html"], headers=CHECK_FIRST)

    return router
