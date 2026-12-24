from decimal import Decimal

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

import app.models  # noqa: F401
from app.api.v1.auth import router as auth_router
from app.api.v1.endpoints.attempts import router as attempts_router
from app.api.v1.endpoints.questions import router as questions_router
from app.api.v1.endpoints.quizzes import router as quizzes_router
from app.core.security import hash_password
from app.db.session import Base, get_db
from app.models.enums import QuestionDifficulty, QuizStatus, UserRole
from app.models.question import Question
from app.models.quiz import Quiz
from app.models.user import User


@pytest.fixture
def quiz_context():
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
    other_teacher = User(
        email="other@example.com",
        password_hash=hash_password("other-password"),
        full_name="Other Teacher",
        role=UserRole.TEACHER,
    )
    student = User(
        email="student@example.com",
        password_hash=hash_password("student-password"),
        full_name="Test Student",
        role=UserRole.STUDENT,
    )

    db.add_all([teacher, other_teacher, student])
    db.commit()

    own_published_quiz = Quiz(
        created_by_id=teacher.id,
        title="Published quiz",
        duration_seconds=600,
        is_published=True,
        status=QuizStatus.PUBLISHED,
    )
    own_draft_quiz = Quiz(
        created_by_id=teacher.id,
        title="Draft quiz",
        duration_seconds=600,
        is_published=False,
    )
    other_quiz = Quiz(
        created_by_id=other_teacher.id,
        title="Other teacher quiz",
        duration_seconds=600,
        is_published=True,
        status=QuizStatus.PUBLISHED,
    )

    db.add_all([own_published_quiz, own_draft_quiz, other_quiz])
    db.commit()

    published_question = Question(
        quiz_id=own_published_quiz.id,
        prompt="What is Python?",
        weight=Decimal("2.00"),
        difficulty=QuestionDifficulty.EASY,
        position=0,
    )

    db.add(published_question)
    db.commit()

    ids = {
        "teacher": str(teacher.id),
        "other_teacher": str(other_teacher.id),
        "student": str(student.id),
        "published_quiz": str(own_published_quiz.id),
        "draft_quiz": str(own_draft_quiz.id),
        "other_quiz": str(other_quiz.id),
        "published_question": str(published_question.id),
    }
    db.close()

    app = FastAPI()
    app.include_router(auth_router, prefix="/api/v1")
    app.include_router(attempts_router, prefix="/api/v1")
    app.include_router(quizzes_router, prefix="/api/v1")
    app.include_router(questions_router, prefix="/api/v1")

    def override_get_db():
        session = TestingSessionLocal()
        try:
            yield session
        finally:
            session.close()

    app.dependency_overrides[get_db] = override_get_db

    with TestClient(app) as client:
        yield client, ids

    app.dependency_overrides.clear()
    Base.metadata.drop_all(bind=engine)
    engine.dispose()


def login(client, email, password):
    response = client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": password},
    )
    assert response.status_code == 200
    return response.json()["accessToken"]


def auth_headers(token):
    return {"Authorization": f"Bearer {token}"}


def test_list_quizzes_as_teacher(quiz_context):
    client, ids = quiz_context
    token = login(client, "teacher@example.com", "teacher-password")

    response = client.get(
        "/api/v1/quizzes",
        headers=auth_headers(token),
    )

    assert response.status_code == 200
    titles = {quiz["title"] for quiz in response.json()}
    assert titles == {"Published quiz", "Draft quiz"}


def test_list_quizzes_as_student(quiz_context):
    client, _ = quiz_context
    token = login(client, "student@example.com", "student-password")

    response = client.get(
        "/api/v1/quizzes",
        headers=auth_headers(token),
    )

    assert response.status_code == 200
    titles = {quiz["title"] for quiz in response.json()}
    assert titles == {"Published quiz", "Other teacher quiz"}


def test_create_quiz_as_teacher(quiz_context):
    client, ids = quiz_context
    token = login(client, "teacher@example.com", "teacher-password")

    response = client.post(
        "/api/v1/quizzes",
        headers=auth_headers(token),
        json={
            "title": "New quiz",
            "description": "A test quiz",
            "category": "Programming",
            "duration_seconds": 900,
        },
    )

    assert response.status_code == 201
    assert response.json()["title"] == "New quiz"
    assert response.json()["createdById"] == ids["teacher"]


def test_student_cannot_create_quiz(quiz_context):
    client, _ = quiz_context
    token = login(client, "student@example.com", "student-password")

    response = client.post(
        "/api/v1/quizzes",
        headers=auth_headers(token),
        json={
            "title": "Forbidden quiz",
            "duration_seconds": 600,
        },
    )

    assert response.status_code == 403


def test_unauthenticated_user_cannot_list_quizzes(quiz_context):
    client, _ = quiz_context

    response = client.get("/api/v1/quizzes")

    assert response.status_code == 401


def test_teacher_can_get_own_quiz(quiz_context):
    client, ids = quiz_context
    token = login(client, "teacher@example.com", "teacher-password")

    response = client.get(
        f"/api/v1/quizzes/{ids['draft_quiz']}",
        headers=auth_headers(token),
    )

    assert response.status_code == 200
    assert response.json()["title"] == "Draft quiz"


def test_teacher_cannot_get_another_teachers_quiz(quiz_context):
    client, ids = quiz_context
    token = login(client, "teacher@example.com", "teacher-password")

    response = client.get(
        f"/api/v1/quizzes/{ids['other_quiz']}",
        headers=auth_headers(token),
    )

    assert response.status_code == 404


def test_student_cannot_get_unpublished_quiz(quiz_context):
    client, ids = quiz_context
    token = login(client, "student@example.com", "student-password")

    response = client.get(
        f"/api/v1/quizzes/{ids['draft_quiz']}",
        headers=auth_headers(token),
    )

    assert response.status_code == 404


def test_student_can_get_published_quiz(quiz_context):
    client, ids = quiz_context
    token = login(client, "student@example.com", "student-password")

    response = client.get(
        f"/api/v1/quizzes/{ids['published_quiz']}",
        headers=auth_headers(token),
    )

    assert response.status_code == 200


def test_teacher_can_update_own_quiz(quiz_context):
    client, ids = quiz_context
    token = login(client, "teacher@example.com", "teacher-password")

    response = client.patch(
        f"/api/v1/quizzes/{ids['draft_quiz']}",
        headers=auth_headers(token),
        json={"title": "Updated draft"},
    )

    assert response.status_code == 200
    assert response.json()["title"] == "Updated draft"


def test_teacher_cannot_update_another_teachers_quiz(quiz_context):
    client, ids = quiz_context
    token = login(client, "teacher@example.com", "teacher-password")

    response = client.patch(
        f"/api/v1/quizzes/{ids['other_quiz']}",
        headers=auth_headers(token),
        json={"title": "Unauthorized update"},
    )

    assert response.status_code == 404


def test_student_cannot_update_quiz(quiz_context):
    client, ids = quiz_context
    token = login(client, "student@example.com", "student-password")

    response = client.patch(
        f"/api/v1/quizzes/{ids['published_quiz']}",
        headers=auth_headers(token),
        json={"title": "Unauthorized update"},
    )

    assert response.status_code == 403


def test_teacher_can_delete_own_quiz(quiz_context):
    client, ids = quiz_context
    token = login(client, "teacher@example.com", "teacher-password")

    response = client.delete(
        f"/api/v1/quizzes/{ids['draft_quiz']}",
        headers=auth_headers(token),
    )

    assert response.status_code == 204


def test_teacher_cannot_delete_another_teachers_quiz(quiz_context):
    client, ids = quiz_context
    token = login(client, "teacher@example.com", "teacher-password")

    response = client.delete(
        f"/api/v1/quizzes/{ids['other_quiz']}",
        headers=auth_headers(token),
    )

    assert response.status_code == 404


def test_student_cannot_delete_quiz(quiz_context):
    client, ids = quiz_context
    token = login(client, "student@example.com", "student-password")

    response = client.delete(
        f"/api/v1/quizzes/{ids['published_quiz']}",
        headers=auth_headers(token),
    )

    assert response.status_code == 403


def test_teacher_can_list_questions(quiz_context):
    client, ids = quiz_context
    token = login(client, "teacher@example.com", "teacher-password")

    response = client.get(
        f"/api/v1/quizzes/{ids['published_quiz']}/questions",
        headers=auth_headers(token),
    )

    assert response.status_code == 200
    assert len(response.json()) == 1
    assert response.json()[0]["prompt"] == "What is Python?"


def test_student_can_list_published_quiz_questions(quiz_context):
    client, ids = quiz_context
    token = login(client, "student@example.com", "student-password")

    response = client.get(
        f"/api/v1/quizzes/{ids['published_quiz']}/questions",
        headers=auth_headers(token),
    )

    assert response.status_code == 200
    assert len(response.json()) == 1


def test_student_cannot_list_draft_quiz_questions(quiz_context):
    client, ids = quiz_context
    token = login(client, "student@example.com", "student-password")

    response = client.get(
        f"/api/v1/quizzes/{ids['draft_quiz']}/questions",
        headers=auth_headers(token),
    )

    assert response.status_code == 404


def test_teacher_can_create_question(quiz_context):
    client, ids = quiz_context
    token = login(client, "teacher@example.com", "teacher-password")

    response = client.post(
        f"/api/v1/quizzes/{ids['draft_quiz']}/questions",
        headers=auth_headers(token),
        json={
            "options": [
                {"label": "A framework"},
                {"label": "A database"},
                {"label": "A programming language"},
                {"label": "An operating system"},
            ],
            "correctIndex": 0,
            "prompt": "What is FastAPI?",
            "weight": "3.00",
            "difficulty": "medium",
            "position": 0,
        },
    )

    assert response.status_code == 201
    assert response.json()["prompt"] == "What is FastAPI?"
    assert response.json()["quizId"] == ids["draft_quiz"]
    assert response.json()["correctIndex"] == 0
    assert response.json()["position"] == 1


def test_student_cannot_create_question(quiz_context):
    client, ids = quiz_context
    token = login(client, "student@example.com", "student-password")

    response = client.post(
        f"/api/v1/quizzes/{ids['published_quiz']}/questions",
        headers=auth_headers(token),
        json={
            "prompt": "Forbidden question",
            "difficulty": "easy",
            "position": 0,
        },
    )

    assert response.status_code == 403


def test_teacher_can_update_question(quiz_context):
    client, ids = quiz_context
    token = login(client, "teacher@example.com", "teacher-password")

    response = client.patch(
        (
            f"/api/v1/quizzes/{ids['published_quiz']}"
            f"/questions/{ids['published_question']}"
        ),
        headers=auth_headers(token),
        json={"prompt": "Updated question"},
    )

    assert response.status_code == 200
    assert response.json()["prompt"] == "Updated question"


def test_teacher_cannot_update_another_quiz_question(quiz_context):
    client, ids = quiz_context
    token = login(client, "teacher@example.com", "teacher-password")

    response = client.patch(
        (
            f"/api/v1/quizzes/{ids['draft_quiz']}"
            f"/questions/{ids['published_question']}"
        ),
        headers=auth_headers(token),
        json={"prompt": "Unauthorized update"},
    )

    assert response.status_code == 404


def test_student_cannot_update_question(quiz_context):
    client, ids = quiz_context
    token = login(client, "student@example.com", "student-password")

    response = client.patch(
        (
            f"/api/v1/quizzes/{ids['published_quiz']}"
            f"/questions/{ids['published_question']}"
        ),
        headers=auth_headers(token),
        json={"prompt": "Unauthorized update"},
    )

    assert response.status_code == 403


def test_teacher_can_delete_question(quiz_context):
    client, ids = quiz_context
    token = login(client, "teacher@example.com", "teacher-password")

    response = client.delete(
        (
            f"/api/v1/quizzes/{ids['published_quiz']}"
            f"/questions/{ids['published_question']}"
        ),
        headers=auth_headers(token),
    )

    assert response.status_code == 204


def test_student_cannot_delete_question(quiz_context):
    client, ids = quiz_context
    token = login(client, "student@example.com", "student-password")

    response = client.delete(
        (
            f"/api/v1/quizzes/{ids['published_quiz']}"
            f"/questions/{ids['published_question']}"
        ),
        headers=auth_headers(token),
    )

    assert response.status_code == 403


def test_student_can_start_attempt_once(quiz_context):
    client, ids = quiz_context
    token = login(client, "student@example.com", "student-password")
    headers = auth_headers(token)

    url = f"/api/v1/quizzes/{ids['published_quiz']}/attempts"

    first = client.post(url, headers=headers)
    assert first.status_code == 201

    second = client.post(url, headers=headers)
    assert second.status_code == 409
    assert second.json()["detail"]["code"] == "ATTEMPT_ACTIVE"
    assert second.json()["detail"]["attemptId"] == first.json()["attemptId"]


def test_student_cannot_start_attempt_for_draft_quiz(quiz_context):
    client, ids = quiz_context
    token = login(client, "student@example.com", "student-password")

    response = client.post(
        f"/api/v1/quizzes/{ids['draft_quiz']}/attempts",
        headers=auth_headers(token),
    )

    assert response.status_code == 409
    assert response.json()["detail"]["code"] == "QUIZ_NOT_OPEN"


def test_teacher_cannot_start_attempt(quiz_context):
    client, ids = quiz_context
    token = login(client, "teacher@example.com", "teacher-password")

    response = client.post(
        f"/api/v1/quizzes/{ids['published_quiz']}/attempts",
        headers=auth_headers(token),
    )

    assert response.status_code == 403


def test_unauthenticated_user_cannot_start_attempt(quiz_context):
    client, ids = quiz_context

    response = client.post(
        f"/api/v1/quizzes/{ids['published_quiz']}/attempts",
    )

    assert response.status_code == 401
