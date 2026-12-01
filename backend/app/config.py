from functools import lru_cache
from pathlib import Path

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

BASE_DIR = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    app_name: str = "BillSense API"
    environment: str = "development"
    debug: bool = False
    api_prefix: str = "/api/v1"
    cors_origins: str = "http://localhost:3000,http://127.0.0.1:3000"

    database_url: str = "sqlite+aiosqlite:///./billsense.db"
    jwt_secret: str = "dev-only-change-me"
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 60 * 24 * 7

    storage_backend: str = "local"  # local | s3
    storage_bucket: str = "billsense-uploads"
    storage_region: str = "us-east-1"
    storage_endpoint_url: str | None = None
    local_storage_dir: Path = BASE_DIR / "var" / "uploads"
    signed_url_ttl_seconds: int = 900
    max_upload_bytes: int = 15 * 1024 * 1024

    ocr_provider: str = "pypdf"  # pypdf | textract | documentai
    llm_provider: str = "deterministic"  # deterministic | openai
    llm_model: str = "gpt-4o-mini"
    llm_base_url: str = "https://api.openai.com/v1"
    llm_api_key: str | None = None
    llm_timeout_seconds: float = 45.0

    embedding_provider: str = "hash"  # hash | openai
    embedding_model: str = "text-embedding-3-small"
    embedding_dimensions: int = 256

    worker_mode: str = "background"  # background | celery | inline
    redis_url: str = "redis://localhost:6379/0"

    sentry_dsn: str | None = None
    posthog_api_key: str | None = None
    posthog_host: str = "https://us.i.posthog.com"

    free_audit_limit: int = 1
    allow_dev_upgrade: bool = True
    stripe_secret_key: str | None = None
    stripe_webhook_secret: str | None = None
    stripe_price_id: str | None = None
    app_base_url: str = "http://localhost:3000"
    api_public_url: str = "http://localhost:8000"

    seed_on_startup: bool = True
    log_level: str = "INFO"

    @field_validator("cors_origins")
    @classmethod
    def strip_origins(cls, value: str) -> str:
        return value.strip()

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    @property
    def is_production(self) -> bool:
        return self.environment.lower() == "production"


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
