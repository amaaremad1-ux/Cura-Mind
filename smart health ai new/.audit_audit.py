#!/usr/bin/env python3
"""Comprehensive project audit script for Smart Health AI."""

import os
import json
import pathlib
import subprocess

BASE = pathlib.Path.cwd()
OUTPUT = pathlib.Path(os.path.expanduser("~")) / "audit_report.txt"

def run_cmd(cmd):
    r = subprocess.run(cmd, shell=True, capture_output=True, text=True, cwd=str(BASE))
    return r.stdout + r.stderr

def section(title):
    print(f"\n{'='*80}")
    print(title)
    print('='*80)

def write(f, text):
    f.write(text + "\n")
    print(text)

with open(OUTPUT, "w") as f:
    # Header
    import datetime
    write(f, "SMART HEALTH AI - COMPREHENSIVE TECHNICAL AUDIT")
    write(f, f"Date: {datetime.datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
    write(f, f"Project: {BASE}")
    write(f, f"Python: {os.sys.version.split()[0]}")
    write(f, f"Node: {run_cmd('node --version').strip()}")
    write(f, f"npm: {run_cmd('npm --version').strip()}")
    write(f, "=" * 80)

    # File counts
    write(f, "\nFILE COUNTS BY TYPE:")
    ext_counts = {}
    for p in BASE.rglob("*"):
        if p.is_file() and ".git" not in p.parts and "node_modules" not in p.parts:
            ext = p.suffix.lower() or "(none)"
            ext_counts[ext] = ext_counts.get(ext, 0) + 1
    for ext, cnt in sorted(ext_counts.items(), key=lambda x: -x[1]):
        write(f, f"  .{ext}: {cnt}")

    # Top-level dirs
    write(f, "\nTOP-LEVEL DIRECTORIES:")
    for item in sorted(BASE.iterdir()):
        if item.is_dir():
            sz = sum(1 for _ in item.rglob("*") if _.is_file())
            write(f, f"  {item.name}/  ({sz} files)")

    # package.json
    write(f, "\npackage.json:")
    try:
        pkg = json.loads((BASE / "package.json").read_text())
        write(f, f"  name: {pkg.get('name')}")
        write(f, f"  version: {pkg.get('version')}")
        write(f, f"  scripts: {list(pkg.get('scripts', {}).keys())}")
        write(f, f"  dependencies: {list(pkg.get('dependencies', {}).keys())}")
        write(f, f"  devDependencies: {list(pkg.get('devDependencies', {}).keys())}")
    except Exception as e:
        write(f, f"  ERROR: {e}")

    # git status
    write(f, "\nGIT STATUS:")
    r = run_cmd("git status --short")
    lines = [l for l in r.split("\n") if l.strip()]
    write(f, f"  Modified files: {len(lines)}")
    for l in lines[:20]:
        write(f, f"  {l}")
    if len(lines) > 20:
        write(f, f"  ... and {len(lines)-20} more modified files")

    # node_modules check
    nm = BASE / "node_modules"
    write(f, f"\nnode_modules size: {nm.stat().st_size/1024/1024:.1f} MB" if nm.exists() else f"\nnode_modules: does not exist")

    # Build status
    write(f, "\nBUILD STATUS:")
    build_out = run_cmd("npm run build 2>&1")
    if "error" in build_out.lower() and "fatal" in build_out.lower():
        write(f, f"  BUILD FAILED: {build_out[:500]}")
    elif "error" in build_out.lower():
        write(f, f"  BUILD WARNINGS: {build_out[:500]}")
    else:
        write(f, f"  BUILD OK: {build_out[:500]}")

    # Package.json contents
    write(f, "\nEXISTING FILES:")
    for p in sorted(BASE.rglob("*")):
        if p.is_file() and ".git" not in p.parts and "node_modules" not in p.parts:
            rel = p.relative_to(BASE)
            sz = p.stat().st_size
            write(f, f"  {rel}  ({sz} bytes)")

    write(f, "\n\nAUDIT COMPLETE")
    f.flush()

print(f"Audit report written to: {OUTPUT}")
