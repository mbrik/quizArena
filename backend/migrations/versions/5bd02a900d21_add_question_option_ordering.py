"""add question option ordering

Revision ID: 5bd02a900d21
Revises: cfc305a6bb5a
Create Date: 2026-12-24 16:35:10.867159

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "5bd02a900d21"
down_revision: str | Sequence[str] | None = "cfc305a6bb5a"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "question_options",
        sa.Column("position", sa.Integer(), nullable=True),
    )

    op.execute(
        """
        WITH ordered_options AS (
            SELECT
                id,
                ROW_NUMBER() OVER (
                    PARTITION BY question_id
                    ORDER BY id
                ) - 1 AS option_position
            FROM question_options
        )
        UPDATE question_options
        SET position = ordered_options.option_position
        FROM ordered_options
        WHERE question_options.id = ordered_options.id
        """
    )

    op.alter_column(
        "question_options",
        "position",
        existing_type=sa.Integer(),
        nullable=False,
    )


def downgrade() -> None:
    op.drop_column("question_options", "position")
