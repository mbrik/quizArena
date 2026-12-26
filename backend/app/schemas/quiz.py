from datetime import datetime
from decimal import Decimal
from typing import Literal
from uuid import UUID

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    field_validator,
    model_validator,
)

from app.models.enums import QuizStatus
from app.schemas.common import to_camel, validate_https_url
from app.schemas.question import QuestionCreate


class ScoringSchema(BaseModel):
    wrong_answer_penalty: Decimal = Field(
        default=Decimal("0"), ge=0, max_digits=8, decimal_places=2
    )
    model_config = ConfigDict(
        alias_generator=to_camel, populate_by_name=True, extra="forbid"
    )


class SelectionSchema(BaseModel):
    model_config = ConfigDict(
        alias_generator=to_camel,
        populate_by_name=True,
        extra="forbid",
    )

    mode: Literal["all", "byDifficulty"] = "all"
    easy: int | None = Field(default=None, ge=0)
    medium: int | None = Field(default=None, ge=0)
    hard: int | None = Field(default=None, ge=0)

    @model_validator(mode="after")
    def validate_difficulty_selection(self):
        quotas = (self.easy, self.medium, self.hard)

        if self.mode == "all":
            if any(quota is not None for quota in quotas):
                raise ValueError("Difficulty quotas must be omitted when mode is all")
            return self

        if any(quota is None for quota in quotas):
            raise ValueError("All difficulty quotas are required for byDifficulty")

        if sum(quotas) == 0:
            raise ValueError("At least one difficulty quota must be greater than zero")

        return self


class QuizCreate(BaseModel):
    model_config = ConfigDict(
        alias_generator=to_camel, populate_by_name=True, extra="forbid"
    )
    title: str = Field(min_length=1, max_length=200)
    description: str | None = None
    category: str | None = Field(default=None, max_length=100)
    duration_seconds: int = Field(gt=0)
    cover_image_url: str | None = Field(default=None, max_length=500)
    is_published: bool = False
    status: QuizStatus = QuizStatus.DRAFT
    scoring: ScoringSchema = Field(default_factory=ScoringSchema)
    selection: SelectionSchema = Field(default_factory=SelectionSchema)
    questions: list[QuestionCreate] = Field(default_factory=list)

    @field_validator("cover_image_url")
    @classmethod
    def check_cover_image_url(cls, value):
        return validate_https_url(value)

    @field_validator("title")
    @classmethod
    def validate_title(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Title cannot be blank")
        return value


class QuizUpdate(BaseModel):
    model_config = ConfigDict(
        alias_generator=to_camel, populate_by_name=True, extra="forbid"
    )
    title: str | None = Field(default=None, min_length=1, max_length=200)
    description: str | None = None
    category: str | None = Field(default=None, max_length=100)
    duration_seconds: int | None = Field(default=None, gt=0)
    cover_image_url: str | None = Field(default=None, max_length=500)
    is_published: bool | None = None
    status: QuizStatus | None = None
    scoring: ScoringSchema | None = None
    selection: SelectionSchema | None = None

    @field_validator("cover_image_url")
    @classmethod
    def check_cover_image_url(cls, value):
        return validate_https_url(value)

    @field_validator("title")
    @classmethod
    def validate_title(cls, value: str | None) -> str | None:
        if value is None:
            return None

        value = value.strip()
        if not value:
            raise ValueError("Title cannot be blank")
        return value


class QuizResponse(BaseModel):
    model_config = ConfigDict(
        from_attributes=True,
        alias_generator=to_camel,
        populate_by_name=True,
    )

    id: UUID
    created_by_id: UUID
    created_by: str
    title: str
    description: str | None
    category: str | None
    duration_seconds: int
    question_count: int
    total_points: Decimal
    cover_image_url: str | None
    is_published: bool
    status: QuizStatus
    created_at: datetime


class QuizOwnerDetailResponse(QuizResponse):
    scoring: ScoringSchema
    selection: SelectionSchema
