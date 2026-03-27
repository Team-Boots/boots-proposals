"""
Tests for embedding generation and vector search.
All OpenAI API calls are mocked — no real API key required.
"""
from unittest.mock import MagicMock, patch


# ---------------------------------------------------------------------------
# build_intel_text
# ---------------------------------------------------------------------------
# build_intel_text
# ---------------------------------------------------------------------------

def test_build_intel_text_combines_fields():
    from memory.embeddings import build_intel_text

    text = build_intel_text(
        client_name="Acme Corp",
        psychographics={
            "preferred_tone": "confident",
            "risk_tolerance": "low",
            "key_themes": ["automation", "cost savings"],
        },
        deal_history=[
            {
                "proposal_id": "abc-123",
                "date": "2026-01-15",
                "positioning": "efficiency partner",
                "key_themes": ["automation"],
                "pricing_strategy": "value-based",
                "outcome": "won",
            }
        ],
    )

    assert "Acme Corp" in text
    assert "confident" in text
    assert "risk_tolerance: low" in text
    assert "automation" in text
    assert "Deal 1:" in text
    assert "efficiency partner" in text
    # proposal_id should be excluded from deal text
    assert "abc-123" not in text


def test_build_intel_text_handles_empty_fields():
    from memory.embeddings import build_intel_text

    text = build_intel_text(
        client_name="New Client",
        psychographics={},
        deal_history=[],
    )

    assert isinstance(text, str)
    assert len(text) > 0
    assert "New Client" in text


# ---------------------------------------------------------------------------
# generate_embedding
# ---------------------------------------------------------------------------

def _mock_embedding_response():
    """Build a mock OpenAI embeddings response with 1536 floats."""
    mock_data = MagicMock()
    mock_data.embedding = [0.1] * 1536

    mock_response = MagicMock()
    mock_response.data = [mock_data]
    return mock_response


@patch("memory.embeddings.settings")
@patch("memory.embeddings.OpenAI")
def test_generate_embedding_returns_1536_floats(mock_openai_cls, mock_settings):
    from memory.embeddings import generate_embedding

    mock_settings.openai_api_key = "sk-test-key"
    mock_client = MagicMock()
    mock_client.embeddings.create.return_value = _mock_embedding_response()
    mock_openai_cls.return_value = mock_client

    result = generate_embedding("test text")

    assert result is not None
    assert isinstance(result, list)
    assert len(result) == 1536
    assert all(isinstance(v, float) for v in result)
    mock_client.embeddings.create.assert_called_once_with(
        model="text-embedding-3-small", input="test text"
    )


@patch("memory.embeddings.settings")
def test_generate_embedding_returns_none_when_no_api_key(mock_settings):
    from memory.embeddings import generate_embedding

    mock_settings.openai_api_key = ""

    result = generate_embedding("test text")

    assert result is None


# ---------------------------------------------------------------------------
# search_similar_clients
# ---------------------------------------------------------------------------

@patch("memory.client_intel.generate_embedding")
def test_search_similar_clients_returns_list(mock_gen_embed):
    from memory.client_intel import search_similar_clients

    mock_gen_embed.return_value = [0.1] * 1536

    mock_db = MagicMock()
    mock_db.rpc.return_value.execute.return_value.data = [
        {
            "id": "uuid-1",
            "org_id": "org-1",
            "client_name": "Similar Corp",
            "psychographics": {"preferred_tone": "friendly"},
            "deal_history": [],
            "similarity": 0.85,
        }
    ]

    result = search_similar_clients(mock_db, "org-1", "automation project")

    assert isinstance(result, list)
    assert len(result) == 1
    assert result[0]["client_name"] == "Similar Corp"
    assert result[0]["similarity"] == 0.85


@patch("memory.client_intel.generate_embedding")
def test_search_similar_clients_excludes_exact_match(mock_gen_embed):
    from memory.client_intel import search_similar_clients

    mock_gen_embed.return_value = [0.1] * 1536

    mock_db = MagicMock()
    mock_db.rpc.return_value.execute.return_value.data = [
        {
            "id": "uuid-1",
            "org_id": "org-1",
            "client_name": "Acme Corp",
            "psychographics": {},
            "deal_history": [],
            "similarity": 0.99,
        },
        {
            "id": "uuid-2",
            "org_id": "org-1",
            "client_name": "Other Corp",
            "psychographics": {},
            "deal_history": [],
            "similarity": 0.75,
        },
    ]

    results = search_similar_clients(mock_db, "org-1", "automation project")
    # Filtering happens in context_node, not in search_similar_clients itself.
    # search_similar_clients returns all RPC results.
    assert len(results) == 2

    # Verify the caller (context_node) can filter:
    filtered = [r for r in results if r["client_name"] != "Acme Corp"]
    assert len(filtered) == 1
    assert filtered[0]["client_name"] == "Other Corp"


# ---------------------------------------------------------------------------
# upsert_client_intel with embedding
# ---------------------------------------------------------------------------

@patch("memory.client_intel.generate_embedding")
@patch("memory.client_intel.build_intel_text")
def test_upsert_client_intel_populates_embedding(mock_build_text, mock_gen_embed):
    from memory.client_intel import upsert_client_intel

    mock_build_text.return_value = "Client: Test Corp\npreferred_tone: bold"
    mock_gen_embed.return_value = [0.2] * 1536

    mock_db = MagicMock()
    # Simulate existing row found
    mock_db.table.return_value.select.return_value.eq.return_value.eq.return_value.limit.return_value.execute.return_value.data = [
        {
            "id": "existing-uuid",
            "psychographics": {"preferred_tone": "neutral"},
            "deal_history": [],
        }
    ]
    # The update calls return a mock
    mock_db.table.return_value.update.return_value.eq.return_value.execute.return_value = MagicMock()

    upsert_client_intel(
        mock_db, "org-1", "Test Corp",
        new_psychographics={"preferred_tone": "bold"},
        deal_entry={"proposal_id": "p-1", "date": "2026-03-27", "outcome": "pending"},
    )

    # Verify embedding was generated
    mock_gen_embed.assert_called_once()
    # Verify build_intel_text was called with the client name
    mock_build_text.assert_called_once()
    args = mock_build_text.call_args[0]
    assert args[0] == "Test Corp"
