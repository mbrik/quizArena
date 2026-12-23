# Tests for demo account database seeding.

from types import SimpleNamespace

import pytest
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.security import verify_password
from app.db import seed
from app.db.session import Base
from app.models.enums import UserRole
from app.models.user import User


def test_seed_demo_accounts(monkeypatch):
    # Create both demo accounts with correct roles and hashed passwords.

    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )

    testing_session_local = sessionmaker(
        bind=engine,
        autoflush=False,
        autocommit=False,
    )

    Base.metadata.create_all(bind=engine)

    settings = SimpleNamespace(
        demo_teacher_email="teacher@quizarena.local",
        demo_teacher_password="teacher-test-password",
        demo_teacher_name="Demo Teacher",
        demo_student_email="student@quizarena.local",
        demo_student_password="student-test-password",
        demo_student_name="Demo Student",
    )

    monkeypatch.setattr(seed, "SessionLocal", testing_session_local)
    monkeypatch.setattr(seed, "get_settings", lambda: settings)

    try:
        # First run creates both accounts.
        seed.seed_demo_accounts()

        # Second run must not create duplicates.
        seed.seed_demo_accounts()

        with testing_session_local() as db:
            users = db.scalars(select(User)).all()

            assert len(users) == 2

            teacher = db.scalar(
                select(User).where(User.email == settings.demo_teacher_email)
            )
            student = db.scalar(
                select(User).where(User.email == settings.demo_student_email)
            )

            assert teacher is not None
            assert teacher.role == UserRole.TEACHER
            assert teacher.full_name == "Demo Teacher"
            assert verify_password(
                settings.demo_teacher_password,
                teacher.password_hash,
            )

            assert student is not None
            assert student.role == UserRole.STUDENT
            assert student.full_name == "Demo Student"
            assert verify_password(
                settings.demo_student_password,
                student.password_hash,
            )

    finally:
        Base.metadata.drop_all(bind=engine)
        engine.dispose()


def test_seed_rejects_missing_password(monkeypatch):
    settings = SimpleNamespace(
        demo_teacher_email="teacher@quizarena.local",
        demo_teacher_password="",
        demo_teacher_name="Demo Teacher",
        demo_student_email="student@quizarena.local",
        demo_student_password="student-test-password",
        demo_student_name="Demo Student",
    )

    monkeypatch.setattr(seed, "get_settings", lambda: settings)

    with pytest.raises(ValueError, match="DEMO_TEACHER_PASSWORD"):
        seed.seed_demo_accounts()
