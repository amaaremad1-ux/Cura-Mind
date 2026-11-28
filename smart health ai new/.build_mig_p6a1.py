#!/usr/bin/env python3
"""Append ValidationReports, ClinicalScores, RiskAssessments."""
import pathlib

f = pathlib.Path('e:/smart health ai new/alembic/versions/001_initial_schema.py')
content = """
    # ---------- ValidationReports ----------
    op.create_table(
        'validation_reports',
        sa.Column('id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('model_id', postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column('validation_type', sa.String(length=30), nullable=True),
        sa.Column('dataset_source', sa.String(length=255), nullable=True),
        sa.Column('population', sa.String(length=255), nullable=True),
        sa.Column('sensitivity', sa.Numeric(precision=5, scale=4), nullable=True),
        sa.Column('specificity', sa.Numeric(precision=5, scale=4), nullable=True),
        sa.Column('auroc', sa.Numeric(precision=5, scale=4), nullable=True),
        sa.Column('auprc', sa.Numeric(precision=5, scale=4), nullable=True),
        sa.Column('report_url', sa.Text(), nullable=True),
        sa.Column('status', sa.String(length=20), nullable=True),
        sa.Column('created_at', sa.TIMESTAMP(), server_default=sa.text('now()'), nullable=True),
        sa.ForeignKeyConstraint(['model_id'], ['ai_models.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
    )

    # ---------- ClinicalScores ----------
    op.create_table(
        'clinical_scores',
        sa.Column('id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('patient_profile_id', postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column('score_type', sa.String(length=30), nullable=True),
        sa.Column('score_value', sa.Numeric(), nullable=True),
        sa.Column('components', postgresql.JSONB(astext_type=sa.Text()), nullable=True),
        sa.Column('published_cutoffs', sa.String(length=200), nullable=True),
        sa.Column('computed_at', sa.TIMESTAMP(), nullable=False),
        sa.Column('inputs', postgresql.JSONB(astext_type=sa.Text()), nullable=True),
        sa.Column('created_at', sa.TIMESTAMP(), server_default=sa.text('now()'), nullable=True),
        sa.ForeignKeyConstraint(['patient_profile_id'], ['patient_profiles.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index('ix_scores_patient', 'clinical_scores', ['patient_profile_id', 'score_type', 'computed_at'])

    # ---------- RiskAssessments ----------
    op.create_table(
        'risk_assessments',
        sa.Column('id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('patient_profile_id', postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column('score_type', sa.String(length=30), nullable=True),
        sa.Column('score_value', sa.Numeric(), nullable=True),
        sa.Column('prediction_id', postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column('created_at', sa.TIMESTAMP(), server_default=sa.text('now()'), nullable=True),
        sa.Column('updated_at', sa.TIMESTAMP(), server_default=sa.text('now()'), nullable=True),
        sa.ForeignKeyConstraint(['patient_profile_id'], ['patient_profiles.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['prediction_id'], ['predictions.id'], ondelete='SET NULL'),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index('ix_risk_patient', 'risk_assessments', ['patient_profile_id', 'created_at'])

"""
with open(f, 'a', encoding='utf-8') as fh:
    fh.write(content)
print('Append 6a done, size:', len(content), 'chars')
