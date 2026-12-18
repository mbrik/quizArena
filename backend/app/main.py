"""Minimal FastAPI stub for QuizArena contracts, /health checks, and CI."""

from datetime import UTC, datetime

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from app.config import get_settings

settings = get_settings()

app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    description=(
        "QuizArena (Projet 8) — Timed Assessments & Leaderboards API stub. "
        "Full domain endpoints (auth, quizzes, dirty import, timed attempts, "
        "weighted leaderboard) are implemented by the Backend team."
    ),
    docs_url="/docs",
    redoc_url="/redoc",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class HealthResponse(BaseModel):
    status: str
    service: str
    version: str
    environment: str
    database_configured: bool
    server_time_utc: str


def build_health_payload() -> HealthResponse:
    """Build deterministic health response payload (unit-testable helper)."""
    return HealthResponse(
        status="ok",
        service=settings.app_name,
        version=settings.app_version,
        environment=settings.app_env,
        database_configured=bool(settings.database_url),
        server_time_utc=datetime.now(UTC).isoformat(),
    )


@app.get("/health", response_model=HealthResponse, tags=["System"])
@app.get("/api/v1/health", response_model=HealthResponse, tags=["System"])
def health_check() -> HealthResponse:
    """Liveness endpoint used by Render health checks and frontend cold-start probes."""
    return build_health_payload()


@app.get("/", tags=["System"])
def root() -> dict[str, str]:
    """Friendly root pointer to interactive OpenAPI docs."""
    return {
        "service": settings.app_name,
        "docs": "/docs",
        "health": "/health",
    }
