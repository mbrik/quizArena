from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.question import Question
from app.schemas.question import QuestionCreate, QuestionUpdate


def create_question(
    db: Session,
    quiz_id: UUID,
    data: QuestionCreate,
) -> Question:
    question = Question(
        **data.model_dump(),
        quiz_id=quiz_id,
    )
    db.add(question)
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
    changes = data.model_dump(exclude_unset=True)

    required_fields = {"prompt", "weight", "difficulty", "position"}

    for field, value in changes.items():
        if field in required_fields and value is None:
            raise ValueError(f"{field} cannot be null")

    for field, value in changes.items():
        setattr(question, field, value)

    db.commit()
    db.refresh(question)
    return question


def delete_question(db: Session, question: Question) -> None:
    db.delete(question)
    db.commit()
