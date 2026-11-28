"""Portable SQLAlchemy column types.

The original models used PostgreSQL `ARRAY` columns directly. That works on
PostgreSQL but fails when a developer or test suite uses SQLite. These
decorators preserve PostgreSQL ARRAY storage while falling back to JSON on
other dialects, so the same model definitions can be exercised in tests
without changing the PostgreSQL schema.
"""

from sqlalchemy import ARRAY, JSON, Float, Text
from sqlalchemy.types import TypeDecorator


class StringArray(TypeDecorator):
    """PostgreSQL ARRAY(Text) on PostgreSQL, JSON elsewhere."""

    impl = JSON
    cache_ok = True

    def load_dialect_impl(self, dialect):
        if dialect.name == "postgresql":
            return dialect.type_descriptor(ARRAY(Text))
        return dialect.type_descriptor(JSON())


class FloatArray(TypeDecorator):
    """PostgreSQL ARRAY(Float) on PostgreSQL, JSON elsewhere."""

    impl = JSON
    cache_ok = True

    def load_dialect_impl(self, dialect):
        if dialect.name == "postgresql":
            return dialect.type_descriptor(ARRAY(Float))
        return dialect.type_descriptor(JSON())
