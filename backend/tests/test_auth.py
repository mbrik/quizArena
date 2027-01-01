# Tests for authentication endpoints and authorization dependencies

from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime, timedelta
from typing import Annotated
from uuid import UUID

import pytest
from fastapi import Depends, FastAPI
from fastapi.testclient import TestClient
from pydantic import ValidationError
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker

from app.api.v1.auth import router as auth_router
from app.config import Settings
from app.core.dependencies import get_current_user, require_role
from app.core.rate_limit import registration_rate_limiter
from app.core.security import hash_password, verify_password
from app.db.session import Base, get_db
from app.models.enums import UserRole
from app.models.invitation_code import InvitationCode
from app.models.user import User
from app.schemas.auth import RegistrationRequest
from app.services.auth import hash_invitation_code


@pytest.fixture
def test_context(tmp_path):
    """Create an isolated database and test application."""

    engine = create_engine(
        f"sqlite:///{tmp_path / 'test.db'}",
        connect_args={"check_same_thread": False, "timeout": 15},
    )

    TestingSessionLocal = sessionmaker(
        bind=engine,
        autoflush=False,
        autocommit=False,
    )

    Base.metadata.create_all(bind=engine)

    db = TestingSessionLocal()

    teacher = User(
        email="teacher@example.com",
        password_hash=hash_password("teacher-password"),
        full_name="Test Teacher",
        role=UserRole.TEACHER,
    )
    student = User(
        email="student@example.com",
        password_hash=hash_password("student-password"),
        full_name="Test Student",
        role=UserRole.STUDENT,
    )

    db.add_all([teacher, student])
    db.commit()

    teacher_id = str(teacher.id)
    student_id = str(student.id)
    db.close()

    test_app = FastAPI()
    test_app.include_router(auth_router, prefix="/api/v1")

    def override_get_db():
        session = TestingSessionLocal()
        try:
            yield session
        finally:
            session.close()

    test_app.dependency_overrides[get_db] = override_get_db
    test_app.state.session_factory = TestingSessionLocal

    @test_app.get("/protected")
    def protected_route(
        current_user: Annotated[User, Depends(get_current_user)],
    ) -> dict:
        return {"user_id": str(current_user.id)}

    @test_app.get("/teacher-only")
    def teacher_route(
        current_user: Annotated[User, Depends(require_role(UserRole.TEACHER))],
    ) -> dict:
        return {"role": current_user.role.value}

    client = TestClient(test_app)
    registration_rate_limiter.clear()

    yield client, teacher_id, student_id

    client.close()
    registration_rate_limiter.clear()
    test_app.dependency_overrides.clear()
    Base.metadata.drop_all(bind=engine)
    engine.dispose()


def insert_invitation(client, code, *, expires_at=None, consumed_at=None):
    session_factory = client.app.state.session_factory
    with session_factory() as db:
        invitation = InvitationCode(
            code_hash=hash_invitation_code(code),
            expires_at=expires_at or datetime.now(UTC) + timedelta(hours=1),
            consumed_at=consumed_at,
            consumed_by_user_id=(
                db.scalar(select(User.id).where(User.email == "teacher@example.com"))
                if consumed_at is not None
                else None
            ),
        )
        db.add(invitation)
        db.commit()
        return invitation.id


def test_login_success(test_context):
    client, teacher_id, _ = test_context

    response = client.post(
        "/api/v1/auth/login",
        json={
            "email": "teacher@example.com",
            "password": "teacher-password",
        },
    )

    assert response.status_code == 200

    data = response.json()

    assert data["token_type"] == "bearer"
    assert data["accessToken"]
    assert data["user"]["id"] == teacher_id
    assert data["user"]["email"] == "teacher@example.com"
    assert data["user"]["fullName"] == "Test Teacher"
    assert data["user"]["role"] == "teacher"


def test_login_wrong_password(test_context):
    client, _, _ = test_context

    response = client.post(
        "/api/v1/auth/login",
        json={
            "email": "teacher@example.com",
            "password": "wrong-password",
        },
    )

    assert response.status_code == 401
    assert response.json()["detail"] == "Invalid email or password"


def test_login_unknown_email(test_context):
    client, _, _ = test_context

    response = client.post(
        "/api/v1/auth/login",
        json={
            "email": "unknown@example.com",
            "password": "some-password",
        },
    )

    assert response.status_code == 401


def test_protected_route_with_valid_token(test_context):
    client, teacher_id, _ = test_context

    login_response = client.post(
        "/api/v1/auth/login",
        json={
            "email": "teacher@example.com",
            "password": "teacher-password",
        },
    )

    token = login_response.json()["accessToken"]

    response = client.get(
        "/protected",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200
    assert response.json()["user_id"] == teacher_id


def test_protected_route_with_invalid_token(test_context):
    client, _, _ = test_context

    response = client.get(
        "/protected",
        headers={"Authorization": "Bearer invalid-token"},
    )

    assert response.status_code == 401


def test_teacher_role_is_allowed(test_context):
    client, _, _ = test_context

    login_response = client.post(
        "/api/v1/auth/login",
        json={
            "email": "teacher@example.com",
            "password": "teacher-password",
        },
    )

    token = login_response.json()["accessToken"]

    response = client.get(
        "/teacher-only",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200
    assert response.json()["role"] == "teacher"


def test_student_role_is_forbidden(test_context):
    client, _, _ = test_context

    login_response = client.post(
        "/api/v1/auth/login",
        json={
            "email": "student@example.com",
            "password": "student-password",
        },
    )

    token = login_response.json()["accessToken"]

    response = client.get(
        "/teacher-only",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 403


def test_student_registration_normalizes_email_and_returns_contract_dto(test_context):
    client, _, _ = test_context

    response = client.post(
        "/api/v1/auth/register",
        json={
            "fullName": "  New Student  ",
            "email": " New.Student@Example.COM ",
            "password": "student-password",
            "role": "student",
        },
    )

    assert response.status_code == 201
    data = response.json()
    assert set(data) == {"id", "fullName", "email", "role"}
    assert data["fullName"] == "New Student"
    assert data["email"] == "new.student@example.com"
    assert data["role"] == "student"
    assert not {"password", "password_hash", "invitationCode", "accessToken"} & set(
        data
    )

    with client.app.state.session_factory() as db:
        user = db.scalar(select(User).where(User.email == "new.student@example.com"))
        assert user is not None
        assert verify_password("student-password", user.password_hash)


def test_registration_request_json_schema_matches_contract():
    schema = RegistrationRequest.model_json_schema(by_alias=True)

    assert schema["properties"]["fullName"]["minLength"] == 2
    assert schema["properties"]["fullName"]["maxLength"] == 100
    assert {
        "if": {
            "properties": {"role": {"const": "teacher"}},
            "required": ["role"],
        },
        "then": {
            "required": ["invitationCode"],
            "properties": {"invitationCode": {"type": "string", "minLength": 1}},
        },
    } in schema["allOf"]
    assert {
        "if": {
            "properties": {"role": {"const": "student"}},
            "required": ["role"],
        },
        "then": {"not": {"required": ["invitationCode"]}},
    } in schema["allOf"]


def test_full_name_constraints_apply_after_trimming():
    registration = RegistrationRequest.model_validate(
        {
            "fullName": f"{' ' * 50}AB{' ' * 50}",
            "email": "valid@example.com",
            "password": "valid-password",
            "role": "student",
        }
    )

    assert registration.full_name == "AB"

    with pytest.raises(ValidationError):
        RegistrationRequest.model_validate(
            {
                "fullName": "A" * 101,
                "email": "valid@example.com",
                "password": "valid-password",
                "role": "student",
            }
        )


def test_teacher_registration_requires_and_consumes_invitation(test_context):
    client, _, _ = test_context
    request_data = {
        "fullName": "New Teacher",
        "email": "new.teacher@example.com",
        "password": "teacher-password",
        "role": "teacher",
    }

    missing_code = client.post("/api/v1/auth/register", json=request_data)
    assert missing_code.status_code == 422

    invitation_code = "one-time-teacher-invitation"
    invitation_id = insert_invitation(client, invitation_code)
    request_data["invitationCode"] = invitation_code

    response = client.post("/api/v1/auth/register", json=request_data)
    assert response.status_code == 201
    data = response.json()
    UUID(data["id"])
    assert set(data) == {"id", "fullName", "email", "role"}
    assert data["fullName"] == "New Teacher"
    assert data["email"] == "new.teacher@example.com"
    assert data["role"] == "teacher"

    with client.app.state.session_factory() as db:
        invitation = db.get(InvitationCode, invitation_id)
        user = db.scalar(select(User).where(User.email == "new.teacher@example.com"))
        assert invitation is not None
        assert invitation.code_hash == hash_invitation_code(invitation_code)
        assert invitation.code_hash != invitation_code
        assert invitation.consumed_at is not None
        assert user is not None
        assert invitation.consumed_by_user_id == user.id

    request_data["email"] = "another.teacher@example.com"
    reused_code = client.post("/api/v1/auth/register", json=request_data)
    assert reused_code.status_code == 403
    assert reused_code.json()["detail"]["code"] == "INVALID_INVITATION_CODE"


@pytest.mark.parametrize(
    ("code", "expires_at", "consumed_at"),
    [
        ("not-issued", None, None),
        (
            "expired",
            datetime.now(UTC) - timedelta(seconds=1),
            None,
        ),
        (
            "already-used",
            datetime.now(UTC) + timedelta(hours=1),
            datetime.now(UTC),
        ),
    ],
)
def test_teacher_registration_rejects_invalid_expired_and_consumed_codes(
    test_context,
    code,
    expires_at,
    consumed_at,
):
    client, _, _ = test_context
    if code != "not-issued":
        insert_invitation(
            client,
            code,
            expires_at=expires_at,
            consumed_at=consumed_at,
        )

    response = client.post(
        "/api/v1/auth/register",
        json={
            "fullName": "New Teacher",
            "email": "new.teacher@example.com",
            "password": "teacher-password",
            "role": "teacher",
            "invitationCode": code,
        },
    )

    assert response.status_code == 403
    assert response.json()["detail"]["code"] == "INVALID_INVITATION_CODE"


@pytest.mark.parametrize(
    "payload",
    [
        {
            "fullName": "Valid Name",
            "email": "valid@example.com",
            "password": "valid-password",
            "role": "student",
            "unexpected": True,
        },
        {
            "fullName": " Valid Name ",
            "email": "valid@example.com",
            "password": "short",
            "role": "student",
        },
        {
            "fullName": "x",
            "email": "valid@example.com",
            "password": "valid-password",
            "role": "student",
        },
        {
            "fullName": "Valid Name",
            "email": "not-an-email",
            "password": "valid-password",
            "role": "student",
        },
        {
            "fullName": "Valid Name",
            "email": "valid@example.com",
            "password": "valid-password",
            "role": "student",
            "invitationCode": "not-allowed-for-students",
        },
    ],
)
def test_registration_rejects_invalid_or_unknown_fields(test_context, payload):
    client, _, _ = test_context

    response = client.post("/api/v1/auth/register", json=payload)

    assert response.status_code == 422


def test_registration_duplicate_email_uses_contract_error(test_context):
    client, _, _ = test_context

    response = client.post(
        "/api/v1/auth/register",
        json={
            "fullName": "Duplicate Teacher",
            "email": " TEACHER@EXAMPLE.COM ",
            "password": "teacher-password",
            "role": "student",
        },
    )

    assert response.status_code == 409
    assert response.json()["detail"]["code"] == "EMAIL_ALREADY_EXISTS"


def test_registration_rate_limit_is_configurable(test_context, monkeypatch):
    client, _, _ = test_context
    monkeypatch.setattr(
        "app.api.v1.auth.get_settings",
        lambda: Settings(
            registration_rate_limit_requests=1,
            registration_rate_limit_window_seconds=60,
        ),
    )
    payload = {
        "fullName": "First Student",
        "email": "first.student@example.com",
        "password": "student-password",
        "role": "student",
    }

    first = client.post("/api/v1/auth/register", json=payload)
    assert first.status_code == 201

    payload["email"] = "second.student@example.com"
    limited = client.post("/api/v1/auth/register", json=payload)
    assert limited.status_code == 429
    assert limited.json()["detail"]["code"] == "TOO_MANY_REQUESTS"
    assert int(limited.headers["Retry-After"]) > 0


def test_concurrent_teacher_redemption_creates_only_one_account(test_context):
    client, _, _ = test_context
    invitation_code = "concurrent-redemption-code"
    insert_invitation(client, invitation_code)

    def register(email):
        return client.post(
            "/api/v1/auth/register",
            json={
                "fullName": "Concurrent Teacher",
                "email": email,
                "password": "teacher-password",
                "role": "teacher",
                "invitationCode": invitation_code,
            },
        )

    with ThreadPoolExecutor(max_workers=2) as executor:
        responses = list(
            executor.map(
                register,
                (
                    "first.teacher@example.com",
                    "second.teacher@example.com",
                ),
            )
        )

    assert sorted(response.status_code for response in responses) == [201, 403]
    with client.app.state.session_factory() as db:
        teachers = db.scalars(
            select(User).where(
                User.email.in_(
                    ["first.teacher@example.com", "second.teacher@example.com"]
                )
            )
        ).all()
        assert len(teachers) == 1
