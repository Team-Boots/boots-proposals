"""
Tests for the fail-closed-in-prod behaviour of _verify_brain_secret.

Security finding #2: when `settings.brain_api_secret == ""`, the old code
allowed all requests through (dev-mode bypass). In production on Fly, this
meant `/internal/embed` and `/onboard_company` silently became open
internet endpoints if the Fly secret was ever unset or renamed.

The fix detects prod via the FLY_APP_NAME env var and raises 503 there.
Dev (no FLY_APP_NAME) stays permissive.

Three cases covered:
  1. FLY_APP_NAME set + secret empty → 503 (fail-closed in prod)
  2. FLY_APP_NAME unset + secret empty → 200 (dev bypass preserved)
  3. FLY_APP_NAME set + secret set + wrong header → 401 (normal rejection)
"""
import os
import sys
from unittest.mock import MagicMock, patch

from fastapi.testclient import TestClient

# Same module-level patching pattern as test_internal_embed.py.
_db_patcher = patch("db.get_supabase", return_value=MagicMock())
_db_patcher.start()
_anthropic_patcher = patch("anthropic.Anthropic", return_value=MagicMock())
_anthropic_patcher.start()

sys.modules.pop("main", None)
from main import app  # noqa: E402


def _client():
    return TestClient(app)


def _mock_embeddings_response(n: int):
    response = MagicMock()
    response.data = [MagicMock(embedding=[0.1] * 1536) for _ in range(n)]
    return response


# --------------------------------------------------------------------------
# Case 1 — FLY_APP_NAME set, secret empty → 503 fail-closed
# --------------------------------------------------------------------------


def test_internal_embed_503_when_prod_and_secret_unset():
    """In prod (FLY_APP_NAME set), missing secret must refuse all requests."""
    with patch.dict(os.environ, {"FLY_APP_NAME": "boots-brain"}, clear=False), \
         patch("main.settings") as mock_settings:
        mock_settings.brain_api_secret = ""
        mock_settings.openai_api_key = "sk-test"

        # Request WITH a header: prod must still 503 — empty expected secret
        # means we can't authenticate anyone.
        resp = _client().post(
            "/internal/embed",
            json={"texts": ["hello"]},
            headers={"X-Brain-Secret": "whatever"},
        )

    assert resp.status_code == 503
    assert "Brain auth not configured" in resp.json().get("detail", "")


def test_internal_embed_503_in_prod_also_without_header():
    """Same as above but no header at all — still 503, not 401."""
    with patch.dict(os.environ, {"FLY_APP_NAME": "boots-brain"}, clear=False), \
         patch("main.settings") as mock_settings:
        mock_settings.brain_api_secret = ""
        mock_settings.openai_api_key = "sk-test"

        resp = _client().post("/internal/embed", json={"texts": ["hello"]})

    assert resp.status_code == 503


# --------------------------------------------------------------------------
# Case 2 — FLY_APP_NAME unset, secret empty → 200 dev bypass preserved
# --------------------------------------------------------------------------


def test_internal_embed_200_in_dev_when_secret_unset():
    """
    In dev (no FLY_APP_NAME), the endpoint stays permissive so local
    iteration is not blocked. Use pop to make absolutely sure the var
    is not set from the parent shell.
    """
    mock_openai_client = MagicMock()
    mock_openai_client.embeddings.create.return_value = _mock_embeddings_response(1)

    env_without_fly = {k: v for k, v in os.environ.items() if k != "FLY_APP_NAME"}
    with patch.dict(os.environ, env_without_fly, clear=True), \
         patch("main.settings") as mock_settings, \
         patch("openai.OpenAI", return_value=mock_openai_client):
        assert "FLY_APP_NAME" not in os.environ  # sanity
        mock_settings.brain_api_secret = ""
        mock_settings.openai_api_key = "sk-test"

        resp = _client().post("/internal/embed", json={"texts": ["hello"]})

    assert resp.status_code == 200


# --------------------------------------------------------------------------
# Case 3 — FLY_APP_NAME set, secret set, wrong header → 401 normal reject
# --------------------------------------------------------------------------


def test_internal_embed_401_in_prod_when_header_wrong():
    """Secret configured correctly, wrong header from caller → standard 401."""
    with patch.dict(os.environ, {"FLY_APP_NAME": "boots-brain"}, clear=False), \
         patch("main.settings") as mock_settings:
        mock_settings.brain_api_secret = "the-real-secret"
        mock_settings.openai_api_key = "sk-test"

        resp = _client().post(
            "/internal/embed",
            json={"texts": ["hello"]},
            headers={"X-Brain-Secret": "wrong-secret"},
        )

    assert resp.status_code == 401
    assert resp.json().get("detail") == "Unauthorized"


def test_internal_embed_200_in_prod_when_header_matches():
    """Secret configured, header matches → happy path works normally."""
    mock_openai_client = MagicMock()
    mock_openai_client.embeddings.create.return_value = _mock_embeddings_response(1)

    with patch.dict(os.environ, {"FLY_APP_NAME": "boots-brain"}, clear=False), \
         patch("main.settings") as mock_settings, \
         patch("openai.OpenAI", return_value=mock_openai_client):
        mock_settings.brain_api_secret = "the-real-secret"
        mock_settings.openai_api_key = "sk-test"

        resp = _client().post(
            "/internal/embed",
            json={"texts": ["hello"]},
            headers={"X-Brain-Secret": "the-real-secret"},
        )

    assert resp.status_code == 200
