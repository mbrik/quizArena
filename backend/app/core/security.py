# Password hashing and JWT token utilities.

from datetime import UTC, datetime, timedelta

import jwt
from pwdlib import PasswordHash

from app.config import get_settings

password_hash = PasswordHash.recommended()


def hash_password(password: str) -> str:
    # Hash a plaintext password using Argon2.
    return password_hash.hash(password)


def verify_password(password: str, hashed_password: str) -> bool:
    # Verify a password against its stored hash.
    return password_hash.verify(password, hashed_password)


def create_access_token(subject: str) -> str:
    # Create a signed JWT access token.
    settings = get_settings()

    expires_at = datetime.now(UTC) + timedelta(
        minutes=settings.jwt_access_token_expire_minutes
    )

    payload = {
        "sub": subject,
        "exp": expires_at,
    }

    return jwt.encode(
        payload,
        settings.jwt_secret_key,
        algorithm="HS256",
    )


def decode_access_token(token: str) -> dict:
    # Decode and validate a JWT access token.
    settings = get_settings()

    payload = jwt.decode(
        token,
        settings.jwt_secret_key,
        algorithms=["HS256"],
    )

    if not isinstance(payload.get("sub"), str):
        raise jwt.InvalidTokenError("Token subject is missing")

    return payload
