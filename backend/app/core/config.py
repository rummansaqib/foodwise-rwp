"""
Central configuration. Reads backend/.env (if present) into the environment
BEFORE the rest of the app reads it, so every setting can be changed without
touching code.

    FOODWISE_SECRET_KEY   JWT signing secret (change it!)
    DATABASE_URL          sqlite:///./foodwise.db  or  postgresql://user:pass@host/db
    FOODWISE_CORS_ORIGINS comma-separated list, or * (default: local dev origins)
    FOODWISE_TOKEN_MINUTES access-token lifetime (default 10080 = 7 days)
"""
import logging
import os
from pathlib import Path

logger = logging.getLogger("foodwise")


def _load_env_file() -> None:
    path = Path(__file__).resolve().parents[2] / ".env"
    if not path.exists():
        return
    for line in path.read_text().splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        os.environ.setdefault(key.strip(), value.strip().strip('"').strip("'"))


_load_env_file()

DEFAULT_SECRET = "dev-only-secret-change-me"
SECRET_KEY = os.getenv("FOODWISE_SECRET_KEY", DEFAULT_SECRET)
DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./foodwise.db")
if DATABASE_URL.startswith("postgres://"):      # hosting services use this older spelling
    DATABASE_URL = "postgresql://" + DATABASE_URL[len("postgres://"):]
TOKEN_MINUTES = int(os.getenv("FOODWISE_TOKEN_MINUTES", str(60 * 24 * 7)))
CORS_ORIGINS = [o.strip() for o in os.getenv(
    "FOODWISE_CORS_ORIGINS",
    "http://localhost:5173,http://127.0.0.1:5173,http://localhost:8080,http://127.0.0.1:8080,http://localhost:4173,capacitor://localhost,http://localhost",
).split(",") if o.strip()]

if SECRET_KEY == DEFAULT_SECRET:
    logger.warning("Using the default JWT secret. Set FOODWISE_SECRET_KEY in backend/.env before sharing this server.")
