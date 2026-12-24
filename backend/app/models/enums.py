# Shared enumerations used by database models.

from enum import StrEnum


class UserRole(StrEnum):
    # Available user roles.

    TEACHER = "teacher"
    STUDENT = "student"


class AttemptStatus(StrEnum):
    # possible states of a quiz attempt
    IN_PROGRESS = "in_progress"
    SUBMITTED = "submitted"
    EXPIRED = "expired"


class QuestionDifficulty(StrEnum):
    # difficulty levels used for question selection
    EASY = "easy"
    MEDIUM = "medium"
    HARD = "hard"


class QuizStatus(StrEnum):
    DRAFT = "draft"
    PUBLISHED = "published"
    CLOSED = "closed"
