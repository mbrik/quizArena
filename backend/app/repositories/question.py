from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.attempt import Attempt
from app.models.enums import QuizStatus
from app.models.question import Question
from app.models.question_option import QuestionOption
from app.models.quiz import Quiz
from app.repositories.quiz import QuizStateConflict, validate_publication
from app.schemas.question import QuestionCreate, QuestionUpdate


def ensure_question_change_allowed(db: Session, quiz_id: UUID) -> None:
    quiz = db.scalar(select(Quiz).where(Quiz.id == quiz_id).with_for_update())

    if quiz is None:
        raise LookupError("Quiz not found")

    attempts_exist = (
        db.scalar(select(Attempt.id).where(Attempt.quiz_id == quiz_id).limit(1))
        is not None
    )

    if attempts_exist:
        raise QuizStateConflict(
            "Questions cannot be changed after attempts have started"
        )


def create_question(
    db: Session,
    quiz_id: UUID,
    data: QuestionCreate,
) -> Question:
    ensure_question_change_allowed(db, quiz_id)
    values = data.model_dump(
        exclude={"options", "correct_index"},
    )

    last_position = db.scalar(
        select(func.max(Question.position)).where(Question.quiz_id == quiz_id)
    )
    next_position = 0 if last_position is None else last_position + 1

    question = Question(
        **values,
        quiz_id=quiz_id,
        position=next_position,
    )
    db.add(question)
    db.flush()

    question.options = [
        QuestionOption(
            label=option.label.strip(),
            position=index,
            is_correct=index == data.correct_index,
        )
        for index, option in enumerate(data.options)
    ]

    db.commit()
    db.refresh(question)
    return question


def get_question(db: Session, question_id: UUID) -> Question | None:
    return db.get(Question, question_id)


def list_questions(db: Session, quiz_id: UUID) -> list[Question]:
    statement = (
        select(Question)
        .where(Question.quiz_id == quiz_id)
        .order_by(Question.position.asc())
    )
    return list(db.scalars(statement).all())


def update_question(
    db: Session,
    question: Question,
    data: QuestionUpdate,
) -> Question:
    ensure_question_change_allowed(db, question.quiz_id)
    quiz = db.get(Quiz, question.quiz_id)
    changes = data.model_dump(exclude_unset=True)

    options_provided = "options" in changes
    correct_index_provided = "correct_index" in changes

    options = changes.pop("options", None)
    correct_index = changes.pop("correct_index", None)

    if options_provided and options is None:
        raise ValueError("options cannot be null")

    if correct_index_provided and correct_index is None:
        raise ValueError("correctIndex cannot be null")

    for field, value in changes.items():
        if value is None and field != "image_url":
            raise ValueError(f"{field} cannot be null")
        setattr(question, field, value)

    if options is not None:
        question.options = [
            QuestionOption(
                label=option["label"].strip(),
                position=index,
                is_correct=index == correct_index,
            )
            for index, option in enumerate(options)
        ]
    elif correct_index is not None:
        ordered_options = sorted(
            question.options,
            key=lambda option: option.position,
        )
        if correct_index >= len(ordered_options):
            raise ValueError("correctIndex is outside the option range")

        for index, option in enumerate(ordered_options):
            option.is_correct = index == correct_index

    try:
        db.flush()

        if quiz.status == QuizStatus.PUBLISHED:
            validate_publication(db, quiz)

        db.commit()
        db.refresh(question)
        return question
    except ValueError as exc:
        db.rollback()
        raise QuizStateConflict(str(exc)) from exc
    except Exception:
        db.rollback()
        raise


def delete_question(db: Session, question: Question) -> None:
    ensure_question_change_allowed(db, question.quiz_id)
    quiz = db.get(Quiz, question.quiz_id)

    try:
        db.delete(question)
        db.flush()

        remaining_questions = db.scalars(
            select(Question)
            .where(Question.quiz_id == quiz.id)
            .order_by(Question.position, Question.id)
        ).all()

        for position, remaining_question in enumerate(remaining_questions):
            remaining_question.position = position

        db.flush()

        if quiz.status == QuizStatus.PUBLISHED:
            validate_publication(db, quiz)

        db.commit()
    except ValueError as exc:
        db.rollback()
        raise QuizStateConflict(str(exc)) from exc
    except Exception:
        db.rollback()
        raise
