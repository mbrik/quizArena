# Application configuration loaded from environment variables.

from functools import lru_cache

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    # Application settings.

    app_name: str = "QuizArena API"
    app_version: str = "0.1.0"
    app_env: str = "development"
    cors_origins: str = "http://localhost:5173,http://localhost:4173"
    database_url: str = ""
    jwt_secret_key: str = "development-only-secret-change-before-deployment"
    jwt_access_token_expire_minutes: int = 30
    registration_rate_limit_requests: int = Field(default=5, gt=0)
    registration_rate_limit_window_seconds: int = Field(default=900, gt=0)
    opentdb_base_url: str = "https://opentdb.com/api.php"
    opentdb_timeout_seconds: int = 8

    # Demo account settings used by the database seed script.
    demo_teacher_email: str = "teacher@quizarena.dev"
    demo_teacher_password: str = ""
    demo_teacher_name: str = "Demo Teacher"

    demo_student_email: str = "student@quizarena.dev"
    demo_student_password: str = ""
    demo_student_name: str = "Demo Student"

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def cors_origin_list(self) -> list[str]:
        return [
            origin.strip() for origin in self.cors_origins.split(",") if origin.strip()
        ]


@lru_cache
def get_settings() -> Settings:
    return Settings()
