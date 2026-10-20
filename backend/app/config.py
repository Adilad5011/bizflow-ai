"""Application Configuration."""

import os
from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    # Supabase PostgreSQL connection string
    # e.g., postgresql+psycopg://postgres:[PASSWORD]@db.[REF].supabase.co:5432/postgres?sslmode=require
    DATABASE_URL: str = ""

    # Supabase API credentials (server-side only)
    SUPABASE_URL: str = ""
    SUPABASE_SERVICE_ROLE_KEY: str = ""

    # Workflow parameters
    AUTO_APPROVAL_THRESHOLD: float = 50.0
    ENVIRONMENT: str = "development"

    # Server binding
    HOST: str = "127.0.0.1"
    PORT: int = 8000

    model_config = SettingsConfigDict(
        env_file=str(Path(__file__).parent.parent / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def sqlalchemy_database_url(self) -> str:
        """Get SQLAlchemy compatible database URL."""
        url = self.DATABASE_URL.strip()
        if not url:
            # Fallback to local persistent database when Supabase connection string is not set
            local_db = Path(__file__).parent.parent / "bizflow_local.db"
            return f"sqlite:///{local_db}"

        # Standardize PostgreSQL URLs for psycopg v3
        if url.startswith("postgres://"):
            return "postgresql+psycopg://" + url[len("postgres://"):]
        if url.startswith("postgresql://") and not url.startswith("postgresql+"):
            return "postgresql+psycopg://" + url[len("postgresql://"):]

        return url

    @property
    def is_supabase_configured(self) -> bool:
        """Check if Supabase connection details are provided."""
        return bool(self.DATABASE_URL and ("supabase.co" in self.DATABASE_URL or "pooler.supabase.com" in self.DATABASE_URL))


settings = Settings()
