from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user, require_role
from app.db.session import get_db
from app.models.enums import QuizStatus, UserRole
from app.models.user import User
from app.repositories import quiz as quiz_repository
from app.repositories.quiz import QuizStateConflict
from app.schemas.quiz import (
    QuizCreate,
    QuizOwnerDetailResponse,
    QuizResponse,
    QuizUpdate,
)

router = APIRouter(prefix="/quizzes", tags=["Quizzes"])

DbSession = Annotated[Session, Depends(get_db)]
CurrentUser = Annotated[User, Depends(get_current_user)]
TeacherUser = Annotated[
    User,
    Depends(require_role(UserRole.TEACHER)),
]


def get_accessible_quiz(
    db: Session,
    quiz_id: UUID,
    current_user: User,
):
    quiz = quiz_repository.get_quiz(db, quiz_id)

    if quiz is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Quiz not found",
        )

    is_owner = quiz.created_by_id == current_user.id

    is_accessible_student_quiz = current_user.role == UserRole.STUDENT and (
        quiz.status == QuizStatus.PUBLISHED
        or (
            quiz.status == QuizStatus.CLOSED
            and quiz_repository.student_has_attempt(
                db,
                quiz.id,
                current_user.id,
            )
        )
    )

    if not is_owner and not is_accessible_student_quiz:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Quiz not found",
        )

    return quiz


@router.get("", response_model=list[QuizResponse])
def list_quizzes(
    db: DbSession,
    current_user: CurrentUser,
):
    if current_user.role == UserRole.TEACHER:
        return quiz_repository.list_quizzes(
            db,
            created_by_id=current_user.id,
        )

    return quiz_repository.list_quizzes(
        db,
        student_id=current_user.id,
    )


@router.post(
    "",
    response_model=QuizResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_quiz(
    data: QuizCreate,
    db: DbSession,
    current_user: TeacherUser,
):
    try:
        return quiz_repository.create_quiz(
            db,
            data,
            creator_id=current_user.id,
        )
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=str(exc),
        ) from exc


@router.get("/{quiz_id}", response_model=None)
def get_quiz(
    quiz_id: UUID,
    db: DbSession,
    current_user: CurrentUser,
):
    quiz = get_accessible_quiz(db, quiz_id, current_user)

    if quiz.created_by_id == current_user.id:
        response = QuizOwnerDetailResponse.model_validate(quiz)
    else:
        response = QuizResponse.model_validate(quiz)

    return response.model_dump(
        mode="json",
        by_alias=True,
    )


@router.patch("/{quiz_id}", response_model=QuizResponse)
def update_quiz(
    quiz_id: UUID,
    data: QuizUpdate,
    db: DbSession,
    current_user: TeacherUser,
):
    quiz = get_accessible_quiz(db, quiz_id, current_user)

    try:
        return quiz_repository.update_quiz(db, quiz, data)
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
    "/{quiz_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
def delete_quiz(
    quiz_id: UUID,
    db: DbSession,
    current_user: TeacherUser,
):
    quiz = get_accessible_quiz(db, quiz_id, current_user)

    try:
        quiz_repository.delete_quiz(db, quiz)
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
            detail="Quiz has related records and cannot be deleted",
        ) from exc
