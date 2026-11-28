#!/usr/bin/env python3
"""Append Datasets, DatasetRecords, MedicalReferences."""
import pathlib

f = pathlib.Path('e:/smart health ai new/alembic/versions/001_initial_schema.py')
content = """

    # ---------- Datasets ----------
    op.create_table(
        'datasets',
        sa.Column('id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('name', sa.String(length=255), nullable=False),
        sa.Column('source', sa.String(length=150), nullable=False),
        sa.Column('official_url', sa.Text(), nullable=True),
        sa.Column('license', sa.String(length=100), nullable=True),
        sa.Column('access_requirements', sa.Text(), nullable=True),
        sa.Column('record_count', sa.BigInteger(), nullable=True),
        sa.Column('patient_count', sa.BigInteger(), nullable=True),
        sa.Column('feature_count', sa.Integer(), nullable=True),
        sa.Column('disease_category', sa.String(length=50), nullable=True),
        sa.Column('collection_period', sa.String(length=100), nullable=True),
        sa.Column('geographic_representation', sa.String(length=200), nullable=True),
        sa.Column('missing_value_pct', sa.Numeric(precision=5, scale=2), nullable=True),
        sa.Column('duplicate_pct', sa.Numeric(precision=5, scale=2), nullable=True),
        sa.Column('quality_score', sa.Numeric(precision=3, scale=2), nullable=True),
        sa.Column('intended_use', sa.Text(), nullable=True),
        sa.Column('limitations', sa.Text(), nullable=True),
        sa.Column('version', sa.String(length=30), nullable=True),
        sa.Column('created_at', sa.TIMESTAMP(), server_default=sa.text('now()'), nullable=True),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('name'),
    )

    # ---------- DatasetRecords ----------
    op.create_table(
        'dataset_records',
        sa.Column('id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('dataset_id', postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column('record_id', sa.String(length=100), nullable=False),
        sa.Column('patient_id', sa.String(length=100), nullable=True),
        sa.Column('visit_id', sa.String(length=100), nullable=True),
        sa.Column('measurement_ids', postgresql.ARRAY(sa.String(length=100)), nullable=True),
        sa.Column('source_row', postgresql.JSONB(astext_type=sa.Text()), nullable=True),
        sa.Column('created_at', sa.TIMESTAMP(), server_default=sa.text('now()'), nullable=True),
        sa.ForeignKeyConstraint(['dataset_id'], ['datasets.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
    )

    # ---------- MedicalReferences ----------
    op.create_table(
        'medical_references',
        sa.Column('id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('title', sa.String(length=500), nullable=False),
        sa.Column('authors', sa.Text(), nullable=True),
        sa.Column('journal', sa.String(length=150), nullable=True),
        sa.Column('year', sa.Integer(), nullable=True),
        sa.Column('doi', sa.String(length=100), nullable=True),
        sa.Column('pmid', sa.String(length=20), nullable=True),
        sa.Column('pmcid', sa.String(length=20), nullable=True),
        sa.Column('url', sa.Text(), nullable=True),
        sa.Column('evidence_type', sa.String(length=50), nullable=True),
        sa.Column('source_db', sa.String(length=50), nullable=True),
        sa.Column('abstract', sa.Text(), nullable=True),
        sa.Column('embedding', postgresql.VECTOR(length=768), nullable=True),
        sa.Column('created_at', sa.TIMESTAMP(), server_default=sa.text('now()'), nullable=True),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('doi'),
    )
    op.create_index('ix_references_pmid', 'medical_references', ['pmid'])
    op.create_index('ix_references_source_db', 'medical_references', ['source_db'])
"""
with open(f, 'a', encoding='utf-8') as fh:
    fh.write(content)
print('Append 4b done, size:', len(content), 'chars')
