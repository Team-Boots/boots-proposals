"""
Tests for Step 9 — researcher wiring (source_attribution write-back).

Covers:
  - memory_node writes source_attribution rows when client_intel originated
    from an integration (i.e., client_intelligence.source_id IS NOT NULL).
  - memory_node skips the write when client_intel is manual.
  - memory_node never crashes if the attribution insert raises.
  - context_node populates state["client_intel_source_ids"] correctly.

DB is mocked — no Supabase connection is required.
"""
from unittest.mock import MagicMock, patch


# ---------------------------------------------------------------------------
# memory_node — source_attribution write-back
# ---------------------------------------------------------------------------

def test_attribution_written_when_client_intel_has_source_id():
    """memory_node inserts a source_attribution row for each (ci_id, source_id) tuple."""
    from agents.memory_node import run_memory_node

    mock_db = MagicMock()
    state = {
        "proposal_id": "p-1",
        "org_id": "o-1",
        "client_name": "Acme",
        "strategy": {
            "positioning": "AI-first",
            "key_themes": ["automation"],
            "risks_to_address": [],
            "pricing_strategy": "value-based",
            "tone": "professional",
        },
        "client_intel_source_ids": [("ci-uuid-1", "source-uuid-A")],
    }

    with patch("agents.memory_node.upsert_client_intel"):
        run_memory_node(state, mock_db)

    # Expect a single insert call against source_attribution
    mock_db.table.assert_any_call("source_attribution")
    insert_calls = [
        call for call in mock_db.table.return_value.insert.call_args_list
    ]
    # Find the source_attribution insert specifically (mock_db.table is shared)
    rows = mock_db.table.return_value.insert.call_args[0][0]
    assert isinstance(rows, list) and len(rows) == 1
    row = rows[0]
    assert row["org_id"] == "o-1"
    assert row["proposal_id"] == "p-1"
    assert row["client_intelligence_id"] == "ci-uuid-1"
    assert row["agent_role"] == "context"
    assert row["section_name"] == "client_intel"
    assert row["relevance_score"] is None
    # source_id is NOT written into source_attribution itself (the join goes
    # through client_intelligence_id → connected_sources)
    assert "source_id" not in row


def test_no_attribution_when_client_intel_is_manual():
    """memory_node does not write source_attribution when source_ids is empty."""
    from agents.memory_node import run_memory_node

    mock_db = MagicMock()
    state = {
        "proposal_id": "p-1",
        "org_id": "o-1",
        "client_name": "Acme",
        "strategy": {
            "positioning": "AI-first",
            "key_themes": [],
            "risks_to_address": [],
            "pricing_strategy": "fixed-price",
            "tone": "casual",
        },
        "client_intel_source_ids": [],  # manual client_intel, no integration provenance
    }

    with patch("agents.memory_node.upsert_client_intel"):
        run_memory_node(state, mock_db)

    # source_attribution table must never be touched
    table_names_called = [c.args[0] for c in mock_db.table.call_args_list]
    assert "source_attribution" not in table_names_called


def test_attribution_failure_does_not_crash_memory_node():
    """A DB exception during attribution insert is logged but never propagates."""
    from agents.memory_node import run_memory_node

    mock_db = MagicMock()
    # Make any insert chain raise — this is what the attribution path calls
    mock_db.table.return_value.insert.return_value.execute.side_effect = \
        Exception("simulated DB outage")

    state = {
        "proposal_id": "p-1",
        "org_id": "o-1",
        "client_name": "Acme",
        "strategy": {
            "positioning": "AI-first",
            "key_themes": [],
            "risks_to_address": [],
            "pricing_strategy": "value-based",
            "tone": "professional",
        },
        "client_intel_source_ids": [("ci-uuid-1", "source-uuid-A")],
    }

    with patch("agents.memory_node.upsert_client_intel"):
        # Must not raise even though the insert blew up
        run_memory_node(state, mock_db)


# ---------------------------------------------------------------------------
# context_node — client_intel_source_ids population
# ---------------------------------------------------------------------------

def test_client_intel_source_ids_populated_from_context_node(mocker):
    """
    When get_client_intel returns a row with source_id, context_node populates
    state["client_intel_source_ids"]. When source_id is None (manual row),
    no entry is added.
    """
    from agents.context_node import run_context_node

    mock_db = MagicMock()
    mocker.patch("agents.context_node.get_org_context", return_value="")
    mocker.patch("agents.context_node.search_similar_clients", return_value=[])

    # Case 1: integration-sourced row → one entry in state
    mocker.patch(
        "agents.context_node.get_client_intel",
        return_value={
            "id": "ci-uuid-1",
            "source_id": "source-uuid-A",
            "psychographics": {"preferred_tone": "bold"},
            "deal_history": [],
        },
    )
    state = {
        "proposal_id": "p-1",
        "org_id": "o-1",
        "client_name": "Acme",
        "requirements_context": None,
    }
    result = run_context_node(state, mock_db)
    assert result["client_intel_source_ids"] == [("ci-uuid-1", "source-uuid-A")]
    assert result["cold_start"] is False

    # Case 2: manual row (source_id=None) → empty list
    mocker.patch(
        "agents.context_node.get_client_intel",
        return_value={
            "id": "ci-uuid-2",
            "source_id": None,
            "psychographics": {},
            "deal_history": [],
        },
    )
    result = run_context_node(state, mock_db)
    assert result["client_intel_source_ids"] == []
