import pytest
from unittest.mock import patch
import os


def test_settings_loads_from_env():
    """Config must load cleanly from env vars."""
    env = {
        "SUPABASE_URL": "https://test.supabase.co",
        "SUPABASE_SERVICE_ROLE_KEY": "test-key",
        "ANTHROPIC_API_KEY": "test-anthropic-key",
    }
    with patch.dict(os.environ, env, clear=True):
        from config import Settings
        s = Settings()
        assert s.supabase_url == "https://test.supabase.co"
        assert s.poll_interval_seconds == 3        # default
        assert s.max_agent_duration_seconds == 300  # default — matches fly.toml
        assert s.reviewer_max_iterations == 1       # default — matches fly.toml REVIEWER_MAX_ITERATIONS


def test_settings_fails_without_required_vars():
    """Missing required vars must raise ValidationError, not silently continue."""
    with patch.dict(os.environ, {}, clear=True):
        from pydantic import ValidationError
        from config import Settings
        with pytest.raises((ValidationError, Exception)):
            Settings()
