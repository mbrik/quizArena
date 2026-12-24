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


def validate_https_url(value: str | None) -> str | None:
    if value is not None and not value.startswith("https://"):
        raise ValueError("Media URLs must use HTTPS")
    return value


class ScoringSchema(BaseModel):
    wrong_answer_penalty: Decimal = Field(
        default=Decimal("0"), ge=0, max_digits=8, decimal_places=2
    )


class SelectionSchema(BaseModel):
    mode: Literal["all", "byDifficulty"] = "all"
    easy: int | None = Field(default=None, ge=0)
    medium: int | None = Field(default=None, ge=0)
    hard: int | None = Field(default=None, ge=0)

    @model_validator(mode="after")
    def validate_difficulty_selection(self):
        if self.mode == "byDifficulty":
            quotas = (self.easy, self.medium, self.hard)

            if any(quota is None for quota in quotas):
                raise ValueError("All difficulty quotas are required for byDifficulty")

            if sum(quotas) == 0:
                raise ValueError(
                    "At least one difficulty quota must be greater than zero"
                )

        return self


class QuizCreate(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    description: str | None = None
    category: str | None = Field(default=None, max_length=100)
    duration_seconds: int = Field(gt=0)
    cover_image_url: str | None = Field(default=None, max_length=500)
    is_published: bool = False
    status: QuizStatus = QuizStatus.DRAFT
    scoring: ScoringSchema = Field(default_factory=ScoringSchema)
    selection: SelectionSchema = Field(default_factory=SelectionSchema)

    @field_validator("cover_image_url")
    @classmethod
    def check_cover_image_url(cls, value):
        return validate_https_url(value)


class QuizUpdate(BaseModel):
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


class QuizResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True, populate_by_name=True)

    id: UUID
    created_by_id: UUID = Field(serialization_alias="createdById")
    title: str
    description: str | None
    category: str | None
    duration_seconds: int = Field(serialization_alias="durationSeconds")
    cover_image_url: str | None = Field(serialization_alias="coverImageUrl")
    is_published: bool = Field(serialization_alias="isPublished")
    status: QuizStatus
    scoring: ScoringSchema
    selection: SelectionSchema
    created_at: datetime = Field(serialization_alias="createdAt")
