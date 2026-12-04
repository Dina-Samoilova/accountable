"""Errors the API turns into 422, 409, 404 and 403 responses."""

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse


class RuleError(Exception):
    def __init__(self, errors: dict[str, str]):
        super().__init__(errors)
        self.errors = errors


class DuplicateError(Exception):
    def __init__(self, id: int, name: str, message: str):
        super().__init__(message)
        self.id = id
        self.name = name
        self.message = message


class NotFound(Exception):
    def __init__(self, message: str = "Not found"):
        super().__init__(message)
        self.message = message


class ReadOnly(Exception):
    def __init__(self, message: str = "Automatic entries can't be changed"):
        super().__init__(message)
        self.message = message


def register_handlers(app: FastAPI) -> None:
    @app.exception_handler(OverflowError)
    async def _overflow(_: Request, exc: OverflowError):
        # An id in the URL too big for SQLite can't match any record.
        if "SQLite INTEGER" in str(exc):
            return JSONResponse({"message": "Not found"}, status_code=404)
        raise exc

    @app.exception_handler(RuleError)
    async def _rule(_: Request, exc: RuleError):
        return JSONResponse({"errors": exc.errors}, status_code=422)

    @app.exception_handler(DuplicateError)
    async def _dup(_: Request, exc: DuplicateError):
        return JSONResponse(
            {"id": exc.id, "name": exc.name, "message": exc.message}, status_code=409
        )

    @app.exception_handler(NotFound)
    async def _nf(_: Request, exc: NotFound):
        return JSONResponse({"message": exc.message}, status_code=404)

    @app.exception_handler(ReadOnly)
    async def _ro(_: Request, exc: ReadOnly):
        return JSONResponse({"message": exc.message}, status_code=403)

    @app.exception_handler(RequestValidationError)
    async def _val(_: Request, exc: RequestValidationError):
        errors: dict[str, str] = {}
        for err in exc.errors():
            loc = [p for p in err["loc"] if p not in ("body", "query", "path")]
            field = str(loc[-1]) if loc else "request"
            if err["type"] in ("int_parsing", "int_from_float", "int_type"):
                errors[field] = "Enter a whole number"
            elif err["type"] == "missing":
                errors[field] = "This is required"
            else:
                errors[field] = "Check this value"
        return JSONResponse({"errors": errors}, status_code=422)
