#!/usr/bin/env python3
"""Write the header of the Alembic migration file (first write)."""
import pathlib

f = pathlib.Path('e:/smart health ai new/alembic/versions/001_initial_schema.py')
content = """# Migration: 001_initial_schema

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = '001_initial_schema'
down_revision = None
branch_labels = None
depends_on = None


def upgrade():
    # ---------- Users ----------
    op.create_table(
        'users',
        sa.Column('id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('email', sa.String(length=255), nullable=False),
        sa.Column('password_hash', sa.String(length=255), nullable=False),
        sa.Column('role', sa.String(length=20), nullable=True),
        sa.Column('first_name', sa.String(length=100), nullable=True),
        sa.Column('last_name', sa.String(length=100), nullable=True),
        sa.Column('institution', sa.String(length=255), nullable=True),
        sa.Column('created_at', sa.TIMESTAMP(), server_default=sa.text('now()'), nullable=True),
        sa.Column('updated_at', sa.TIMESTAMP(), server_default=sa.text('now()'), nullable=True),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('email'),
    )
    op.create_check_constraint('check_users_role', 'users', "role IN ('admin','clinician','researcher','patient','site_admin')")

"""
f.write_text(content, encoding='utf-8')
print('Header written, size:', len(content), 'chars')
