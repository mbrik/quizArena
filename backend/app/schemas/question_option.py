from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class QuestionOptionCreate(BaseModel):
    label: str = Field(min_length=1)
    is_correct: bool = False


class QuestionOptionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    question_id: UUID
    label: str
    is_correct: bool
