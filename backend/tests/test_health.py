"""Unit and integration tests for the QuizArena /health stub."""

from fastapi.testclient import TestClient

from app.config import Settings
from app.main import app, build_health_payload

client = TestClient(app)


# --- Unit tests ---


def test_cors_origin_list_parsing() -> None:
    cfg = Settings(cors_origins="https://a.vercel.app, https://b.pages.dev , ")
    assert cfg.cors_origin_list == ["https://a.vercel.app", "https://b.pages.dev"]


def test_build_health_payload_structure() -> None:
    payload = build_health_payload()
    assert payload.status == "ok"
    assert payload.service == "QuizArena API"
    assert payload.server_time_utc.endswith("+00:00")


# --- Integration tests ---


def test_health_endpoint_returns_200() -> None:
    response = client.get("/health")
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ok"
    assert "server_time_utc" in body


def test_versioned_health_endpoint_returns_200() -> None:
    response = client.get("/api/v1/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"


def test_openapi_docs_available() -> None:
    response = client.get("/docs")
    assert response.status_code == 200
    schema = client.get("/openapi.json")
    assert schema.status_code == 200
    assert "/health" in schema.json()["paths"]
