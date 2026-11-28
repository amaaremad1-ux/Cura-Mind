"""Dataset ingestion module for CURA MIND.

This module provides infrastructure for ingesting medical datasets from various sources
while preserving provenance, tracking data quality, and enabling reproducible evaluation.

Supported formats:
- CSV: Semicolon-delimited, comma-delimited, XLSX
- JSON: NDJSON (Newline Delimited), JSON array, JSONL
- Parquet: Apache Parquet format
- XLSX: Excel Open XML Format

Each dataset must include a companion manifest file (manifest.json) with metadata.
"""