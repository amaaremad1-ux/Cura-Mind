"""Add user-owned clinical and research workflow records.

Revision ID: 004_workflow_intelligence
Revises: 003_registry_governance
"""

from alembic import op
import sqlalchemy as sa
import sqlmodel


revision = "004_workflow_intelligence"
down_revision = "003_registry_governance"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "workflows",
        sa.Column("id", sqlmodel.sql.sqltypes.AutoString(), nullable=False),
        sa.Column("template_id", sa.String(length=100), nullable=False),
        sa.Column("template_version", sa.String(length=32), nullable=False),
        sa.Column("title", sa.String(length=240), nullable=False),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("workflow_type", sa.String(length=32), nullable=False),
        sa.Column("status", sa.String(length=24), nullable=False),
        sa.Column("priority", sa.String(length=16), nullable=False),
        sa.Column("owner_user_id", sqlmodel.sql.sqltypes.AutoString(), nullable=False),
        sa.Column("assignee_user_id", sqlmodel.sql.sqltypes.AutoString(), nullable=True),
        sa.Column("patient_profile_id", sqlmodel.sql.sqltypes.AutoString(), nullable=True),
        sa.Column("research_project_id", sqlmodel.sql.sqltypes.AutoString(), nullable=True),
        sa.Column("related_refs", sa.JSON(), nullable=False),
        sa.Column("due_at", sqlmodel.sql.sqltypes.UTCDateTime(), nullable=True),
        sa.Column("revision", sa.Integer(), nullable=False),
        sa.Column("created_at", sqlmodel.sql.sqltypes.UTCDateTime(), nullable=False),
        sa.Column("updated_at", sqlmodel.sql.sqltypes.UTCDateTime(), nullable=False),
        sa.ForeignKeyConstraint(["owner_user_id"], ["users.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["assignee_user_id"], ["users.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["patient_profile_id"], ["patient_profiles.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["research_project_id"], ["research_projects.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_workflows_owner_user_id", "workflows", ["owner_user_id"])
    op.create_index("ix_workflows_assignee_user_id", "workflows", ["assignee_user_id"])

    op.create_table(
        "workflow_tasks",
        sa.Column("id", sqlmodel.sql.sqltypes.AutoString(), nullable=False),
        sa.Column("workflow_id", sqlmodel.sql.sqltypes.AutoString(), nullable=False),
        sa.Column("title", sa.String(length=240), nullable=False),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("task_type", sa.String(length=32), nullable=False),
        sa.Column("status", sa.String(length=24), nullable=False),
        sa.Column("priority", sa.String(length=16), nullable=False),
        sa.Column("owner_user_id", sqlmodel.sql.sqltypes.AutoString(), nullable=False),
        sa.Column("assignee_user_id", sqlmodel.sql.sqltypes.AutoString(), nullable=True),
        sa.Column("related_refs", sa.JSON(), nullable=False),
        sa.Column("due_at", sqlmodel.sql.sqltypes.UTCDateTime(), nullable=True),
        sa.Column("revision", sa.Integer(), nullable=False),
        sa.Column("created_at", sqlmodel.sql.sqltypes.UTCDateTime(), nullable=False),
        sa.Column("updated_at", sqlmodel.sql.sqltypes.UTCDateTime(), nullable=False),
        sa.ForeignKeyConstraint(["workflow_id"], ["workflows.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["owner_user_id"], ["users.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["assignee_user_id"], ["users.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_workflow_tasks_workflow_id", "workflow_tasks", ["workflow_id"])
    op.create_index("ix_workflow_tasks_assignee_user_id", "workflow_tasks", ["assignee_user_id"])


def downgrade():
    op.drop_index("ix_workflow_tasks_assignee_user_id", table_name="workflow_tasks")
    op.drop_index("ix_workflow_tasks_workflow_id", table_name="workflow_tasks")
    op.drop_table("workflow_tasks")
    op.drop_index("ix_workflows_assignee_user_id", table_name="workflows")
    op.drop_index("ix_workflows_owner_user_id", table_name="workflows")
    op.drop_table("workflows")
