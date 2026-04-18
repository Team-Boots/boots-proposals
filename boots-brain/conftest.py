"""
Global pytest configuration.

1. Set required env vars BEFORE any module imports so pydantic-settings
   can instantiate Settings() without raising ValidationError.
2. Start module-level patches for db.get_supabase and anthropic.Anthropic
   BEFORE importing `main`, because main.py calls both at import time.
3. Import `main` eagerly so every test module shares a single module
   instance. Without this, each test file that does
   `sys.modules.pop("main", None); from main import app` rebinds
   sys.modules["main"] at collection time, leaving earlier-collected
   modules holding stale `app` references whose route closures point
   at a different module dict than `patch("main.settings")` writes to.
"""
import os
from unittest.mock import MagicMock, patch

# 1. Required env vars (safe dummy values) for pydantic-settings validation.
os.environ.setdefault("SUPABASE_URL", "https://test.supabase.co")
os.environ.setdefault("SUPABASE_SERVICE_ROLE_KEY", "test-service-role-key")
os.environ.setdefault("ANTHROPIC_API_KEY", "test-anthropic-key")

# 2. Patches started at session scope — never stopped. main.py runs
#    db.get_supabase() and Anthropic(...) at import time and both would
#    crash against dummy keys otherwise.
patch("db.get_supabase", return_value=MagicMock()).start()
patch("anthropic.Anthropic", return_value=MagicMock()).start()

# 3. Eager import so every test file sees the SAME main module instance.
#    F401: import is intentionally side-effect-only (binds main into sys.modules
#    so per-test `patch("main.settings")` writes to the same dict route closures
#    were captured against).
import main  # noqa: E402,F401
