#!/usr/bin/env python3
"""Write Phase 2 architecture and database design documents."""

import os
import textwrap

BASE = os.getcwd()
os.chdir(BASE)

def write_doc(filename, content):
    path = os.path.join(BASE, filename)
    with open(path, "w") as f:
        f.write(content)
    print(f"Written: {path} ({len(content)} chars)")

# ---- Part 1: Header + current state ----
part1 = """# ARCHITECTURE & DATABASE DESIGN DOCUMENT
# Smart Health AI — Phase 2

## Document Version
- **Version:** 1.0
- **Date:** 2026-11-01
- **Status:** DRAFT — Approved for Sprint 1

---

## 1. CURRENT STATE SUMMARY

The existing application is a **fully client-side React SPA** (React 19 + Vite + Tailwind CSS 4 + React Router 7). All clinical logic lives in \`src/lib/celine/\` and \`src/lib/celineClinicalEngine.js\`, which implement 13 clinical modules as **rule-based heuristic engines** (SHAP decomposition, NEWS2/qSOFA, SOFA, APACHE II, Cockcroft-Gault, START triage, cryptographic SHA-256 audit). The application has no backend, no database, no authentication, no vector store, and no machine-learning inference pipeline.

### Build Status
| Check | Result |
|---|---|
| \`npm run build\` | ✅ PASSED (0 errors, ~2MB JS / 145KB CSS) |
| Vercel production | ✅ Deployed |
| Database connectivity | ❌ None |
| Python ML stack | ❌ Not installed (venv exists, packages installed) |

---

## 2. ARCHITECTURE OVERVIEW

```
FRONTEND (Vite + React 19 + Tailwind CSS 4 + React Router 7)
- Session SPA
- All 13 Celine modules + 30+ external specialized pages
- Client-side auth (JWT), state via React Context + localStorage
        | HTTPS / WSS
BACKEND (FastAPI + SQLAlchemy + Alembic)
- REST API for all clinical, genomic, research, admin resources
- JWT auth + RBAC + consent + data deletion
- PostgreSQL (primary), pgvector (vector), S3/MinIO (objects)
        | 
DATA LAYER
- PostgreSQL: 30 normalized tables (Users, Patients, Labs, Diseases, Genes,
  Variants, Documents, Datasets, AI Models, Predictions, Explanations,
  Validation Reports, Audits, etc.)
- pgvector: literature embeddings for Medical Knowledge Explorer
- Object storage: medical documents (PDFs, images, DICOM)
        |
AI & ML SERVICE (Python FastAPI + PyTorch/Scikit-learn)
- Separate models per domain (not universal classifier)
- SHAP/calibration/explainability for every prediction
- Model registry + validation reports + drift monitoring
- Federated learning worker (optional)
```

"""
write_doc("docs/architecture_part1.md", part1)
