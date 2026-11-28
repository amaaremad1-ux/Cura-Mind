#!/usr/bin/env python3
"""Append PatientProfiles and MedicalRecords tables."""
import pathlib

f = pathlib.Path('e:/smart health ai new/alembic/versions/001_initial_schema.py')
content = """
    # ---------- PatientProfiles ----------
    op.create_table(
        'patient_profiles',
        sa.Column('id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('user_id', postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column('profile_type', sa.String(length=30), nullable=True),
        sa.Column('first_name', sa.String(length=100), nullable=False),
        sa.Column('last_name', sa.String(length=100), nullable=True),
        sa.Column('sex', sa.String(length=20), nullable=True),
        sa.Column('date_of_birth', sa.DATE(), nullable=True),
        sa.Column('height_cm', sa.Numeric(precision=5, scale=2), nullable=True),
        sa.Column('weight_kg', sa.Numeric(precision=5, scale=2), nullable=True),
        sa.Column('profile_data', postgresql.JSONB(astext_type=sa.Text()), nullable=True),
        sa.Column('consent_version', sa.String(length=30), nullable=True),
        sa.Column('created_at', sa.TIMESTAMP(), server_default=sa.text('now()'), nullable=True),
        sa.Column('updated_at', sa.TIMESTAMP(), server_default=sa.text('now()'), nullable=True),
        sa.ForeignKeyConstraint(['user_id'], ['users.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index('ix_patient_profiles_user_created', 'patient_profiles', ['user_id', 'created_at'])
    op.create_index('ix_patient_profiles_user', 'patient_profiles', ['user_id'])

    # ---------- MedicalRecords ----------
    op.create_table(
        'medical_records',
        sa.Column('id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('patient_profile_id', postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column('record_type', sa.String(length=30), nullable=True),
        sa.Column('title', sa.String(length=255), nullable=True),
        sa.Column('raw_document', sa.Text(), nullable=True),
        sa.Column('content', postgresql.JSONB(astext_type=sa.Text()), nullable=True),
        sa.Column('source', sa.String(length=100), nullable=True),
        sa.Column('department', sa.String(length=30), nullable=True),
        sa.Column('date_recorded', sa.TIMESTAMP(), nullable=True),
        sa.Column('date_extracted', sa.TIMESTAMP(), nullable=True),
        sa.Column('status', sa.String(length=20), nullable=True),
        sa.Column('created_at', sa.TIMESTAMP(), server_default=sa.text('now()'), nullable=True),
        sa.Column('updated_at', sa.TIMESTAMP(), server_default=sa.text('now()'), nullable=True),
        sa.ForeignKeyConstraint(['patient_profile_id'], ['patient_profiles.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index('ix_medical_records_patient', 'medical_records', ['patient_profile_id', 'date_recorded'])
    op.create_index('ix_medical_records_status', 'medical_records', ['extraction_status'])

"""
with open(f, 'a', encoding='utf-8') as fh:
    fh.write(content)
print('Append done, size:', len(content), 'chars')
