"""Vercel Python serverless entrypoint for Humsafar.

Vercel's Python runtime serves the module-level `app` (an ASGI application).
We simply re-export the FastAPI app defined in backend/main.py. All routes stay
exactly the same (/api/*), so the same code runs locally (via run.py / uvicorn)
and on Vercel.
"""
import os
import sys

# Make the repo root (one level up from api/) importable so `backend` resolves.
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from backend.main import app  # noqa: E402  (import after sys.path tweak)

# `app` is what Vercel's @vercel/python builder looks for.
