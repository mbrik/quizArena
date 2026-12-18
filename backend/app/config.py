"""Application configuration loaded exclusively from environment variables."""

from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Runtime settings with safe local defaults (no production secrets)."""

    app_name: str = "QuizArena API"
    app_version: str = "0.1.0"
    app_env: str = "development"
    cors_origins: str = "http://localhost:5173,http://localhost:4173"
    database_url: str = ""
    opentdb_base_url: str = "https://opentdb.com/api.php"
    opentdb_timeout_seconds: int = 8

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
