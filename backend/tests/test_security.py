# Tests for password hashing and JWT utilities.

import jwt

from app.core.security import (
    create_access_token,
    decode_access_token,
    hash_password,
    verify_password,
)


def test_password_hash_and_verification() -> None:
    password = "QuizArena-test-password"

    hashed = hash_password(password)

    assert hashed != password
    assert verify_password(password, hashed)
    assert not verify_password("wrong-password", hashed)


def test_create_and_decode_access_token() -> None:
    token = create_access_token("test-user-id")

    payload = decode_access_token(token)

    assert payload["sub"] == "test-user-id"
    assert "exp" in payload


def test_invalid_access_token_is_rejected() -> None:
    try:
        decode_access_token("invalid-token")
    except jwt.InvalidTokenError:
        pass
    else:
        raise AssertionError("Invalid token should have been rejected")
