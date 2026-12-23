from datetime import UTC, datetime
from unittest.mock import patch
from uuid import uuid4

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.api.v1.endpoints.quizzes import router
from app.db.session import get_db


def test_list_quizzes():
    app = FastAPI()
    app.include_router(router, prefix="/api/v1")

    app.dependency_overrides[get_db] = lambda: None

    with patch(
        "app.api.v1.endpoints.quizzes.quiz_repository.list_quizzes",
        return_value=[],
    ):
        client = TestClient(app)
        response = client.get("/api/v1/quizzes")

    assert response.status_code == 200
    assert response.json() == []


@pytest.mark.parametrize(
    ("method", "payload"),
    [
        ("get", None),
        ("patch", {"title": "Updated quiz"}),
        ("delete", None),
    ],
)
def test_quiz_not_found(method, payload):
    app = FastAPI()
    app.include_router(router, prefix="/api/v1")
    app.dependency_overrides[get_db] = lambda: None

    with patch(
        "app.api.v1.endpoints.quizzes.quiz_repository.get_quiz",
        return_value=None,
    ):
        client = TestClient(app)
        response = client.request(
            method,
            f"/api/v1/quizzes/{uuid4()}",
            json=payload,
        )

    assert response.status_code == 404
    assert response.json() == {"detail": "Quiz not found"}


def test_get_quiz():
    quiz_id = uuid4()

    quiz = {
        "id": quiz_id,
        "created_by_id": uuid4(),
        "title": "Python basics",
        "description": None,
        "category": "Programming",
        "duration_seconds": 600,
        "cover_image_url": None,
        "is_published": False,
        "created_at": datetime.now(UTC),
    }

    app = FastAPI()
    app.include_router(router, prefix="/api/v1")
    app.dependency_overrides[get_db] = lambda: None

    with patch(
        "app.api.v1.endpoints.quizzes.quiz_repository.get_quiz",
        return_value=quiz,
    ):
        client = TestClient(app)
        response = client.get(f"/api/v1/quizzes/{quiz_id}")

    assert response.status_code == 200
    assert response.json()["id"] == str(quiz_id)
    assert response.json()["title"] == "Python basics"
    assert response.json()["duration_seconds"] == 600


def test_update_quiz():
    quiz_id = uuid4()

    updated_quiz = {
        "id": quiz_id,
        "created_by_id": uuid4(),
        "title": "Updated quiz",
        "description": None,
        "category": None,
        "duration_seconds": 600,
        "cover_image_url": None,
        "is_published": False,
        "created_at": datetime.now(UTC),
    }

    app = FastAPI()
    app.include_router(router, prefix="/api/v1")
    app.dependency_overrides[get_db] = lambda: None

    with (
        patch(
            "app.api.v1.endpoints.quizzes.quiz_repository.get_quiz",
            return_value=updated_quiz,
        ),
        patch(
            "app.api.v1.endpoints.quizzes.quiz_repository.update_quiz",
            return_value=updated_quiz,
        ) as update_mock,
    ):
        client = TestClient(app)
        response = client.patch(
            f"/api/v1/quizzes/{quiz_id}",
            json={"title": "Updated quiz"},
        )

    assert response.status_code == 200
    assert response.json()["title"] == "Updated quiz"
    update_mock.assert_called_once()


def test_delete_quiz():
    quiz_id = uuid4()

    app = FastAPI()
    app.include_router(router, prefix="/api/v1")
    app.dependency_overrides[get_db] = lambda: None

    with (
        patch(
            "app.api.v1.endpoints.quizzes.quiz_repository.get_quiz",
            return_value=object(),
        ),
        patch(
            "app.api.v1.endpoints.quizzes.quiz_repository.delete_quiz",
        ) as delete_mock,
    ):
        client = TestClient(app)
        response = client.delete(f"/api/v1/quizzes/{quiz_id}")

    assert response.status_code == 204
    delete_mock.assert_called_once()
