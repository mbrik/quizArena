from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class QuizCreate(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    description: str | None = None
    category: str | None = Field(default=None, max_length=100)
    duration_seconds: int = Field(gt=0)
    cover_image_url: str | None = Field(default=None, max_length=500)


class QuizUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=200)
    description: str | None = None
    category: str | None = Field(default=None, max_length=100)
    duration_seconds: int | None = Field(default=None, gt=0)
    cover_image_url: str | None = Field(default=None, max_length=500)


class QuizResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    created_by_id: UUID
    title: str
    description: str | None
    category: str | None
    duration_seconds: int
    cover_image_url: str | None
    is_published: bool
    created_at: datetime
