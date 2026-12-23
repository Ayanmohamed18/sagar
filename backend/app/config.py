"""Application configuration loaded from .env and environment variables."""

from functools import lru_cache
import os
from pathlib import Path

from dotenv import load_dotenv

# Load backend/.env automatically if present (without overriding real shell env vars).
_ENV_PATH = Path(__file__).resolve().parent.parent / ".env"
load_dotenv(dotenv_path=_ENV_PATH, override=False)


def _normalize_database_url(raw_url: str) -> str:
    """Normalize common Postgres URLs (postgres://, postgresql://) for SQLAlchemy + psycopg v3."""
    url = raw_url.strip()
    if url.startswith("postgres://"):
        return "postgresql+psycopg://" + url[len("postgres://") :]
    if url.startswith("postgresql://"):
        return "postgresql+psycopg://" + url[len("postgresql://") :]
    return url


class Settings:
    """Central runtime settings (swap DATABASE_URL to PostgreSQL in production)."""

    def __init__(self) -> None:
        self.app_name: str = os.getenv("APP_NAME", "ItemSort Studio API")
        self.app_version: str = os.getenv("APP_VERSION", "1.0.0")
        self.database_url: str = _normalize_database_url(
            os.getenv("DATABASE_URL", "sqlite:///./itemsort.db")
        )
        raw_origins = os.getenv(
            "CORS_ORIGINS",
            "http://localhost:5173,http://127.0.0.1:5173,http://localhost:3000,http://127.0.0.1:3000",
        )
        self.cors_origins: list[str] = [
            origin.strip().rstrip("/") for origin in raw_origins.split(",") if origin.strip()
        ]
        # Default to false so production/real databases never get populated with mock rows.
        self.seed_on_startup: bool = os.getenv("SEED_ON_STARTUP", "false").lower() in {
            "1",
            "true",
            "yes",
        }
        self.max_bulk_items: int = int(os.getenv("MAX_BULK_ITEMS", "10000"))


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()
