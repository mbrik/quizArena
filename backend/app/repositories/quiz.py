from uuid import UUID

from sqlalchemy import exists, func, or_, select
from sqlalchemy.orm import Session

from app.models.attempt import Attempt
from app.models.enums import QuestionDifficulty, QuizStatus
from app.models.question import Question
from app.models.question_option import QuestionOption
from app.models.quiz import Quiz
from app.schemas.quiz import QuizCreate, QuizUpdate


class QuizStateConflict(Exception):
    """The requested operation conflicts with the quiz's current state."""


def validate_publication(db: Session, quiz: Quiz) -> None:
    question_count = db.scalar(
        select(func.count(Question.id)).where(Question.quiz_id == quiz.id)
    )

    if not question_count:
        raise ValueError("A quiz must contain at least one question to be published")

    selection = quiz.selection or {"mode": "all"}

    if selection.get("mode") == "byDifficulty":
        quotas = {
            QuestionDifficulty.EASY: selection.get("easy", 0),
            QuestionDifficulty.MEDIUM: selection.get("medium", 0),
            QuestionDifficulty.HARD: selection.get("hard", 0),
        }

        for difficulty, quota in quotas.items():
            available = db.scalar(
                select(func.count(Question.id)).where(
                    Question.quiz_id == quiz.id,
                    Question.difficulty == difficulty,
                )
            )

            if quota > available:
                raise ValueError(
                    f"Requested {quota} {difficulty.value} questions, "
                    f"but only {available} are available"
                )


def create_quiz(
    db: Session,
    data: QuizCreate,
    creator_id: UUID,
) -> Quiz:
    values = data.model_dump(
        mode="json",
        exclude={"questions"},
    )
    values["selection"] = data.selection.model_dump(
        mode="json",
        exclude_none=True,
    )

    status_provided = "status" in data.model_fields_set
    published_provided = "is_published" in data.model_fields_set

    if status_provided and published_provided:
        if values["is_published"] != (values["status"] == QuizStatus.PUBLISHED.value):
            raise ValueError("status and isPublished must agree")
    elif status_provided:
        values["is_published"] = values["status"] == QuizStatus.PUBLISHED.value
    elif published_provided:
        values["status"] = (
            QuizStatus.PUBLISHED.value
            if values["is_published"]
            else QuizStatus.DRAFT.value
        )

    if values["status"] == QuizStatus.CLOSED.value:
        raise ValueError("New quizzes cannot be created as closed")

    questions = data.questions

    if values["status"] == QuizStatus.PUBLISHED.value and not questions:
        raise ValueError("A published quiz must contain at least one question")

    quiz = Quiz(**values, created_by_id=creator_id)
    db.add(quiz)

    try:
        db.flush()

        for position, question_data in enumerate(questions):
            question_values = question_data.model_dump(
                exclude={"options", "correct_index"},
            )

            question = Question(
                **question_values,
                quiz_id=quiz.id,
                position=position,
            )
            db.add(question)
            db.flush()

            question.options = [
                QuestionOption(
                    label=option.label.strip(),
                    position=index,
                    is_correct=index == question_data.correct_index,
                )
                for index, option in enumerate(question_data.options)
            ]

        if quiz.status == QuizStatus.PUBLISHED:
            validate_publication(db, quiz)

        db.commit()
        db.refresh(quiz)
        return quiz

    except Exception:
        db.rollback()
        raise


def get_quiz(db: Session, quiz_id: UUID) -> Quiz | None:
    return db.get(Quiz, quiz_id)


def student_has_attempt(
    db: Session,
    quiz_id: UUID,
    student_id: UUID,
) -> bool:
    return (
        db.scalar(
            select(Attempt.id)
            .where(
                Attempt.quiz_id == quiz_id,
                Attempt.student_id == student_id,
            )
            .limit(1)
        )
        is not None
    )


def list_quizzes(
    db: Session,
    created_by_id: UUID | None = None,
    published_only: bool = False,
    student_id: UUID | None = None,
) -> list[Quiz]:
    statement = select(Quiz)

    # Teachers: show all quizzes they own.
    if created_by_id is not None:
        statement = statement.where(Quiz.created_by_id == created_by_id)

    # Students: show published quizzes and closed quizzes
    # for which they already have an attempt.
    elif student_id is not None:
        student_has_attempt = exists(
            select(Attempt.id).where(
                Attempt.quiz_id == Quiz.id,
                Attempt.student_id == student_id,
            )
        )

        statement = statement.where(
            or_(
                Quiz.status == QuizStatus.PUBLISHED,
                ((Quiz.status == QuizStatus.CLOSED) & student_has_attempt),
            )
        )

    elif published_only:
        statement = statement.where(Quiz.status == QuizStatus.PUBLISHED)

    statement = statement.order_by(Quiz.created_at.desc())
    return list(db.scalars(statement).all())


def delete_quiz(db: Session, quiz: Quiz) -> None:
    attempts_exist = (
        db.scalar(select(Attempt.id).where(Attempt.quiz_id == quiz.id).limit(1))
        is not None
    )

    if attempts_exist:
        raise QuizStateConflict("A quiz with attempts cannot be deleted")

    db.delete(quiz)
    db.commit()


def update_quiz(
    db: Session,
    quiz: Quiz,
    data: QuizUpdate,
) -> Quiz:
    # Lock the row so concurrent lifecycle changes are serialized.
    quiz = db.scalar(select(Quiz).where(Quiz.id == quiz.id).with_for_update())

    if quiz is None:
        raise LookupError("Quiz not found")

    changes = data.model_dump(exclude_unset=True)

    for field in ("title", "duration_seconds"):
        if field in changes and changes[field] is None:
            raise ValueError(f"{field} cannot be null")

    status_provided = "status" in changes
    published_provided = "is_published" in changes

    requested_status = changes.pop("status", None)
    requested_published = changes.pop("is_published", None)

    if status_provided and requested_status is None:
        raise ValueError("status cannot be null")

    if published_provided and requested_published is None:
        raise ValueError("isPublished cannot be null")

    if requested_status is not None and requested_published is not None:
        if requested_published != (requested_status == QuizStatus.PUBLISHED):
            raise ValueError("status and isPublished must agree")

    if requested_status is not None:
        new_status = requested_status
    elif requested_published is not None:
        if requested_published:
            new_status = QuizStatus.PUBLISHED
        elif quiz.status == QuizStatus.DRAFT:
            new_status = QuizStatus.DRAFT
        else:
            new_status = QuizStatus.CLOSED
    else:
        new_status = quiz.status

    allowed_transitions = {
        QuizStatus.DRAFT: {QuizStatus.DRAFT, QuizStatus.PUBLISHED},
        QuizStatus.PUBLISHED: {QuizStatus.PUBLISHED, QuizStatus.CLOSED},
        QuizStatus.CLOSED: {QuizStatus.CLOSED},
    }

    if new_status not in allowed_transitions[quiz.status]:
        raise QuizStateConflict(
            f"Cannot change quiz status from {quiz.status.value} "
            f"to {new_status.value}"
        )

    attempts_exist = (
        db.scalar(select(Attempt.id).where(Attempt.quiz_id == quiz.id).limit(1))
        is not None
    )

    protected_fields = {
        "duration_seconds",
        "scoring",
        "selection",
    }

    if attempts_exist and protected_fields.intersection(changes):
        raise QuizStateConflict(
            "Duration, scoring and selection cannot change after attempts exist"
        )

    for field in ("scoring", "selection"):
        if field in changes and changes[field] is not None:
            changes[field] = changes[field].model_dump(
                mode="json",
                exclude_none=True,
            )

    for field, value in changes.items():
        setattr(quiz, field, value)

    if new_status == QuizStatus.PUBLISHED and (
        quiz.status != QuizStatus.PUBLISHED or "selection" in changes
    ):
        validate_publication(db, quiz)

    quiz.status = new_status
    quiz.is_published = new_status == QuizStatus.PUBLISHED

    db.commit()
    db.refresh(quiz)
    return quiz
