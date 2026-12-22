"""Who is signed in: checking the Supabase token, and the names shown for people."""

import re
from functools import lru_cache

import jwt
from fastapi import APIRouter, Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from backend.core import settings
from backend.core.errors import NotSignedIn, SignInUnavailable
from backend.core.schemas import Config, Me

# Public-key kinds only. A shared-secret kind here would let anyone sign with the public key.
ALGORITHMS = ["ES256", "RS256", "EdDSA"]
AUDIENCE = "authenticated"
KEYS_KEPT_SECONDS = 600
KEYS_TIMEOUT_SECONDS = 5
CLOCK_DIFFERENCE_SECONDS = 10  # allowed between this computer's clock and Supabase's

SAMPLE_DATA = "Sample data"

open_router = APIRouter()
router = APIRouter()


# ---- Names ----


def _words(email: str) -> list[str]:
    return [w for w in re.split(r"[._-]+", email.split("@")[0]) if w]


@lru_cache(maxsize=1024)
def person_name(email: str | None) -> str:
    """ "Jane Smith" for jane.smith@acme.com. No email means the sample data."""
    if email is None:
        return SAMPLE_DATA
    return " ".join(w[0].upper() + w[1:] for w in _words(email)) or email


def initials(email: str) -> str:
    words = _words(email) or [email]
    ends = words if len(words) == 1 else [words[0], words[-1]]
    return "".join(w[0].upper() for w in ends)


def person(email: str | None) -> dict:
    return {"name": person_name(email), "email": email}


def stamps(record) -> dict:
    """Who added and last changed a record, and when, the way every answer shows it."""
    return {
        "created_at": record["created_at"],
        "updated_at": record["updated_at"],
        "created_by": person(record["created_by"]),
        "updated_by": person(record["updated_by"]),
    }


# ---- The token ----


@lru_cache(maxsize=4)
def _public_keys(supabase_url: str) -> jwt.PyJWKClient:
    return jwt.PyJWKClient(
        f"{supabase_url}/auth/v1/.well-known/jwks.json",
        lifespan=KEYS_KEPT_SECONDS,
        timeout=KEYS_TIMEOUT_SECONDS,
    )


def forget_public_keys() -> None:
    _public_keys.cache_clear()


def _signing_key(token: str, supabase_url: str) -> jwt.PyJWK:
    try:
        return _public_keys(supabase_url).get_signing_key_from_jwt(token)
    except (jwt.PyJWKClientConnectionError, jwt.PyJWKSetError, OSError) as error:
        raise SignInUnavailable() from error
    except jwt.PyJWTError as error:
        raise NotSignedIn() from error
    except ValueError as error:  # the answer wasn't JSON
        raise SignInUnavailable() from error


def email_from_token(token: str) -> str:
    """The email of the person the token was made for, once everything about it checks out."""
    supabase_url = settings.supabase().url
    key = _signing_key(token, supabase_url)
    try:
        claims = jwt.decode(
            token,
            key,
            algorithms=ALGORITHMS,
            audience=AUDIENCE,
            issuer=f"{supabase_url}/auth/v1",
            leeway=CLOCK_DIFFERENCE_SECONDS,
            options={"require": ["exp", "iss", "aud"]},
        )
    except jwt.PyJWTError as error:
        raise NotSignedIn() from error
    email = claims.get("email")
    if not isinstance(email, str) or not email.strip():
        raise NotSignedIn()
    return email.strip()


_bearer = HTTPBearer(auto_error=False)


def signed_in(credentials: HTTPAuthorizationCredentials | None = Depends(_bearer)) -> str:
    """The signed-in person's email. A route that takes this refuses everyone else."""
    if credentials is None:
        raise NotSignedIn()
    return email_from_token(credentials.credentials)


# ---- Routes ----


@open_router.get("/config", response_model=Config)
def config_route():
    """What the browser needs to sign in. Open to everyone, so nothing secret goes in here."""
    supabase = settings.supabase()
    return {"supabase_url": supabase.url, "supabase_publishable_key": supabase.publishable_key}


@router.get("/me", response_model=Me)
def me_route(by: str = Depends(signed_in)):
    return {**person(by), "initials": initials(by)}
