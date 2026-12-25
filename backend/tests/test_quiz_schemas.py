from decimal import Decimal

import pytest
from pydantic import ValidationError

from app.models.enums import QuestionDifficulty
from app.schemas.question import QuestionCreate
from app.schemas.quiz import QuizCreate, QuizUpdate


def test_quiz_create():
    quiz = QuizCreate(title="Python basics", duration_seconds=600)

    assert quiz.title == "Python basics"
    assert quiz.duration_seconds == 600


def test_quiz_rejects_zero_duration():
    with pytest.raises(ValidationError):
        QuizCreate(title="Python basics", duration_seconds=0)


def test_quiz_update_only_changes_supplied_fields():
    update = QuizUpdate(description="A beginner quiz")

    assert update.model_dump(exclude_unset=True) == {"description": "A beginner quiz"}


def test_question_default_weight():
    question = QuestionCreate(
        options=[
            {"label": "Python"},
            {"label": "Java"},
            {"label": "C++"},
            {"label": "Ruby"},
        ],
        correct_index=0,
        prompt="What is a variable?",
        difficulty=QuestionDifficulty.EASY,
    )

    assert question.weight == Decimal("1.00")


def test_question_rejects_negative_weight():
    with pytest.raises(ValidationError):
        QuestionCreate(
            prompt="What is a variable?",
            difficulty=QuestionDifficulty.EASY,
            position=0,
            weight=Decimal("-1"),
        )


def test_question_rejects_client_supplied_position():
    with pytest.raises(ValidationError, match="Extra inputs are not permitted"):
        QuestionCreate(
            prompt="What is a variable?",
            options=[
                {"label": "Python"},
                {"label": "Java"},
                {"label": "C++"},
                {"label": "Ruby"},
            ],
            correct_index=0,
            difficulty=QuestionDifficulty.EASY,
            position=0,
        )
