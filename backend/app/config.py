import os
from datetime import date, datetime
from pathlib import Path
from zoneinfo import ZoneInfo

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict

PROJECT_ROOT = Path(__file__).resolve().parents[2]


# Vercel sets this for every deployment.
ON_VERCEL = bool(os.environ.get("VERCEL"))


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=PROJECT_ROOT / ".env", extra="ignore")

    database_url: str
    secret_key: str = Field(min_length=32)
    app_timezone: str = "Asia/Kolkata"
    cookie_secure: bool = ON_VERCEL
    session_days: int = 7


settings = Settings()


def today() -> date:
    """The current date where the students are, not where the server is."""
    return datetime.now(ZoneInfo(settings.app_timezone)).date()
