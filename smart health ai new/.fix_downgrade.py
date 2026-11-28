#!/usr/bin/env python3
"""Add the downgrade function to the Alembic migration file."""
import pathlib

f = pathlib.Path('e:/smart health ai new/alembic/versions/001_initial_schema.py')
content = f.read_text(encoding='utf-8')
if 'def downgrade' not in content:
    content = content.rstrip() + "\n\n\ndef downgrade():\n    pass\n"
    f.write_text(content, encoding='utf-8')
    print('Downgrade function added')
else:
    print('Downgrade already exists')
print('Final file size:', len(content), 'chars')
