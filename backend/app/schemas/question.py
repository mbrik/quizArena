from decimal import Decimal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.models.enums import QuestionDifficulty
from app.schemas.quiz import validate_https_url


class QuestionCreate(BaseModel):
    prompt: str = Field(min_length=1)
    weight: Decimal = Field(
        default=Decimal("1.00"),
        gt=0,
        max_digits=8,
        decimal_places=2,
    )
    difficulty: QuestionDifficulty
    image_url: str | None = Field(default=None, max_length=500)
    position: int = Field(ge=0)

    @field_validator("image_url")
    @classmethod
    def check_image_url(cls, value: str | None) -> str | None:
        return validate_https_url(value)


class QuestionUpdate(BaseModel):
    prompt: str | None = Field(default=None, min_length=1)
    weight: Decimal | None = Field(
        default=None,
        gt=0,
        max_digits=8,
        decimal_places=2,
    )
    difficulty: QuestionDifficulty | None = None
    image_url: str | None = Field(default=None, max_length=500)
    position: int | None = Field(default=None, ge=0)

    @field_validator("image_url")
    @classmethod
    def check_image_url(cls, value: str | None) -> str | None:
        return validate_https_url(value)


class QuestionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    quiz_id: UUID
    prompt: str
    weight: Decimal
    difficulty: QuestionDifficulty
    image_url: str | None
    position: int
