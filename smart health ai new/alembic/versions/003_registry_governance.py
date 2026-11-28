"""Add structured model governance metadata to the existing registry."""

from alembic import op
import sqlalchemy as sa


revision = "003_registry_governance"
down_revision = "002_app_state_registry"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("registry_entries", sa.Column("governance", sa.JSON(), nullable=True))


def downgrade():
    op.drop_column("registry_entries", "governance")
