import pytest
from unittest.mock import MagicMock


def make_db_with_org_brain(chunks: list):
    """Returns a mock Supabase client that returns org_brain rows."""
    mock_db = MagicMock()
    rows = [{"content_text": c, "content_type": "service"} for c in chunks]
    mock_db.table.return_value.select.return_value \
        .eq.return_value.order.return_value \
        .limit.return_value.execute.return_value.data = rows
    return mock_db


def test_get_org_context_returns_text_chunks():
    """org_brain.get_context() must return a joined string of content chunks."""
    from memory.org_brain import get_org_context
    db = make_db_with_org_brain(["We build React apps.", "Our pricing is $150/hr."])
    result = get_org_context(db, org_id="org-1")
    assert "React apps" in result
    assert "150/hr" in result


def test_get_org_context_handles_empty_brain():
    """When org has no brain entries, return an explicit empty signal (not crash)."""
    from memory.org_brain import get_org_context
    db = make_db_with_org_brain([])
    result = get_org_context(db, org_id="org-1")
    assert result == ""  # empty string, not None, not exception


def test_get_client_intel_cold_start():
    """When no client_intelligence exists, return empty dict (no hallucination)."""
    from memory.client_intel import get_client_intel
    mock_db = MagicMock()
    mock_db.table.return_value.select.return_value \
        .eq.return_value.eq.return_value \
        .limit.return_value.execute.return_value.data = []
    result = get_client_intel(mock_db, org_id="org-1", client_name="TechFlow")
    assert result == {}  # empty — cold start handled gracefully


def test_get_client_intel_returns_existing_data():
    """When client_intelligence exists, return its psychographics + deal_history."""
    from memory.client_intel import get_client_intel
    mock_db = MagicMock()
    mock_db.table.return_value.select.return_value \
        .eq.return_value.eq.return_value \
        .limit.return_value.execute.return_value.data = [{
            "psychographics": {"risk_tolerance": "low"},
            "deal_history": [{"outcome": "won", "value_cents": 5000000}],
        }]
    result = get_client_intel(mock_db, org_id="org-1", client_name="TechFlow")
    assert result["psychographics"]["risk_tolerance"] == "low"
    assert len(result["deal_history"]) == 1
