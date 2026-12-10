from pathlib import Path

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=Path(__file__).resolve().parents[3] / ".env", extra="ignore"
    )

    database_url: str = "postgresql+psycopg://dayflow:dayflow_dev@localhost:5432/dayflow"
    cors_origins: str = "http://localhost:5173,http://localhost:8080"
    cookie_secure: bool = False
    news_cache_minutes: int = Field(default=20, ge=1)


settings = Settings()
