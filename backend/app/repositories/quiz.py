from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.quiz import Quiz
from app.schemas.quiz import QuizCreate, QuizUpdate


def create_quiz(
    db: Session,
    data: QuizCreate,
    creator_id: UUID,
) -> Quiz:
    quiz = Quiz(
        **data.model_dump(),
        created_by_id=creator_id,
    )
    db.add(quiz)
    db.commit()
    db.refresh(quiz)
    return quiz


def get_quiz(db: Session, quiz_id: UUID) -> Quiz | None:
    return db.get(Quiz, quiz_id)


def list_quizzes(
    db: Session,
    created_by_id: UUID | None = None,
    published_only: bool = False,
) -> list[Quiz]:
    statement = select(Quiz)

    if created_by_id is not None:
        statement = statement.where(Quiz.created_by_id == created_by_id)

    if published_only:
        statement = statement.where(Quiz.is_published.is_(True))

    statement = statement.order_by(Quiz.created_at.desc())
    return list(db.scalars(statement).all())


def delete_quiz(db: Session, quiz: Quiz) -> None:
    db.delete(quiz)
    db.commit()


def update_quiz(
    db: Session,
    quiz: Quiz,
    data: QuizUpdate,
) -> Quiz:
    changes = data.model_dump(exclude_unset=True)

    for field, value in changes.items():
        if field in {"title", "duration_seconds"} and value is None:
            raise ValueError(f"{field} cannot be null")

    for field, value in changes.items():
        setattr(quiz, field, value)

    db.commit()
    db.refresh(quiz)
    return quiz
