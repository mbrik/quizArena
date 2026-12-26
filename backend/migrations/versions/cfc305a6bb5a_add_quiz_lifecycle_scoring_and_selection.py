"""add quiz lifecycle scoring and selection

Revision ID: cfc305a6bb5a
Revises: 8ef19751b1bf
Create Date: 2026-12-24 16:27:26.146720

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "cfc305a6bb5a"
down_revision: str | Sequence[str] | None = "8ef19751b1bf"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    quiz_status = sa.Enum("draft", "published", "closed", name="quiz_status")
    quiz_status.create(op.get_bind(), checkfirst=True)

    op.add_column(
        "quizzes",
        sa.Column(
            "status",
            quiz_status,
            nullable=False,
            server_default="draft",
        ),
    )
    op.add_column(
        "quizzes",
        sa.Column(
            "scoring",
            sa.JSON(),
            nullable=False,
            server_default=sa.text("""'{"wrong_answer_penalty": 0}'"""),
        ),
    )
    op.add_column(
        "quizzes",
        sa.Column(
            "selection",
            sa.JSON(),
            nullable=False,
            server_default=sa.text("""'{"mode": "all"}'"""),
        ),
    )


def downgrade() -> None:
    op.drop_column("quizzes", "selection")
    op.drop_column("quizzes", "scoring")
    op.drop_column("quizzes", "status")

    sa.Enum(name="quiz_status").drop(op.get_bind(), checkfirst=True)
