"""Application configuration for AEGIS-X."""
from __future__ import annotations

import os
from pathlib import Path
from typing import List


BASE_DIR = Path(__file__).resolve().parents[2]
PROJECT_ROOT = BASE_DIR.parent
DEFAULT_DB_PATH = PROJECT_ROOT / "database" / "aegis_x.db"
REPORTS_DIR = BASE_DIR / "generated_reports"


def _require_secret_key() -> str:
    """Load the JWT signing secret strictly from the environment."""
    value = os.getenv("AEGIS_SECRET_KEY", "").strip()
    if not value:
        raise RuntimeError(
            "AEGIS_SECRET_KEY environment variable is required and not set. "
            "Set AEGIS_SECRET_KEY to a strong random secret (e.g. "
            "python -c \"import secrets; print(secrets.token_urlsafe(48))\") "
            "before starting the AEGIS-X backend."
        )
    return value


class Settings:
    """Environment-driven settings with safe local defaults."""

    app_name: str = "AEGIS-X"
    app_tagline: str = "Predict. Simulate. Optimize. Protect."
    app_version: str = "1.0.0"
    env: str = os.getenv("AEGIS_ENV", "development")

    secret_key: str = _require_secret_key()
    access_token_expire_minutes: int = int(
        os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "720")
    )

    database_url: str = os.getenv(
        "DATABASE_URL", f"sqlite:///{DEFAULT_DB_PATH.as_posix()}"
    )

    demo_admin_email: str = os.getenv("DEMO_ADMIN_EMAIL", "admin@aegis-x.local")
    demo_admin_password: str = os.getenv("DEMO_ADMIN_PASSWORD", "AegisDemo!2027")
    demo_analyst_email: str = os.getenv("DEMO_ANALYST_EMAIL", "analyst@aegis-x.local")
    demo_analyst_password: str = os.getenv("DEMO_ANALYST_PASSWORD", "Analyst!2027")

    @property
    def cors_origins(self) -> List[str]:
        raw = os.getenv(
            "CORS_ORIGINS",
            "http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173,http://127.0.0.1:4173",
        )
        return [o.strip() for o in raw.split(",") if o.strip()]

    @property
    def cors_origin_regex(self) -> str | None:
        raw = os.getenv("CORS_ORIGIN_REGEX", "").strip()
        return raw or None


settings = Settings()
DEFAULT_DB_PATH.parent.mkdir(parents=True, exist_ok=True)
REPORTS_DIR.mkdir(parents=True, exist_ok=True)
