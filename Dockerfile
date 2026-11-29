FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1

WORKDIR /app

# Build context is the repository root. The backend folder name contains spaces.
COPY ["smart health ai new/backend/requirements.txt", "./requirements.txt"]
RUN python -m pip install --upgrade pip \
    && pip install -r requirements.txt

COPY ["smart health ai new/backend/app", "./app"]

RUN useradd --create-home --uid 10001 appuser \
    && chown -R appuser:appuser /app
USER appuser

EXPOSE 8000
CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}"]
