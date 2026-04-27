import pytest
from unittest.mock import MagicMock, patch, call


# --- memory_node tests ---

def test_memory_node_writes_psychographics_when_state_has_strategy_and_client():
    """memory_node writes psychographics when state has strategy + client_name."""
    from agents.memory_node import run_memory_node

    mock_db = MagicMock()
    state = {
        "proposal_id": "p-1",
        "org_id": "o-1",
        "client_name": "TechFlow",
        "strategy": {
            "positioning": "AI-first",
            "key_themes": ["automation"],
            "risks_to_address": ["timeline"],
            "pricing_strategy": "value-based",
            "tone": "professional",
        },
    }

    with patch("agents.memory_node.upsert_client_intel") as mock_upsert:
        run_memory_node(state, mock_db)
        mock_upsert.assert_called_once()
        args = mock_upsert.call_args
        psych = args[0][3]  # new_psychographics (4th positional arg)
        assert psych["preferred_tone"] == "professional"
        assert psych["key_themes"] == ["automation"]
        assert psych["risks_noted"] == ["timeline"]
        assert psych["pricing_strategy_used"] == "value-based"


def test_memory_node_appends_deal_entry():
    """memory_node passes a deal_entry with proposal_id, date, and strategy fields."""
    from agents.memory_node import run_memory_node

    mock_db = MagicMock()
    state = {
        "proposal_id": "p-42",
        "org_id": "o-1",
        "client_name": "Acme",
        "strategy": {
            "positioning": "cost-leader",
            "key_themes": ["speed"],
            "pricing_strategy": "fixed-price",
            "tone": "casual",
        },
    }

    with patch("agents.memory_node.upsert_client_intel") as mock_upsert:
        run_memory_node(state, mock_db)
        deal = mock_upsert.call_args[0][4]  # deal_entry (5th positional arg)
        assert deal["proposal_id"] == "p-42"
        assert deal["positioning"] == "cost-leader"
        assert deal["pricing_strategy"] == "fixed-price"
        assert deal["outcome"] == "pending"
        assert "date" in deal


def test_memory_node_noop_when_strategy_missing():
    """memory_node is a no-op when strategy is missing."""
    from agents.memory_node import run_memory_node

    mock_db = MagicMock()
    state = {
        "proposal_id": "p-1",
        "org_id": "o-1",
        "client_name": "TechFlow",
        "strategy": None,
    }

    with patch("agents.memory_node.upsert_client_intel") as mock_upsert:
        run_memory_node(state, mock_db)
        mock_upsert.assert_not_called()


def test_memory_node_noop_when_client_name_missing():
    """memory_node is a no-op when client_name is missing."""
    from agents.memory_node import run_memory_node

    mock_db = MagicMock()
    state = {
        "proposal_id": "p-1",
        "org_id": "o-1",
        "client_name": "",
        "strategy": {"positioning": "test", "tone": "formal"},
    }

    with patch("agents.memory_node.upsert_client_intel") as mock_upsert:
        run_memory_node(state, mock_db)
        mock_upsert.assert_not_called()


# --- upsert_client_intel tests ---

def test_upsert_merges_existing_psychographics():
    """upsert_client_intel merges (doesn't replace) existing psychographics."""
    from memory.client_intel import upsert_client_intel

    mock_db = MagicMock()
    # Simulate existing row
    mock_db.table.return_value.select.return_value.eq.return_value.eq.return_value \
        .limit.return_value.execute.return_value = MagicMock(data=[{
            "id": "ci-1",
            "psychographics": {"preferred_tone": "formal", "budget_range": "high"},
            "deal_history": [],
        }])

    # Chain for update
    mock_update_chain = MagicMock()
    mock_db.table.return_value.update.return_value.eq.return_value = mock_update_chain

    upsert_client_intel(mock_db, "o-1", "TechFlow",
                        {"preferred_tone": "casual", "key_themes": ["AI"]},
                        {"proposal_id": "p-1", "date": "2026-02-20"})

    update_call = mock_db.table.return_value.update.call_args[0][0]
    psych = update_call["psychographics"]
    assert psych["preferred_tone"] == "casual"  # new wins
    assert psych["budget_range"] == "high"  # preserved
    assert psych["key_themes"] == ["AI"]


def test_upsert_appends_to_existing_deal_history():
    """upsert_client_intel appends to existing deal_history."""
    from memory.client_intel import upsert_client_intel

    mock_db = MagicMock()
    existing_deal = {"proposal_id": "p-old", "date": "2026-01-01"}
    mock_db.table.return_value.select.return_value.eq.return_value.eq.return_value \
        .limit.return_value.execute.return_value = MagicMock(data=[{
            "id": "ci-1",
            "psychographics": {},
            "deal_history": [existing_deal],
        }])

    mock_update_chain = MagicMock()
    mock_db.table.return_value.update.return_value.eq.return_value = mock_update_chain

    new_deal = {"proposal_id": "p-new", "date": "2026-02-20"}
    upsert_client_intel(mock_db, "o-1", "TechFlow", {}, new_deal)

    update_call = mock_db.table.return_value.update.call_args[0][0]
    history = update_call["deal_history"]
    assert len(history) == 2
    assert history[0]["proposal_id"] == "p-old"
    assert history[1]["proposal_id"] == "p-new"


def test_upsert_creates_new_row_for_new_client():
    """upsert_client_intel creates new row for new client (cold start)."""
    from memory.client_intel import upsert_client_intel

    mock_db = MagicMock()
    # No existing row
    mock_db.table.return_value.select.return_value.eq.return_value.eq.return_value \
        .limit.return_value.execute.return_value = MagicMock(data=[])

    mock_insert_chain = MagicMock()
    mock_db.table.return_value.insert.return_value = mock_insert_chain

    new_psych = {"preferred_tone": "casual"}
    new_deal = {"proposal_id": "p-1", "date": "2026-02-20"}
    upsert_client_intel(mock_db, "o-1", "NewClient", new_psych, new_deal)

    insert_call = mock_db.table.return_value.insert.call_args[0][0]
    assert insert_call["org_id"] == "o-1"
    assert insert_call["client_name"] == "NewClient"
    assert insert_call["psychographics"] == new_psych
    assert insert_call["deal_history"] == [new_deal]


# --- orchestrator integration tests ---
#
# `run_agent_pipeline` pauses at the strategy-approval gate and returns before
# memory_node runs. The two paths that actually reach memory_node are
# `resume_from_strategy_approval` (post-approval continuation) and
# `resume_from_reviewer` (cached-writer-output replay). Both end in
# `_run_writer_reviewer_commit`, which calls `run_memory_node` after commit.

@pytest.mark.asyncio
async def test_resume_from_strategy_approval_calls_memory_node(mocker):
    """resume_from_strategy_approval reaches memory_node with full state."""
    mock_db = MagicMock()

    # context_node is the source of client_intel_source_ids — mock it returning
    # the field so we can assert it propagates all the way to memory_node.
    mocker.patch("agents.orchestrator.run_context_node",
                 return_value={"org_context": "React shop", "client_intel": {},
                               "cold_start": False,
                               "client_intel_source_ids": [("ci-1", "src-1")]})
    mocker.patch("agents.orchestrator.run_research_node",
                 return_value={"prospect_research": {}, "research_method": "no_url"})
    mocker.patch("agents.orchestrator.run_writer",
                 return_value={"proposal_json": {"project_name": "Test"}, "iteration_count": 1})
    # review_passed=True makes should_continue_loop return "commit" — required
    # to break the writer/reviewer while-loop in _run_writer_reviewer_commit.
    mocker.patch("agents.orchestrator.run_reviewer",
                 return_value={"review_passed": True, "review_gaps": []})
    mocker.patch("agents.orchestrator.run_commit_node", return_value=None)
    mocker.patch("agents.orchestrator.update_agent_run", return_value=None)
    mocker.patch("agents.orchestrator.update_agent_run_field", return_value=None)
    mock_memory = mocker.patch("agents.orchestrator.run_memory_node", return_value=None)

    from agents.orchestrator import resume_from_strategy_approval
    proposal = {
        "id": "p-1", "org_id": "o-1", "client_name": "TechFlow",
        "requirements_context": "React, no Azure", "client_id": None
    }
    approved_strategy = {
        "positioning": "Test", "key_themes": [], "pricing_strategy": "fixed-price",
        "risks_to_address": [], "tone": "professional",
    }
    await resume_from_strategy_approval(mock_db, proposal, approved_strategy)

    mock_memory.assert_called_once()
    state, db_arg = mock_memory.call_args[0]
    assert db_arg is mock_db
    # memory_node consumes these fields — assert they all reach it intact.
    assert state["proposal_id"] == "p-1"
    assert state["org_id"] == "o-1"
    assert state["client_name"] == "TechFlow"
    assert state["strategy"] == approved_strategy
    # Phase 3 (PR #225) — attribution tuples must propagate from context_node
    # through the orchestrator to memory_node so source_attribution rows write.
    assert state["client_intel_source_ids"] == [("ci-1", "src-1")]


@pytest.mark.asyncio
async def test_resume_from_reviewer_calls_memory_node(mocker):
    """resume_from_reviewer also reaches memory_node after commit."""
    mock_db = MagicMock()

    mocker.patch("agents.orchestrator.run_reviewer",
                 return_value={"review_passed": True, "review_gaps": []})
    mocker.patch("agents.orchestrator.run_commit_node", return_value=None)
    mocker.patch("agents.orchestrator.update_agent_run", return_value=None)
    mocker.patch("agents.orchestrator.update_agent_run_field", return_value=None)
    mock_memory = mocker.patch("agents.orchestrator.run_memory_node", return_value=None)

    from agents.orchestrator import resume_from_reviewer
    proposal = {
        "id": "p-2", "org_id": "o-1", "client_name": "Acme",
        "requirements_context": "React", "client_id": None
    }
    cached_writer_output = {"project_name": "Cached"}
    await resume_from_reviewer(mock_db, proposal, cached_writer_output)

    mock_memory.assert_called_once()
    state, db_arg = mock_memory.call_args[0]
    assert db_arg is mock_db
    assert state["proposal_id"] == "p-2"
    assert state["org_id"] == "o-1"
    assert state["client_name"] == "Acme"
