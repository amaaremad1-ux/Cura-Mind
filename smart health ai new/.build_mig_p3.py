#!/usr/bin/env python3
"""Append LaboratoryTests, Biomarkers, Diseases, Genes, GeneticVariants."""
import pathlib

f = pathlib.Path('e:/smart health ai new/alembic/versions/001_initial_schema.py')
content = """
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

    # ---------- Diseases ----------
    op.create_table(
        'diseases',
        sa.Column('id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('name', sa.String(length=150), nullable=False),
        sa.Column('icd10_code', sa.String(length=20), nullable=True),
        sa.Column('omim_id', sa.String(length=20), nullable=True),
        sa.Column('meSH_terms', postgresql.ARRAY(sa.Text()), nullable=True),
        sa.Column('category', sa.String(length=50), nullable=True),
        sa.Column('created_at', sa.TIMESTAMP(), server_default=sa.text('now()'), nullable=True),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('name'),
        sa.UniqueConstraint('icd10_code'),
    )

    # ---------- Genes ----------
    op.create_table(
        'genes',
        sa.Column('id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('symbol', sa.String(length=50), nullable=False),
        sa.Column('name', sa.String(length=255), nullable=True),
        sa.Column('chromosome', sa.String(length=20), nullable=True),
        sa.Column('start_pos', sa.BigInteger(), nullable=True),
        sa.Column('end_pos', sa.BigInteger(), nullable=True),
        sa.Column('source', sa.String(length=50), nullable=True),
        sa.Column('created_at', sa.TIMESTAMP(), server_default=sa.text('now()'), nullable=True),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('symbol'),
    )

    # ---------- GeneticVariants ----------
    op.create_table(
        'genetic_variants',
        sa.Column('id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('gene_id', postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column('variant_id', sa.String(length=100), nullable=False),
        sa.Column('clinvar_id', sa.String(length=50), nullable=True),
        sa.Column('clinical_significance', sa.String(length=30), nullable=True),
        sa.Column('genotype', sa.String(length=50), nullable=True),
        sa.Column('allele_frequency', sa.Numeric(precision=8, scale=6), nullable=True),
        sa.Column('phenotype_or_disease', postgresql.ARRAY(sa.Text()), nullable=True),
        sa.Column('drug_interactions', postgresql.JSONB(astext_type=sa.Text()), nullable=True),
        sa.Column('source', sa.String(length=50), nullable=True),
        sa.Column('created_at', sa.TIMESTAMP(), server_default=sa.text('now()'), nullable=True),
        sa.ForeignKeyConstraint(['gene_id'], ['genes.id'], ondelete='SET NULL'),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index('ix_variants_gene_class', 'genetic_variants', ['gene_id', 'clinical_significance'])

"""
with open(f, 'a', encoding='utf-8') as fh:
    fh.write(content)
print('Append 3 done, size:', len(content), 'chars')
