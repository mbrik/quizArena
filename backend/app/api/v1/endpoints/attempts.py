from datetime import UTC, datetime, timedelta
from decimal import Decimal
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user
from app.db.session import get_db
from app.models import Attempt, Quiz, User
from app.models.enums import AttemptStatus, QuizStatus, UserRole

router = APIRouter(tags=["attempts"])


def attempt_limit_error(attempt: Attempt) -> HTTPException:
    if attempt.status == AttemptStatus.IN_PROGRESS:
        return HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "code": "ATTEMPT_ACTIVE",
                "attemptId": str(attempt.id),
            },
        )

    return HTTPException(
        status_code=status.HTTP_409_CONFLICT,
        detail={"code": "ATTEMPT_LIMIT_REACHED"},
    )


@router.post(
    "/quizzes/{quiz_id}/attempts",
    status_code=status.HTTP_201_CREATED,
)
def start_attempt(
    quiz_id: UUID,
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
):
    if current_user.role != UserRole.STUDENT:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only students can start attempts.",
        )

    quiz = db.scalar(select(Quiz).where(Quiz.id == quiz_id).with_for_update())

    if quiz is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Quiz not found.",
        )

    if quiz.status != QuizStatus.PUBLISHED:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={"code": "QUIZ_NOT_OPEN"},
        )

    existing = db.scalar(
        select(Attempt).where(
            Attempt.student_id == current_user.id,
            Attempt.quiz_id == quiz_id,
        )
    )

    if existing is not None:
        raise attempt_limit_error(existing)

    questions = quiz.questions
    if not questions:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This quiz has no questions.",
        )

    now = datetime.now(UTC)
    max_points = sum(
        (question.weight for question in questions),
        Decimal("0"),
    )

    attempt = Attempt(
        quiz_id=quiz.id,
        student_id=current_user.id,
        status=AttemptStatus.IN_PROGRESS,
        started_at=now,
        expires_at=now + timedelta(seconds=quiz.duration_seconds),
        duration_seconds=quiz.duration_seconds,
        max_points=max_points,
    )

    db.add(attempt)

    try:
        db.commit()
    except IntegrityError as err:
        # The unique database constraint protects against concurrent requests.
        db.rollback()

        existing = db.scalar(
            select(Attempt).where(
                Attempt.student_id == current_user.id,
                Attempt.quiz_id == quiz_id,
            )
        )

        if existing is not None:
            raise attempt_limit_error(existing) from err

        raise

    db.refresh(attempt)

    return {
        "attemptId": str(attempt.id),
        "quizId": str(quiz.id),
        "quizTitle": quiz.title,
        "startedAt": attempt.started_at,
        "expiresAt": attempt.expires_at,
        "durationSeconds": attempt.duration_seconds,
        "status": attempt.status.value,
    }
