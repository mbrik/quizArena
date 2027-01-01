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
from app.models.question_option import QuestionOption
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

    published_question.options = [
        QuestionOption(label="A programming language", position=0, is_correct=True),
        QuestionOption(label="A database", position=1, is_correct=False),
        QuestionOption(label="An operating system", position=2, is_correct=False),
        QuestionOption(label="A web browser", position=3, is_correct=False),
    ]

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


def test_create_quiz_assigns_zero_based_question_positions(quiz_context):
    client, _ = quiz_context
    token = login(client, "teacher@example.com", "teacher-password")

    question = {
        "prompt": "What is Python?",
        "options": [
            {"label": "A language"},
            {"label": "A database"},
            {"label": "An operating system"},
            {"label": "A browser"},
        ],
        "correctIndex": 0,
        "difficulty": "easy",
    }

    response = client.post(
        "/api/v1/quizzes",
        headers=auth_headers(token),
        json={
            "title": "Quiz with questions",
            "durationSeconds": 600,
            "questions": [
                question,
                {**question, "prompt": "What is FastAPI?"},
            ],
        },
    )

    assert response.status_code == 201
    quiz_id = response.json()["id"]

    response = client.get(
        f"/api/v1/quizzes/{quiz_id}/questions",
        headers=auth_headers(token),
    )

    assert response.status_code == 200
    assert [item["position"] for item in response.json()] == [0, 1]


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


def test_student_cannot_list_published_quiz_questions(quiz_context):
    client, ids = quiz_context
    token = login(client, "student@example.com", "student-password")

    response = client.get(
        f"/api/v1/quizzes/{ids['published_quiz']}/questions",
        headers=auth_headers(token),
    )

    assert response.status_code == 403


def test_student_cannot_list_draft_quiz_questions(quiz_context):
    client, ids = quiz_context
    token = login(client, "student@example.com", "student-password")

    response = client.get(
        f"/api/v1/quizzes/{ids['draft_quiz']}/questions",
        headers=auth_headers(token),
    )

    assert response.status_code == 403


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
        },
    )

    assert response.status_code == 201
    assert response.json()["prompt"] == "What is FastAPI?"
    assert response.json()["correctIndex"] == 0
    assert response.json()["position"] == 0


def test_question_positions_remain_contiguous_after_deletion(quiz_context):
    client, ids = quiz_context
    token = login(client, "teacher@example.com", "teacher-password")
    headers = auth_headers(token)
    quiz_url = f"/api/v1/quizzes/{ids['draft_quiz']}"

    question_payload = {
        "prompt": "What is Python?",
        "options": [
            {"label": "A language"},
            {"label": "A database"},
            {"label": "An operating system"},
            {"label": "A browser"},
        ],
        "correctIndex": 0,
        "difficulty": "easy",
    }

    created_questions = []

    for index in range(3):
        payload = {
            **question_payload,
            "prompt": f"Question {index + 1}",
        }
        response = client.post(
            f"{quiz_url}/questions",
            headers=headers,
            json=payload,
        )
        assert response.status_code == 201
        created_questions.append(response.json())

    assert [question["position"] for question in created_questions] == [0, 1, 2]

    response = client.delete(
        f"{quiz_url}/questions/{created_questions[1]['id']}",
        headers=headers,
    )

    assert response.status_code == 204

    response = client.get(f"{quiz_url}/questions", headers=headers)

    assert response.status_code == 200
    assert [question["position"] for question in response.json()] == [0, 1]
    assert [question["prompt"] for question in response.json()] == [
        "Question 1",
        "Question 3",
    ]


def test_question_patch_rejects_null_options_and_correct_index(quiz_context):
    client, ids = quiz_context
    token = login(client, "teacher@example.com", "teacher-password")
    headers = auth_headers(token)
    quiz_url = f"/api/v1/quizzes/{ids['draft_quiz']}"

    question_response = client.post(
        f"{quiz_url}/questions",
        headers=headers,
        json={
            "prompt": "What is Python?",
            "options": [
                {"label": "A language"},
                {"label": "A database"},
                {"label": "An operating system"},
                {"label": "A browser"},
            ],
            "correctIndex": 0,
            "difficulty": "easy",
        },
    )
    assert question_response.status_code == 201

    question_id = question_response.json()["id"]
    question_url = f"{quiz_url}/questions/{question_id}"

    for payload in (
        {"options": None},
        {"correctIndex": None},
    ):
        response = client.patch(
            question_url,
            headers=headers,
            json=payload,
        )
        assert response.status_code == 422


def test_question_patch_rejects_out_of_range_correct_index(quiz_context):
    client, ids = quiz_context
    token = login(client, "teacher@example.com", "teacher-password")
    headers = auth_headers(token)
    quiz_url = f"/api/v1/quizzes/{ids['draft_quiz']}"

    question_response = client.post(
        f"{quiz_url}/questions",
        headers=headers,
        json={
            "prompt": "What is Python?",
            "options": [
                {"label": "A language"},
                {"label": "A database"},
                {"label": "An operating system"},
                {"label": "A browser"},
            ],
            "correctIndex": 0,
            "difficulty": "easy",
        },
    )
    assert question_response.status_code == 201

    question_id = question_response.json()["id"]

    response = client.patch(
        f"{quiz_url}/questions/{question_id}",
        headers=headers,
        json={"correctIndex": 4},
    )

    assert response.status_code == 422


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


def test_teacher_cannot_delete_last_question_from_published_quiz(quiz_context):
    client, ids = quiz_context
    token = login(client, "teacher@example.com", "teacher-password")

    response = client.delete(
        (
            f"/api/v1/quizzes/{ids['published_quiz']}"
            f"/questions/{ids['published_question']}"
        ),
        headers=auth_headers(token),
    )

    assert response.status_code == 409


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


def test_teacher_can_publish_valid_draft_quiz(quiz_context):
    client, ids = quiz_context
    token = login(client, "teacher@example.com", "teacher-password")
    headers = auth_headers(token)
    quiz_url = f"/api/v1/quizzes/{ids['draft_quiz']}"

    question_response = client.post(
        f"{quiz_url}/questions",
        headers=headers,
        json={
            "prompt": "What is Python?",
            "options": [
                {"label": "A language"},
                {"label": "A database"},
                {"label": "An operating system"},
                {"label": "A browser"},
            ],
            "correctIndex": 0,
            "difficulty": "easy",
        },
    )
    assert question_response.status_code == 201

    response = client.patch(
        quiz_url,
        headers=headers,
        json={"status": "published"},
    )

    assert response.status_code == 200
    assert response.json()["status"] == "published"
    assert response.json()["isPublished"] is True


def test_quiz_lifecycle_transitions_cannot_be_reversed(quiz_context):
    client, ids = quiz_context
    token = login(client, "teacher@example.com", "teacher-password")
    headers = auth_headers(token)
    quiz_url = f"/api/v1/quizzes/{ids['published_quiz']}"

    response = client.patch(
        quiz_url,
        headers=headers,
        json={"status": "draft"},
    )
    assert response.status_code == 409

    response = client.patch(
        quiz_url,
        headers=headers,
        json={"status": "closed"},
    )
    assert response.status_code == 200
    assert response.json()["status"] == "closed"

    response = client.patch(
        quiz_url,
        headers=headers,
        json={"status": "published"},
    )
    assert response.status_code == 409


def test_quiz_patch_rejects_null_status(quiz_context):
    client, ids = quiz_context
    token = login(client, "teacher@example.com", "teacher-password")
    headers = auth_headers(token)
    quiz_url = f"/api/v1/quizzes/{ids['draft_quiz']}"

    response = client.patch(
        quiz_url,
        headers=headers,
        json={"status": None},
    )

    assert response.status_code == 422


def test_quiz_patch_rejects_null_is_published(quiz_context):
    client, ids = quiz_context
    token = login(client, "teacher@example.com", "teacher-password")
    headers = auth_headers(token)
    quiz_url = f"/api/v1/quizzes/{ids['draft_quiz']}"

    response = client.patch(
        quiz_url,
        headers=headers,
        json={"isPublished": None},
    )

    assert response.status_code == 422


def test_attempts_prevent_protected_quiz_and_question_changes(quiz_context):
    client, ids = quiz_context
    teacher_token = login(client, "teacher@example.com", "teacher-password")
    student_token = login(client, "student@example.com", "student-password")

    quiz_url = f"/api/v1/quizzes/{ids['published_quiz']}"
    question_url = f"{quiz_url}/questions/{ids['published_question']}"

    attempt_response = client.post(
        f"{quiz_url}/attempts",
        headers=auth_headers(student_token),
    )
    assert attempt_response.status_code == 201

    protected_updates = [
        {"durationSeconds": 900},
        {"scoring": {"wrongAnswerPenalty": "1.00"}},
        {"selection": {"mode": "all"}},
    ]

    for update in protected_updates:
        response = client.patch(
            quiz_url,
            headers=auth_headers(teacher_token),
            json=update,
        )
        assert response.status_code == 409

    response = client.patch(
        question_url,
        headers=auth_headers(teacher_token),
        json={"prompt": "Changed after attempt"},
    )
    assert response.status_code == 409

    response = client.delete(
        question_url,
        headers=auth_headers(teacher_token),
    )
    assert response.status_code == 409

    response = client.delete(
        quiz_url,
        headers=auth_headers(teacher_token),
    )
    assert response.status_code == 409
