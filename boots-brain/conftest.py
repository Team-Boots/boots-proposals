"""
Global pytest configuration.
Sets required env vars BEFORE any module imports so pydantic-settings
can instantiate Settings() without raising ValidationError.
"""
import os

# Set required env vars for all tests (safe dummy values)
os.environ.setdefault("SUPABASE_URL", "https://test.supabase.co")
os.environ.setdefault("SUPABASE_SERVICE_ROLE_KEY", "test-service-role-key")
os.environ.setdefault("ANTHROPIC_API_KEY", "test-anthropic-key")
