"""Add invitation codes and normalized email uniqueness.

Revision ID: 2a7f4b81c6d3
Revises: 5bd02a900d21
Create Date: 2027-01-01 20:00:00
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "2a7f4b81c6d3"
down_revision: str | Sequence[str] | None = "5bd02a900d21"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_index(
        "uq_users_email_lower",
        "users",
        [sa.text("lower(email)")],
        unique=True,
    )
    op.create_table(
        "invitation_codes",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("code_hash", sa.String(length=64), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("consumed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("consumed_by_user_id", sa.Uuid(), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint(
            "(consumed_at IS NULL) = (consumed_by_user_id IS NULL)",
            name="ck_invitation_codes_consumption_pair",
        ),
        sa.ForeignKeyConstraint(
            ["consumed_by_user_id"],
            ["users.id"],
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "uq_invitation_codes_code_hash",
        "invitation_codes",
        ["code_hash"],
        unique=True,
    )


def downgrade() -> None:
    op.drop_index("uq_invitation_codes_code_hash", table_name="invitation_codes")
    op.drop_table("invitation_codes")
    op.drop_index("uq_users_email_lower", table_name="users")
