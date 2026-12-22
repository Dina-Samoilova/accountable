"""Errors the API turns into 422, 409, 404 and 403 responses."""

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from sqlalchemy.exc import DataError

OUT_OF_RANGE = "22003"  # Postgres's code for a number too big for its column


class NotSignedIn(Exception):
    pass


class SignInUnavailable(Exception):
    """Supabase's public keys couldn't be fetched, so nobody's token can be checked."""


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


def _register_sign_in_handlers(app: FastAPI) -> None:
    @app.exception_handler(NotSignedIn)
    async def _not_signed_in(_: Request, exc: NotSignedIn):
        return JSONResponse(
            {"message": "Sign in to continue"},
            status_code=401,
            headers={"WWW-Authenticate": "Bearer"},
        )

    @app.exception_handler(SignInUnavailable)
    async def _unavailable(_: Request, exc: SignInUnavailable):
        return JSONResponse(
            {"message": "Signing in can't be checked right now. Try again."}, status_code=503
        )


def _register_too_big_handlers(app: FastAPI) -> None:
    """An id in the URL too big for the database can't match any record."""

    @app.exception_handler(OverflowError)
    async def _sqlite(_: Request, exc: OverflowError):
        if "SQLite INTEGER" in str(exc):
            return JSONResponse({"message": "Not found"}, status_code=404)
        raise exc

    @app.exception_handler(DataError)
    async def _postgres(_: Request, exc: DataError):
        if getattr(exc.orig, "sqlstate", None) == OUT_OF_RANGE:
            return JSONResponse({"message": "Not found"}, status_code=404)
        raise exc


def register_handlers(app: FastAPI) -> None:
    _register_sign_in_handlers(app)
    _register_too_big_handlers(app)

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
