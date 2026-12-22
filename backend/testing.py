"""For the end-to-end tests and ui-check only, loaded with ACCOUNTABLE_E2E=1: resetting the data,
and a stand-in for Supabase Auth with two made-up people. The app checks the stand-in's tokens
with the same code as real ones."""

import json
import time
import uuid

import jwt
from cryptography.hazmat.primitives.asymmetric import ec
from fastapi import APIRouter, Response
from fastapi.responses import JSONResponse
from jwt.algorithms import ECAlgorithm
from pydantic import BaseModel

from backend import seed
from backend.core import settings
from backend.core.auth import AUDIENCE

PASSWORD = "made-up-password"
PEOPLE = ("jane.smith@example.com", "sam.lee@example.com")
TOKEN_SECONDS = 3600


class SignInBody(BaseModel):
    email: str | None = None
    password: str | None = None
    refresh_token: str | None = None


class StandIn:
    """Signs tokens with a key made when it starts."""

    def __init__(self) -> None:
        self._key = ec.generate_private_key(ec.SECP256R1())
        self._key_id = str(uuid.uuid4())
        self._sessions: dict[str, str] = {}  # refresh token -> email

    def public_keys(self) -> dict:
        jwk = json.loads(ECAlgorithm.to_jwk(self._key.public_key()))
        return {"keys": [{**jwk, "kid": self._key_id, "alg": "ES256", "use": "sig"}]}

    def _user(self, email: str) -> dict:
        return {
            "id": str(uuid.uuid5(uuid.NAMESPACE_DNS, email)),
            "aud": AUDIENCE,
            "role": AUDIENCE,
            "email": email,
            "app_metadata": {},
            "user_metadata": {},
            "created_at": "2026-01-01T00:00:00Z",
        }

    def session(self, email: str) -> dict:
        now = int(time.time())
        user = self._user(email)
        claims = {
            "iss": f"{settings.supabase().url}/auth/v1",
            "sub": user["id"],
            "aud": AUDIENCE,
            "email": email,
            "iat": now,
            "exp": now + TOKEN_SECONDS,
        }
        refresh_token = uuid.uuid4().hex
        self._sessions[refresh_token] = email
        return {
            "access_token": jwt.encode(
                claims, self._key, algorithm="ES256", headers={"kid": self._key_id}
            ),
            "token_type": "bearer",
            "expires_in": TOKEN_SECONDS,
            "expires_at": now + TOKEN_SECONDS,
            "refresh_token": refresh_token,
            "user": user,
        }

    def sign_in(self, grant_type: str, body: SignInBody) -> dict | None:
        if grant_type == "refresh_token":
            email = self._sessions.get(body.refresh_token or "")
            return self.session(email) if email else None
        if body.email in PEOPLE and body.password == PASSWORD:
            return self.session(body.email)
        return None


def testing_router() -> APIRouter:
    router = APIRouter(prefix="/api/_test", include_in_schema=False)
    stand_in = StandIn()

    @router.post("/reset")
    def reset():
        seed.reset()
        return {"status": "reset"}

    @router.get("/supabase/auth/v1/.well-known/jwks.json")
    def keys():
        return stand_in.public_keys()

    @router.post("/supabase/auth/v1/token")
    def token(grant_type: str, body: SignInBody):
        session = stand_in.sign_in(grant_type, body)
        if session is None:
            refusal = {
                "code": 400,
                "error_code": "invalid_credentials",
                "msg": "Invalid login credentials",
            }
            return JSONResponse(refusal, status_code=400)
        return session

    @router.post("/supabase/auth/v1/logout", status_code=204)
    def sign_out():
        return Response(status_code=204)

    return router
