"""
Tests for the POST /internal/embed endpoint that the ingestion worker calls.
All OpenAI API calls are mocked — no real API key required.
"""
import sys
from unittest.mock import MagicMock, patch

from fastapi.testclient import TestClient

# main.py runs `db = get_supabase()` and instantiates the Anthropic client at
# import time. Both validate their inputs against the conftest dummy keys and
# would crash before any test runs. Pre-stub them so `from main import app`
# stays a pure import.
_db_patcher = patch("db.get_supabase", return_value=MagicMock())
_db_patcher.start()
_anthropic_patcher = patch("anthropic.Anthropic", return_value=MagicMock())
_anthropic_patcher.start()

# Ensure `main` is freshly imported under the patches above.
sys.modules.pop("main", None)
from main import app  # noqa: E402  (intentionally after module-level patches)


def _client():
    """Build a fresh TestClient against the pre-imported app."""
    return TestClient(app)


def _mock_embeddings_response(n: int):
    """Build a mock OpenAI embeddings response with `n` 1536-dim vectors."""
    response = MagicMock()
    response.data = []
    for _ in range(n):
        item = MagicMock()
        item.embedding = [0.1] * 1536
        response.data.append(item)
    return response


# ---------------------------------------------------------------------------
# Auth — X-Brain-Secret header
# ---------------------------------------------------------------------------
# IMPORTANT: _verify_brain_secret in main.py allows ALL calls when
# settings.brain_api_secret == "" (dev mode). Both 401 tests must patch
# settings.brain_api_secret to a non-empty value or the endpoint short-circuits
# to a 200 and the test spuriously passes.


def test_internal_embed_returns_401_when_secret_missing():
    with patch("main.settings") as mock_settings:
        mock_settings.brain_api_secret = "shared-secret"
        mock_settings.openai_api_key = "sk-test"

        resp = _client().post("/internal/embed", json={"texts": ["hello"]})

    assert resp.status_code == 401


def test_internal_embed_returns_401_when_secret_wrong():
    with patch("main.settings") as mock_settings:
        mock_settings.brain_api_secret = "shared-secret"
        mock_settings.openai_api_key = "sk-test"

        resp = _client().post(
            "/internal/embed",
            json={"texts": ["hello"]},
            headers={"X-Brain-Secret": "wrong-secret"},
        )

    assert resp.status_code == 401


# ---------------------------------------------------------------------------
# Config errors
# ---------------------------------------------------------------------------


def test_internal_embed_returns_503_when_openai_key_unset():
    with patch("main.settings") as mock_settings:
        mock_settings.brain_api_secret = ""  # dev mode — auth bypass
        mock_settings.openai_api_key = ""    # but no OpenAI key

        resp = _client().post("/internal/embed", json={"texts": ["hello"]})

    assert resp.status_code == 503


# ---------------------------------------------------------------------------
# Input validation
# ---------------------------------------------------------------------------


def test_internal_embed_returns_400_when_texts_empty():
    with patch("main.settings") as mock_settings:
        mock_settings.brain_api_secret = ""
        mock_settings.openai_api_key = "sk-test"

        resp = _client().post("/internal/embed", json={"texts": []})

    assert resp.status_code == 400


def test_internal_embed_returns_400_when_over_256_texts():
    with patch("main.settings") as mock_settings:
        mock_settings.brain_api_secret = ""
        mock_settings.openai_api_key = "sk-test"

        resp = _client().post(
            "/internal/embed",
            json={"texts": ["x"] * 257},
        )

    assert resp.status_code == 400


# ---------------------------------------------------------------------------
# Happy path
# ---------------------------------------------------------------------------


def test_internal_embed_returns_embeddings_on_happy_path():
    """3 input texts → 3 embeddings, dim=1536, model=text-embedding-3-small."""
    mock_openai_client = MagicMock()
    mock_openai_client.embeddings.create.return_value = _mock_embeddings_response(3)

    # main.py imports `openai as _openai` *inside* the handler. Patching the
    # `openai` module's OpenAI attribute is the cleanest interception point.
    with patch("main.settings") as mock_settings, \
         patch("openai.OpenAI", return_value=mock_openai_client):
        mock_settings.brain_api_secret = ""  # dev mode bypass
        mock_settings.openai_api_key = "sk-test"

        resp = _client().post(
            "/internal/embed",
            json={"texts": ["alpha", "beta", "gamma"]},
        )

    assert resp.status_code == 200
    body = resp.json()
    assert body["model"] == "text-embedding-3-small"
    assert body["dim"] == 1536
    assert len(body["embeddings"]) == 3
    for emb in body["embeddings"]:
        assert len(emb) == 1536

    # Verify the mocked OpenAI client was called with the right model + input
    mock_openai_client.embeddings.create.assert_called_once_with(
        input=["alpha", "beta", "gamma"],
        model="text-embedding-3-small",
    )
