#!/usr/bin/env python3
"""Append ResearchProjects, MedicalDevices, ClinicalTrials, DataCleaningLogs, and downgrade."""
import pathlib

f = pathlib.Path('e:/smart health ai new/alembic/versions/001_initial_schema.py')
content = """

    # ---------- ResearchProjects ----------
    op.create_table(
        'research_projects',
        sa.Column('id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('name', sa.String(length=200), nullable=False),
        sa.Column('principal_investigator', sa.String(length=150), nullable=True),
        sa.Column('institution', sa.String(length=200), nullable=True),
        sa.Column('status', sa.String(length=20), nullable=True),
        sa.Column('principal_investigator_id', postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column('ethical_approval', sa.String(length=100), nullable=True),
        sa.Column('funding_source', sa.String(length=200), nullable=True),
        sa.Column('created_at', sa.TIMESTAMP(), server_default=sa.text('now()'), nullable=True),
        sa.ForeignKeyConstraint(['principal_investigator_id'], ['users.id'], ondelete='SET NULL'),
        sa.PrimaryKeyConstraint('id'),
    )

    # ---------- MedicalDevices ----------
    op.create_table(
        'medical_devices',
        sa.Column('id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('device_name', sa.String(length=200), nullable=False),
        sa.Column('manufacturer', sa.String(length=200), nullable=True),
        sa.Column('intended_purpose', sa.Text(), nullable=True),
        sa.Column('clinical_application', sa.Text(), nullable=True),
        sa.Column('regulatory_status', sa.String(length=100), nullable=True),
        sa.Column('supporting_evidence', sa.Text(), nullable=True),
        sa.Column('limitations', sa.Text(), nullable=True),
        sa.Column('created_at', sa.TIMESTAMP(), server_default=sa.text('now()'), nullable=True),
        sa.PrimaryKeyConstraint('id'),
    )

    # ---------- ClinicalTrials ----------
    op.create_table(
        'clinical_trials',
        sa.Column('id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('nct_id', sa.String(length=50), nullable=False),
        sa.Column('title', sa.String(length=500), nullable=True),
        sa.Column('conditions', postgresql.ARRAY(sa.Text()), nullable=True),
        sa.Column('interventions', postgresql.ARRAY(sa.Text()), nullable=True),
        sa.Column('sponsor', sa.String(length=200), nullable=True),
        sa.Column('phase', sa.String(length=20), nullable=True),
        sa.Column('status', sa.String(length=30), nullable=True),
        sa.Column('locations', postgresql.JSONB(astext_type=sa.Text()), nullable=True),
        sa.Column('url', sa.Text(), nullable=True),
        sa.Column('created_at', sa.TIMESTAMP(), server_default=sa.text('now()'), nullable=True),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('nct_id'),
    )

    # ---------- DataCleaningLogs ----------
    op.create_table(
        'data_cleaning_logs',
        sa.Column('id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('dataset_id', postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column('source', sa.String(length=100), nullable=True),
        sa.Column('original_value', sa.Text(), nullable=True),
        sa.Column('cleaned_value', sa.Text(), nullable=True),
        sa.Column('rule_name', sa.String(length=100), nullable=True),
        sa.Column('timestamp', sa.TIMESTAMP(), nullable=False),
        sa.Column('reason', sa.Text(), nullable=True),
        sa.Column('process_responsible', sa.String(length=100), nullable=True),
        sa.Column('created_at', sa.TIMESTAMP(), server_default=sa.text('now()'), nullable=True),
        sa.ForeignKeyConstraint(['dataset_id'], ['datasets.id'], ondelete='SET NULL'),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index('ix_cleaning_dataset', 'data_cleaning_logs', ['dataset_id'])
    op.create_index('ix_cleaning_timestamp', 'data_cleaning_logs', ['timestamp'])

    # ---------- Downgrade ----------
    op.drop_index('ix_cleaning_timestamp', table_name='data_cleaning_logs')
    op.drop_index('ix_cleaning_dataset', table_name='data_cleaning_logs')
    op.drop_table('data_cleaning_logs')
    op.drop_table('clinical_trials')
    op.drop_table('medical_devices')
    op.drop_table('research_projects')
    op.drop_table('consent_records')
    op.drop_table('audit_logs')
    op.drop_table('notifications')
    op.drop_table('risk_assessments')
    op.drop_table('clinical_scores')
    op.drop_table('validation_reports')
    op.drop_table('prediction_explanations')
    op.drop_table('predictions')
    op.drop_table('model_versions')
    op.drop_table('ai_models')
    op.drop_table('medical_references')
    op.drop_table('dataset_records')
    op.drop_table('datasets')
    op.drop_table('medical_documents')
    op.drop_table('environmental_exposures')
    op.drop_table('family_history')
    op.drop_table('genetic_variants')
    op.drop_table('genes')
    op.drop_table('diseases')
    op.drop_table('biomarkers')
    op.drop_table('laboratory_tests')
    op.drop_table('medical_records')
    op.drop_table('patient_profiles')
    op.drop_table('users')
"""
with open(f, 'a', encoding='utf-8') as fh:
    fh.write(content)
print('Append 7 done, size:', len(content), 'chars')
