import argparse
from datetime import UTC, datetime, timedelta

from app.db.session import SessionLocal
from app.services.auth import create_invitation_code


def positive_hours(value: str) -> int:
    hours = int(value)
    if hours <= 0:
        raise argparse.ArgumentTypeError("must be a positive number of hours")
    return hours


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Create one single-use teacher invitation code."
    )
    parser.add_argument(
        "--expires-in-hours",
        type=positive_hours,
        required=True,
    )
    args = parser.parse_args()

    expires_at = datetime.now(UTC) + timedelta(hours=args.expires_in_hours)
    with SessionLocal() as db:
        code = create_invitation_code(db, expires_at)

    print(code)


if __name__ == "__main__":
    main()
