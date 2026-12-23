# Seed the database with demo teacher and student accounts.

from sqlalchemy import select

from app.config import get_settings
from app.core.security import hash_password
from app.db.session import SessionLocal
from app.models.enums import UserRole
from app.models.user import User


def seed_demo_accounts() -> None:
    # Create demo accounts when they do not already exist.

    settings = get_settings()

    required_passwords = {
        "DEMO_TEACHER_PASSWORD": settings.demo_teacher_password,
        "DEMO_STUDENT_PASSWORD": settings.demo_student_password,
    }

    missing = [
        name for name, password in required_passwords.items() if not password.strip()
    ]

    if missing:
        raise ValueError(
            "Missing required environment variables: " + ", ".join(missing)
        )

    if settings.demo_teacher_email.lower() == settings.demo_student_email.lower():
        raise ValueError("Teacher and student demo emails must be different.")

    accounts = [
        {
            "email": settings.demo_teacher_email.lower(),
            "password": settings.demo_teacher_password,
            "full_name": settings.demo_teacher_name,
            "role": UserRole.TEACHER,
        },
        {
            "email": settings.demo_student_email.lower(),
            "password": settings.demo_student_password,
            "full_name": settings.demo_student_name,
            "role": UserRole.STUDENT,
        },
    ]

    with SessionLocal.begin() as db:
        for account in accounts:
            existing_user = db.scalar(
                select(User).where(User.email == account["email"])
            )

            if existing_user is not None:
                print(f"Already exists: {account['email']}")
                continue

            user = User(
                email=account["email"],
                password_hash=hash_password(account["password"]),
                full_name=account["full_name"],
                role=account["role"],
            )

            db.add(user)
            print(f"Created {account['role'].value}: {account['email']}")

    print("Demo account seeding completed.")


if __name__ == "__main__":
    seed_demo_accounts()
