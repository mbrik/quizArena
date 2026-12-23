from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.repositories import quiz as quiz_repository
from app.schemas.quiz import QuizResponse, QuizUpdate

router = APIRouter(prefix="/quizzes", tags=["Quizzes"])

DbSession = Annotated[Session, Depends(get_db)]


@router.get("", response_model=list[QuizResponse])
def list_quizzes(db: DbSession):
    return quiz_repository.list_quizzes(db)


@router.get("/{quiz_id}", response_model=QuizResponse)
def get_quiz(quiz_id: UUID, db: DbSession):
    quiz = quiz_repository.get_quiz(db, quiz_id)

    if quiz is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Quiz not found",
        )

    return quiz


@router.patch("/{quiz_id}", response_model=QuizResponse)
def update_quiz(quiz_id: UUID, data: QuizUpdate, db: DbSession):
    quiz = quiz_repository.get_quiz(db, quiz_id)

    if quiz is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Quiz not found",
        )

    try:
        return quiz_repository.update_quiz(db, quiz, data)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=str(exc),
        ) from exc


@router.delete(
    "/{quiz_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
def delete_quiz(quiz_id: UUID, db: DbSession):
    quiz = quiz_repository.get_quiz(db, quiz_id)

    if quiz is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Quiz not found",
        )

    try:
        quiz_repository.delete_quiz(db, quiz)
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Quiz has related records and cannot be deleted",
        ) from exc
