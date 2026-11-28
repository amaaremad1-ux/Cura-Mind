#!/usr/bin/env python3
"""Append AIModels, ModelVersions, Predictions, PredictionExplanations."""
import pathlib

f = pathlib.Path('e:/smart health ai new/alembic/versions/001_initial_schema.py')
content = """
    # ---------- AIModels ----------
    op.create_table(
        'ai_models',
        sa.Column('id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('model_name', sa.String(length=120), nullable=False),
        sa.Column('disease', sa.String(length=150), nullable=True),
        sa.Column('architecture', sa.String(length=100), nullable=True),
        sa.Column('dataset_name', sa.String(length=255), nullable=True),
        sa.Column('target_variable', sa.String(length=150), nullable=True),
        sa.Column('features', postgresql.ARRAY(sa.Text()), nullable=True),
        sa.Column('training_population', sa.String(length=255), nullable=True),
        sa.Column('validation_population', sa.String(length=255), nullable=True),
        sa.Column('sensitivity', sa.Numeric(precision=5, scale=4), nullable=True),
        sa.Column('specificity', sa.Numeric(precision=5, scale=4), nullable=True),
        sa.Column('precision', sa.Numeric(precision=5, scale=4), nullable=True),
        sa.Column('recall', sa.Numeric(precision=5, scale=4), nullable=True),
        sa.Column('f1_score', sa.Numeric(precision=5, scale=4), nullable=True),
        sa.Column('auroc', sa.Numeric(precision=5, scale=4), nullable=True),
        sa.Column('auprc', sa.Numeric(precision=5, scale=4), nullable=True),
        sa.Column('calibration', sa.Text(), nullable=True),
        sa.Column('model_version', sa.String(length=30), nullable=True),
        sa.Column('training_date', sa.TIMESTAMP(), nullable=True),
        sa.Column('validation_date', sa.TIMESTAMP(), nullable=True),
        sa.Column('status', sa.String(length=20), nullable=True),
        sa.Column('limitations', sa.Text(), nullable=True),
        sa.Column('created_at', sa.TIMESTAMP(), server_default=sa.text('now()'), nullable=True),
        sa.Column('updated_at', sa.TIMESTAMP(), server_default=sa.text('now()'), nullable=True),
        sa.PrimaryKeyConstraint('id'),
    )

    # ---------- ModelVersions ----------
    op.create_table(
        'model_versions',
        sa.Column('id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('model_id', postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column('version', sa.String(length=30), nullable=False),
        sa.Column('architecture', sa.String(length=100), nullable=True),
        sa.Column('hyperparameters', postgresql.JSONB(astext_type=sa.Text()), nullable=True),
        sa.Column('training_date', sa.TIMESTAMP(), nullable=True),
        sa.Column('random_seed', sa.Integer(), nullable=True),
        sa.Column('created_at', sa.TIMESTAMP(), server_default=sa.text('now()'), nullable=True),
        sa.ForeignKeyConstraint(['model_id'], ['ai_models.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
    )

    # ---------- Predictions ----------
    op.create_table(
        'predictions',
        sa.Column('id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('patient_profile_id', postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column('model_id', postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column('model_version_id', postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column('prediction_type', sa.String(length=50), nullable=False),
        sa.Column('value', sa.Numeric(), nullable=False),
        sa.Column('confidence', sa.Numeric(precision=5, scale=4), nullable=False),
        sa.Column('timestamp', sa.TIMESTAMP(), nullable=False),
        sa.Column('request_data', postgresql.JSONB(astext_type=sa.Text()), nullable=True),
        sa.Column('status', sa.String(length=20), nullable=True),
        sa.Column('created_at', sa.TIMESTAMP(), server_default=sa.text('now()'), nullable=True),
        sa.ForeignKeyConstraint(['patient_profile_id'], ['patient_profiles.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['model_id'], ['ai_models.id'], ondelete='SET NULL'),
        sa.ForeignKeyConstraint(['model_version_id'], ['model_versions.id'], ondelete='SET NULL'),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index('ix_predictions_patient', 'predictions', ['patient_profile_id', 'timestamp'])
    op.create_index('ix_predictions_model', 'predictions', ['model_id'])

    # ---------- PredictionExplanations ----------
    op.create_table(
        'prediction_explanations',
        sa.Column('id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('prediction_id', postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column('model_version_id', postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column('explanation_type', sa.String(length=30), nullable=True),
        sa.Column('contribution_scores', postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column('variables', postgresql.JSONB(astext_type=sa.Text()), nullable=True),
        sa.Column('confidence_intervals', postgresql.JSONB(astext_type=sa.Text()), nullable=True),
        sa.Column('model_version', sa.String(length=30), nullable=True),
        sa.Column('dataset_provenance', sa.String(length=255), nullable=True),
        sa.Column('validation_info', postgresql.JSONB(astext_type=sa.Text()), nullable=True),
        sa.Column('limitations', sa.Text(), nullable=True),
        sa.Column('created_at', sa.TIMESTAMP(), server_default=sa.text('now()'), nullable=True),
        sa.ForeignKeyConstraint(['prediction_id'], ['predictions.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['model_version_id'], ['model_versions.id'], ondelete='SET NULL'),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index('ix_explanations_pred', 'prediction_explanations', ['prediction_id'])

"""
with open(f, 'a', encoding='utf-8') as fh:
    fh.write(content)
print('Append 5 done, size:', len(content), 'chars')
