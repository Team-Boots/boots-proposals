from pydantic_settings import BaseSettings
from pydantic import ConfigDict


class Settings(BaseSettings):
    """Validated environment config. Fails fast at startup if any required var is missing."""
    model_config = ConfigDict(env_file=".env", env_file_encoding="utf-8")

    supabase_url: str
    supabase_service_role_key: str
    anthropic_api_key: str
    openai_api_key: str = ""  # for text-embedding-3-small; empty = embeddings disabled
    brain_api_secret: str = ""  # shared secret for Vercel→Fly.io auth; empty = dev mode (no auth)
    poll_interval_seconds: int = 3
    max_agent_duration_seconds: int = 300  # matches fly.toml; enforced via asyncio.wait_for
    reviewer_max_iterations: int = 1       # matches fly.toml REVIEWER_MAX_ITERATIONS
    log_level: str = "INFO"


settings = Settings()
