from decimal import Decimal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.models.enums import QuestionDifficulty
from app.schemas.common import to_camel, validate_https_url


class QuestionOptionInput(BaseModel):
    label: str = Field(min_length=1)
    model_config = ConfigDict(
        alias_generator=to_camel,
        populate_by_name=True,
        extra="forbid",
    )


class QuestionCreate(BaseModel):
    model_config = ConfigDict(
        alias_generator=to_camel,
        populate_by_name=True,
        extra="forbid",
    )
    prompt: str = Field(min_length=1)
    options: list[QuestionOptionInput] = Field(min_length=4, max_length=4)
    correct_index: int = Field(
        ge=0,
        le=3,
        validation_alias="correctIndex",
    )
    weight: Decimal = Field(
        default=Decimal("1.00"),
        gt=0,
        le=20,
        max_digits=8,
        decimal_places=2,
    )
    difficulty: QuestionDifficulty
    image_url: str | None = Field(default=None, max_length=500)

    @field_validator("image_url")
    @classmethod
    def check_image_url(cls, value):
        return validate_https_url(value)

    @model_validator(mode="after")
    def validate_options(self):
        labels = [option.label.strip() for option in self.options]
        if any(not label for label in labels) or len(set(labels)) != 4:
            raise ValueError("Options must be four distinct non-empty labels")
        return self

    @field_validator("prompt")
    @classmethod
    def validate_prompt(cls, value: str | None) -> str | None:
        if value is None:
            return value

        value = value.strip()
        if not value:
            raise ValueError("Prompt cannot be blank")
        return value


class QuestionUpdate(BaseModel):
    model_config = ConfigDict(
        alias_generator=to_camel,
        populate_by_name=True,
        extra="forbid",
    )
    prompt: str | None = Field(default=None, min_length=1)
    options: list[QuestionOptionInput] | None = Field(
        default=None, min_length=4, max_length=4
    )
    correct_index: int | None = Field(
        default=None,
        ge=0,
        le=3,
        validation_alias="correctIndex",
    )
    weight: Decimal | None = Field(
        default=None, gt=0, le=20, max_digits=8, decimal_places=2
    )
    difficulty: QuestionDifficulty | None = None
    image_url: str | None = Field(default=None, max_length=500)

    @field_validator("image_url")
    @classmethod
    def check_image_url(cls, value):
        return validate_https_url(value)

    @model_validator(mode="after")
    def validate_options(self):
        if self.options is not None:
            labels = [option.label.strip() for option in self.options]
            if any(not label for label in labels) or len(set(labels)) != 4:
                raise ValueError("Options must be four distinct non-empty labels")
            if self.correct_index is None:
                raise ValueError("correctIndex is required when options change")
        return self

    @field_validator("prompt")
    @classmethod
    def validate_prompt(cls, value: str | None) -> str | None:
        if value is None:
            return value

        value = value.strip()
        if not value:
            raise ValueError("Prompt cannot be blank")
        return value


class QuestionOptionResponse(BaseModel):
    id: UUID
    label: str


class QuestionResponse(BaseModel):
    model_config = ConfigDict(
        from_attributes=True,
        alias_generator=to_camel,
        populate_by_name=True,
    )

    id: UUID
    prompt: str
    options: list[QuestionOptionResponse]
    correct_index: int = Field(serialization_alias="correctIndex")
    weight: Decimal
    difficulty: QuestionDifficulty
    image_url: str | None = Field(serialization_alias="imageUrl")
    position: int
