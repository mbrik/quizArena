from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.api.v1.endpoints.quizzes import get_accessible_quiz
from app.core.dependencies import get_current_user, require_role
from app.db.session import get_db
from app.models.enums import UserRole
from app.models.user import User
from app.repositories import question as question_repository
from app.repositories.quiz import QuizStateConflict
from app.schemas.question import (
    QuestionCreate,
    QuestionResponse,
    QuestionUpdate,
)

router = APIRouter(prefix="/quizzes", tags=["Questions"])

DbSession = Annotated[Session, Depends(get_db)]
CurrentUser = Annotated[User, Depends(get_current_user)]
TeacherUser = Annotated[User, Depends(require_role(UserRole.TEACHER))]


@router.get("/{quiz_id}/questions", response_model=list[QuestionResponse])
def list_questions(
    quiz_id: UUID,
    db: DbSession,
    current_user: CurrentUser,
):
    get_accessible_quiz(db, quiz_id, current_user)
    return question_repository.list_questions(db, quiz_id)


@router.post(
    "/{quiz_id}/questions",
    response_model=QuestionResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_question(
    quiz_id: UUID,
    data: QuestionCreate,
    db: DbSession,
    current_user: TeacherUser,
):
    get_accessible_quiz(db, quiz_id, current_user)

    try:
        return question_repository.create_question(db, quiz_id, data)
    except QuizStateConflict as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "code": "QUIZ_STATE_CONFLICT",
                "message": str(exc),
            },
        ) from exc


@router.patch(
    "/{quiz_id}/questions/{question_id}",
    response_model=QuestionResponse,
)
def update_question(
    quiz_id: UUID,
    question_id: UUID,
    data: QuestionUpdate,
    db: DbSession,
    current_user: TeacherUser,
):
    get_accessible_quiz(db, quiz_id, current_user)

    question = question_repository.get_question(db, question_id)

    if question is None or question.quiz_id != quiz_id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Question not found",
        )

    try:
        return question_repository.update_question(db, question, data)
    except QuizStateConflict as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "code": "QUIZ_STATE_CONFLICT",
                "message": str(exc),
            },
        ) from exc
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=str(exc),
        ) from exc


@router.delete(
    "/{quiz_id}/questions/{question_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
def delete_question(
    quiz_id: UUID,
    question_id: UUID,
    db: DbSession,
    current_user: TeacherUser,
):
    get_accessible_quiz(db, quiz_id, current_user)

    question = question_repository.get_question(db, question_id)

    if question is None or question.quiz_id != quiz_id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Question not found",
        )

    try:
        question_repository.delete_question(db, question)
    except QuizStateConflict as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "code": "QUIZ_STATE_CONFLICT",
                "message": str(exc),
            },
        ) from exc
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Question cannot be deleted because it is being used",
        ) from exc
