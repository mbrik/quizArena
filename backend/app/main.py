# QuizArena FastAPI application.

from datetime import UTC, datetime

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from app.api.v1.auth import router as auth_router
from app.api.v1.endpoints.attempts import router as attempts_router
from app.api.v1.endpoints.questions import router as questions_router
from app.api.v1.endpoints.quizzes import router as quizzes_router
from app.config import get_settings

settings = get_settings()

app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    description="QuizArena API — Authentication and quiz management.",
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
    # Build deterministic health response payload.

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
    # Liveness endpoint.
    return build_health_payload()


@app.get("/", tags=["System"])
def root() -> dict[str, str]:
    # Friendly root pointer to interactive OpenAPI docs.
    return {
        "service": settings.app_name,
        "docs": "/docs",
        "health": "/health",
    }


app.include_router(auth_router, prefix="/api/v1")
app.include_router(quizzes_router, prefix="/api/v1")
app.include_router(questions_router, prefix="/api/v1")
app.include_router(attempts_router, prefix="/api/v1")
