#!/usr/bin/env python3
"""Write part 2 of the Alembic migration file."""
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

    # ---------- LaboratoryTests ----------
    op.create_table(
        'laboratory_tests',
        sa.Column('id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('patient_profile_id', postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column('test_name', sa.String(length=200), nullable=False),
        sa.Column('value', sa.Numeric(), nullable=True),
        sa.Column('unit', sa.String(length=20), nullable=True),
        sa.Column('reference_range', sa.String(length=200), nullable=True),
        sa.Column('lab_code', sa.String(length=50), nullable=True),
        sa.Column('date_performed', sa.TIMESTAMP(), nullable=True),
        sa.Column('source', sa.String(length=200), nullable=True),
        sa.Column('notes', sa.Text(), nullable=True),
        sa.Column('created_at', sa.TIMESTAMP(), server_default=sa.text('now()'), nullable=True),
        sa.ForeignKeyConstraint(['patient_profile_id'], ['patient_profiles.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index('ix_labs_patient_date', 'laboratory_tests', ['patient_profile_id', 'date_performed'])

    # ---------- Biomarkers ----------
    op.create_table(
        'biomarkers',
        sa.Column('id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('patient_profile_id', postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column('name', sa.String(length=100), nullable=False),
        sa.Column('value', sa.Numeric(), nullable=False),
        sa.Column('unit', sa.String(length=20), nullable=False),
        sa.Column('reference_range', sa.String(length=100), nullable=True),
        sa.Column('date_measured', sa.TIMESTAMP(), nullable=False),
        sa.Column('trend_index', sa.Integer(), nullable=True),
        sa.Column('creator', sa.String(length=100), nullable=True),
        sa.Column('created_at', sa.TIMESTAMP(), server_default=sa.text('now()'), nullable=True),
        sa.ForeignKeyConstraint(['patient_profile_id'], ['patient_profiles.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index('ix_biomarkers_patient_date', 'biomarkers', ['patient_profile_id', 'date_measured'])
"""
f.write_text(content, encoding='utf-8')
print('Part 2 appended:', len(content), 'chars')
