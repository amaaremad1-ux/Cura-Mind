"""Vercel serverless entrypoint for the CURA MIND FastAPI application."""

from app.main import app

# Vercel's Python runtime discovers this ASGI application as `app`.
