import pytest
from pydantic import ValidationError

from app.models.enums import QuestionDifficulty
from app.schemas.question import QuestionCreate
from app.schemas.quiz import QuizCreate


def test_quiz_accepts_https_cover_image_url():
    quiz = QuizCreate(
        title="Python Basics",
        duration_seconds=600,
        cover_image_url="https://example.com/cover.png",
    )

    assert quiz.cover_image_url == "https://example.com/cover.png"


def test_quiz_rejects_http_cover_image_url():
    with pytest.raises(ValidationError):
        QuizCreate(
            title="Python Basics",
            duration_seconds=600,
            cover_image_url="http://example.com/cover.png",
        )


def test_question_accepts_https_image_url():
    question = QuestionCreate(
        prompt="What is Python?",
        options=[
            {"label": "Python"},
            {"label": "Java"},
            {"label": "C++"},
            {"label": "Ruby"},
        ],
        correct_index=0,
        difficulty=QuestionDifficulty.EASY,
        position=0,
        image_url="https://example.com/image.png",
    )

    assert question.image_url == "https://example.com/image.png"


def test_question_rejects_http_image_url():
    with pytest.raises(ValidationError):
        QuestionCreate(
            prompt="What is Python?",
            difficulty=QuestionDifficulty.EASY,
            position=0,
            image_url="http://example.com/question.png",
        )
