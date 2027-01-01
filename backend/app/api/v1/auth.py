# Authentication endpoints

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import get_settings
from app.core.rate_limit import registration_rate_limiter
from app.core.security import create_access_token, verify_password
from app.db.session import get_db
from app.models.user import User
from app.schemas.auth import (
    LoginRequest,
    LoginResponse,
    RegistrationRequest,
    UserResponse,
)
from app.services.auth import RegistrationError, register_user

router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.post(
    "/register",
    response_model=UserResponse,
    status_code=status.HTTP_201_CREATED,
)
def register(
    request: Request,
    registration: RegistrationRequest,
    db: Annotated[Session, Depends(get_db)],
) -> UserResponse:
    settings = get_settings()
    client_host = request.client.host if request.client else "unknown"
    retry_after = registration_rate_limiter.check(
        client_host,
        limit=settings.registration_rate_limit_requests,
        window_seconds=settings.registration_rate_limit_window_seconds,
    )
    if retry_after is not None:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail={"code": "TOO_MANY_REQUESTS"},
            headers={"Retry-After": str(retry_after)},
        )

    try:
        user = register_user(db, registration)
    except RegistrationError as error:
        raise HTTPException(
            status_code=error.status_code,
            detail={"code": error.code},
        ) from error

    return UserResponse.model_validate(user)


@router.post("/login", response_model=LoginResponse)
def login(
    credentials: LoginRequest,
    db: Annotated[Session, Depends(get_db)],
) -> LoginResponse:
    # Authenticate a user and return an access token.

    user = db.scalar(select(User).where(User.email == str(credentials.email).lower()))

    if user is None or not verify_password(
        credentials.password,
        user.password_hash,
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )

    token = create_access_token(str(user.id))

    return LoginResponse(
        access_token=token,
        user=UserResponse.model_validate(user),
    )
