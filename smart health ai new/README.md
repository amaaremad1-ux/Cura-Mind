# CURA MIND — Smart Health AI prototype

A research and demonstration console for longitudinal health records, deterministic
clinical calculators, evidence-linked AI assistance, and reproducible readmission
benchmarking. It is **not** a cleared medical device and must not be used for
patient care.

## Stack

- Frontend: React 19, Vite 8, React Router, Chart.js
- Backend: FastAPI, SQLModel/SQLAlchemy, SQLite for local development, PostgreSQL
  through Alembic for deployment
- Tests: Vitest + Testing Library, Playwright smoke, pytest

## Frontend

```bash
npm install
npm run dev
```

Production build:

```bash
npm run build
npm run preview
```

## Backend

```bash
python -m venv .venv
.venv\Scripts\activate        # Windows
# source .venv/bin/activate   # macOS/Linux
python -m pip install -r backend/requirements-dev.txt
uvicorn app.main:app --reload --app-dir backend
```

- API docs: `http://127.0.0.1:8000/api/docs`
- Health: `GET /api/v1/health`
- SQLite tables are created at startup only when `AUTO_CREATE_TABLES=true` and the
  database URL is SQLite. PostgreSQL deployments must run `alembic upgrade head`.
- Copy `.env.example` to `.env` and set a unique random `SECRET_KEY` (at least
  32 bytes) before starting the backend. The backend refuses to start without
  it. `DEBUG` and SQL echo default off; SQL echo can only be explicitly enabled
  in the development environment.
- Authentication credentials are sent in JSON request bodies. Use
  `POST /api/v1/auth/session` for browser sessions and
  `POST /api/v1/auth/login` for bearer-token clients; do not put passwords in
  query parameters.

## Tests

```bash
npm test                       # Vitest unit + component tests
npx playwright install chromium
npm run test:e2e               # Playwright smoke (starts Vite on :4173)
python -m pytest backend       # Backend API tests (SQLite, disposable DB)
```

CI runs the same three layers in `.github/workflows/ci.yml`.

## Data modes

`VITE_DATA_MODE` controls the persistence adapter in `src/lib/dataStore.js`:

- `local` (default): one browser `localStorage` snapshot, fully offline.
- `server`: FastAPI health and patient-profile calls; the richer demo snapshot
  remains local until a server-side app-state contract exists. Capabilities are
  declared explicitly and are not overstated.

Provider keys must not be placed in `VITE_*` variables: Vite inlines them into the
public bundle. Supply user-owned keys at runtime or proxy AI calls through a
backend. `src/lib/aiService.js` reads only runtime keys for this reason.

## Research artifacts

The UCI 30-day readmission benchmark is registered in `src/lib/registry.js` with a
dataset checksum, metrics, artifacts, limitations, and an explicit
“not for clinical use” boundary. See `/models` and `/uci-readmission-evidence`.

## Scope and safety

All clinical scores, risk estimates, and model outputs in this repository are
research demonstrations. They are not diagnoses or treatment recommendations.
See `reports/strategic_research_2026/` for the evidence audit and competitive
review.
