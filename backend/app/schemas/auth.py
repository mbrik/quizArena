from uuid import UUID

from pydantic import (
    BaseModel,
    ConfigDict,
    EmailStr,
    Field,
    field_validator,
    model_validator,
)

from app.models.enums import UserRole


class RegistrationRequest(BaseModel):
    model_config = ConfigDict(
        extra="forbid",
        json_schema_extra={
            "allOf": [
                {
                    "if": {
                        "properties": {"role": {"const": UserRole.TEACHER.value}},
                        "required": ["role"],
                    },
                    "then": {
                        "required": ["invitationCode"],
                        "properties": {
                            "invitationCode": {
                                "type": "string",
                                "minLength": 1,
                            }
                        },
                    },
                },
                {
                    "if": {
                        "properties": {"role": {"const": UserRole.STUDENT.value}},
                        "required": ["role"],
                    },
                    "then": {"not": {"required": ["invitationCode"]}},
                },
            ]
        },
    )

    full_name: str = Field(alias="fullName", min_length=2, max_length=100)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    role: UserRole
    invitation_code: str | None = Field(
        default=None,
        alias="invitationCode",
        min_length=1,
    )

    @field_validator("full_name", mode="before")
    @classmethod
    def normalize_full_name(cls, value: object) -> object:
        return value.strip() if isinstance(value, str) else value

    @field_validator("email", mode="before")
    @classmethod
    def normalize_email(cls, value: object) -> object:
        if isinstance(value, str):
            return value.strip().lower()
        return value

    @field_validator("email")
    @classmethod
    def email_fits_database_column(cls, value: EmailStr) -> EmailStr:
        if len(str(value)) > 255:
            raise ValueError("Email must be at most 255 characters")
        return value

    @model_validator(mode="after")
    def validate_invitation_code_for_role(self) -> "RegistrationRequest":
        if self.role == UserRole.TEACHER and self.invitation_code is None:
            raise ValueError("Teacher registration requires an invitation code")
        if self.role == UserRole.STUDENT and self.invitation_code is not None:
            raise ValueError("Student registration must not include an invitation code")
        return self


class LoginRequest(BaseModel):
    email: str
    password: str


class UserResponse(BaseModel):
    model_config = ConfigDict(
        populate_by_name=True,
        from_attributes=True,
    )

    id: UUID
    email: str
    full_name: str = Field(alias="fullName")
    role: str


class LoginResponse(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    access_token: str = Field(alias="accessToken")
    token_type: str = "bearer"
    user: UserResponse
