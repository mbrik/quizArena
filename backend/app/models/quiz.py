# quiz database model
import uuid
from datetime import datetime
from decimal import Decimal

from sqlalchemy import (
    JSON,
    Boolean,
    DateTime,
    Enum,
    ForeignKey,
    Integer,
    String,
    Text,
    Uuid,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.session import Base
from app.models.enums import QuizStatus


class Quiz(Base):
    # represents a quiz created by a teacher
    __tablename__ = "quizzes"

    id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
    )

    created_by_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("users.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )

    title: Mapped[str] = mapped_column(
        String(200),
        nullable=False,
    )

    description: Mapped[str | None] = mapped_column(
        Text,
        nullable=True,
    )

    category: Mapped[str | None] = mapped_column(
        String(100),
        nullable=True,
    )

    duration_seconds: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
    )

    cover_image_url: Mapped[str | None] = mapped_column(
        String(500),
        nullable=True,
    )

    is_published: Mapped[bool] = mapped_column(
        Boolean,
        default=False,
        nullable=False,
    )

    status: Mapped[QuizStatus] = mapped_column(
        Enum(
            QuizStatus,
            name="quiz_status",
            values_callable=lambda enum: [member.value for member in enum],
        ),
        default=QuizStatus.DRAFT,
        nullable=False,
    )

    scoring: Mapped[dict] = mapped_column(
        JSON,
        default=lambda: {"wrong_answer_penalty": 0},
        nullable=False,
    )

    selection: Mapped[dict] = mapped_column(
        JSON,
        default=lambda: {"mode": "all"},
        nullable=False,
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )

    creator = relationship("User", back_populates="quizzes")

    questions = relationship("Question", back_populates="quiz")

    attempts = relationship("Attempt", back_populates="quiz")

    @property
    def created_by(self) -> str:
        return self.creator.full_name

    @property
    def question_count(self) -> int:
        return len(self.questions)

    @property
    def total_points(self) -> Decimal:
        return sum(
            (question.weight for question in self.questions),
            Decimal("0.00"),
        )
