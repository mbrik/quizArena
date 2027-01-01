import hashlib
import secrets
from datetime import datetime

from sqlalchemy import func, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.security import hash_password
from app.models.enums import UserRole
from app.models.invitation_code import InvitationCode
from app.models.user import User
from app.schemas.auth import RegistrationRequest


class RegistrationError(Exception):
    def __init__(self, status_code: int, code: str) -> None:
        self.status_code = status_code
        self.code = code
        super().__init__(code)


def hash_invitation_code(code: str) -> str:
    return hashlib.sha256(code.encode("utf-8")).hexdigest()


def create_invitation_code(db: Session, expires_at: datetime) -> str:
    code = secrets.token_urlsafe(32)
    invitation = InvitationCode(
        code_hash=hash_invitation_code(code),
        expires_at=expires_at,
    )
    db.add(invitation)
    db.commit()
    return code


def register_user(db: Session, request: RegistrationRequest) -> User:
    email = str(request.email)
    try:
        with db.begin():
            existing_user = db.scalar(select(User.id).where(User.email == email))
            if existing_user is not None:
                raise RegistrationError(409, "EMAIL_ALREADY_EXISTS")

            user = User(
                email=email,
                password_hash=hash_password(request.password),
                full_name=request.full_name,
                role=request.role,
            )
            db.add(user)
            db.flush()

            if request.role == UserRole.TEACHER:
                claimed_invitation_id = db.scalar(
                    update(InvitationCode)
                    .where(
                        InvitationCode.code_hash
                        == hash_invitation_code(request.invitation_code or ""),
                        InvitationCode.consumed_at.is_(None),
                        InvitationCode.expires_at > func.now(),
                    )
                    .values(
                        consumed_at=func.now(),
                        consumed_by_user_id=user.id,
                    )
                    .returning(InvitationCode.id)
                )
                if claimed_invitation_id is None:
                    raise RegistrationError(403, "INVALID_INVITATION_CODE")

        db.refresh(user)
        return user
    except IntegrityError as error:
        constraint_name = getattr(
            getattr(error.orig, "diag", None), "constraint_name", ""
        )
        message = str(error.orig)
        if (
            constraint_name
            in {
                "users_email_key",
                "uq_users_email_lower",
            }
            or "users.email" in message
            or "uq_users_email_lower" in message
        ):
            raise RegistrationError(409, "EMAIL_ALREADY_EXISTS") from error
        raise
