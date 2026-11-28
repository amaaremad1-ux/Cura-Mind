#!/usr/bin/env python3
"""Append FamilyHistory, EnvironmentalExposures, MedicalDocuments."""
import pathlib

f = pathlib.Path('e:/smart health ai new/alembic/versions/001_initial_schema.py')
content = """
    # ---------- FamilyHistory ----------
    op.create_table(
        'family_history',
        sa.Column('id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('patient_profile_id', postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column('relative_name', sa.String(length=100), nullable=True),
        sa.Column('relationship', sa.String(length=30), nullable=True),
        sa.Column('condition', sa.String(length=150), nullable=True),
        sa.Column('age_diagnosed', sa.Integer(), nullable=True),
        sa.Column('notes', sa.Text(), nullable=True),
        sa.Column('created_at', sa.TIMESTAMP(), server_default=sa.text('now()'), nullable=True),
        sa.ForeignKeyConstraint(['patient_profile_id'], ['patient_profiles.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['condition'], ['diseases.name'], ondelete='SET NULL'),
        sa.PrimaryKeyConstraint('id'),
    )

    # ---------- EnvironmentalExposures ----------
    op.create_table(
        'environmental_exposures',
        sa.Column('id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('patient_profile_id', postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column('exposure_type', sa.String(length=50), nullable=True),
        sa.Column('location', sa.String(length=200), nullable=True),
        sa.Column('start_date', sa.DATE(), nullable=True),
        sa.Column('end_date', sa.DATE(), nullable=True),
        sa.Column('duration_months', sa.Integer(), nullable=True),
        sa.Column('severity', sa.String(length=20), nullable=True),
        sa.Column('notes', sa.Text(), nullable=True),
        sa.Column('created_at', sa.TIMESTAMP(), server_default=sa.text('now()'), nullable=True),
        sa.ForeignKeyConstraint(['patient_profile_id'], ['patient_profiles.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
    )

    # ---------- MedicalDocuments ----------
    op.create_table(
        'medical_documents',
        sa.Column('id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('patient_profile_id', postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column('document_type', sa.String(length=30), nullable=True),
        sa.Column('file_name', sa.String(length=255), nullable=False),
        sa.Column('content_type', sa.String(length=100), nullable=True),
        sa.Column('object_key', sa.String(length=500), nullable=True),
        sa.Column('file_size_bytes', sa.BigInteger(), nullable=True),
        sa.Column('sha256', sa.String(length=64), nullable=True),
        sa.Column('extraction_status', sa.String(length=20), nullable=True),
        sa.Column('extraction_notes', sa.Text(), nullable=True),
        sa.Column('created_at', sa.TIMESTAMP(), server_default=sa.text('now()'), nullable=True),
        sa.Column('updated_at', sa.TIMESTAMP(), server_default=sa.text('now()'), nullable=True),
        sa.ForeignKeyConstraint(['patient_profile_id'], ['patient_profiles.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
    )
"""
with open(f, 'a', encoding='utf-8') as fh:
    fh.write(content)
print('Append 4a done, size:', len(content), 'chars')
