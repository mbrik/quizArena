from decimal import Decimal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

from app.models.enums import QuestionDifficulty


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


class QuestionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    quiz_id: UUID
    prompt: str
    weight: Decimal
    difficulty: QuestionDifficulty
    image_url: str | None
    position: int
