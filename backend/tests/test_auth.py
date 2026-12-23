# Tests for authentication endpoints and authorization dependencies

from typing import Annotated

import pytest
from fastapi import Depends, FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.api.v1.auth import router as auth_router
from app.core.dependencies import get_current_user, require_role
from app.core.security import hash_password
from app.db.session import Base, get_db
from app.models.enums import UserRole
from app.models.user import User


@pytest.fixture
def test_context():
    """Create an isolated database and test application."""

    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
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

    yield client, teacher_id, student_id

    client.close()
    test_app.dependency_overrides.clear()
    Base.metadata.drop_all(bind=engine)
    engine.dispose()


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
