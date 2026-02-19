import pytest
from unittest.mock import MagicMock, patch
from agents.state import ProposalState


def base_state() -> ProposalState:
    return ProposalState(
        proposal_id="p-1", org_id="o-1", client_name="TechFlow",
        requirements_context="React app, no Azure, done by May",
        client_id=None, org_context="", client_intel={},
        cold_start=True, strategy=None, proposal_json=None,
        review_passed=False, review_gaps=[], iteration_count=0,
        needs_human_review=False,
    )


def test_context_node_sets_cold_start_when_no_intel(mocker):
    """context_node must set cold_start=True when client_intel is empty."""
    mock_db = MagicMock()
    # Patch where used (context_node's local binding), not where defined
    mocker.patch("agents.context_node.get_org_context", return_value="We build React apps.")
    mocker.patch("agents.context_node.get_client_intel", return_value={})

    from agents.context_node import run_context_node
    state = base_state()
    result = run_context_node(state, mock_db)
    assert result["cold_start"] is True
    assert result["org_context"] == "We build React apps."


def test_context_node_sets_cold_start_false_when_intel_exists(mocker):
    """context_node must set cold_start=False when client_intel has data."""
    mock_db = MagicMock()
    # Patch where used (context_node's local binding), not where defined
    mocker.patch("agents.context_node.get_org_context", return_value="")
    mocker.patch("agents.context_node.get_client_intel",
                 return_value={"psychographics": {"risk_tolerance": "low"}, "deal_history": []})

    from agents.context_node import run_context_node
    state = base_state()
    result = run_context_node(state, mock_db)
    assert result["cold_start"] is False


def test_reviewer_sets_needs_human_review_after_max_iterations():
    """Reviewer must route to commit when iteration_count >= max, never loop again."""
    state = base_state()
    state["proposal_json"] = {"project_name": "TechFlow Project"}
    state["iteration_count"] = 1      # At max (REVIEWER_MAX_ITERATIONS=1)
    state["review_passed"] = False
    state["review_gaps"] = ["Missing pricing section"]

    from agents.reviewer import should_continue_loop
    result = should_continue_loop(state, max_iterations=1)
    assert result == "commit"         # Must go to commit, not back to writer


def test_reviewer_continues_loop_when_gaps_and_under_limit():
    """Reviewer must route back to writer when gaps exist and under iteration limit."""
    state = base_state()
    state["proposal_json"] = {"project_name": "TechFlow Project"}
    state["iteration_count"] = 0
    state["review_passed"] = False
    state["review_gaps"] = ["Missing pricing section"]

    from agents.reviewer import should_continue_loop
    result = should_continue_loop(state, max_iterations=2)
    assert result == "writer"          # Loop back


def test_reviewer_routes_to_commit_when_passed():
    """Reviewer must route to commit immediately when review passes."""
    state = base_state()
    state["review_passed"] = True
    state["iteration_count"] = 0

    from agents.reviewer import should_continue_loop
    result = should_continue_loop(state, max_iterations=1)
    assert result == "commit"
