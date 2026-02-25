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


# --- JSON fence stripping tests ---
# Root cause of the 2026-02-19 outage: Claude wraps JSON in ```json...``` fences.
# All three agent nodes must strip fences before calling json.loads().

def test_strategist_does_not_use_extended_thinking(mocker):
    """Strategist must NOT use extended thinking — it causes 529 rejections under API load."""
    fenced_strategy = '{"positioning": "test", "key_themes": [], "pricing_strategy": "fixed-price", "risks_to_address": [], "tone": "professional"}'

    mock_response = MagicMock()
    mock_response.content = [MagicMock(text=fenced_strategy)]

    import agents.strategist as strategist_module
    strategist_module.client = MagicMock()
    strategist_module.client.messages.create.return_value = mock_response

    state = base_state()
    from agents.strategist import run_strategist
    run_strategist(state)

    call_kwargs = strategist_module.client.messages.create.call_args[1]
    assert "thinking" not in call_kwargs, "Strategist must not pass 'thinking' parameter — causes 529 rejections"


def test_strip_json_fences_plain_json():
    """Plain JSON (no fences) must pass through unchanged."""
    from agents.strategist import _strip_json_fences
    raw = '{"positioning": "test"}'
    assert _strip_json_fences(raw) == raw


def test_strip_json_fences_with_json_fence():
    """JSON wrapped in ```json...``` fences must be stripped."""
    from agents.strategist import _strip_json_fences
    raw = '```json\n{"positioning": "test"}\n```'
    assert _strip_json_fences(raw) == '{"positioning": "test"}'


def test_strip_json_fences_with_plain_fence():
    """JSON wrapped in plain ``` fences (no language tag) must also be stripped."""
    from agents.strategist import _strip_json_fences
    raw = '```\n{"pass": true, "gaps": []}\n```'
    assert _strip_json_fences(raw) == '{"pass": true, "gaps": []}'


def test_strip_json_fences_writer_uses_it(mocker):
    """writer.py must strip fences before json.loads — would have caught the outage."""
    import json
    fenced_proposal = '```json\n{"project_name": "TechFlow", "client_name": "TechFlow"}\n```'

    mock_response = MagicMock()
    mock_response.content = [MagicMock(text=fenced_proposal)]

    mocker.patch("agents.writer.Anthropic")
    import agents.writer as writer_module
    writer_module.client = MagicMock()
    writer_module.client.messages.create.return_value = mock_response

    from agents.state import ProposalState
    state = ProposalState(
        proposal_id="p-1", org_id="o-1", client_name="TechFlow",
        requirements_context="React app",
        client_id=None, org_context="", client_intel={},
        cold_start=False,
        strategy={"positioning": "x", "key_themes": [], "pricing_strategy": "fixed-price",
                  "risks_to_address": [], "tone": "professional"},
        proposal_json=None, review_passed=False, review_gaps=[],
        iteration_count=0, needs_human_review=False,
    )

    from agents.writer import run_writer
    result = run_writer(state)
    # If fence stripping is working, json.loads succeeds and we get the dict
    assert result["proposal_json"]["project_name"] == "TechFlow"


def test_strip_json_fences_reviewer_uses_it(mocker):
    """reviewer.py must strip fences before json.loads."""
    fenced_result = '```json\n{"pass": true, "gaps": []}\n```'

    mock_response = MagicMock()
    mock_response.content = [MagicMock(text=fenced_result)]

    import agents.reviewer as reviewer_module
    reviewer_module.client = MagicMock()
    reviewer_module.client.messages.create.return_value = mock_response

    state = base_state()
    state["proposal_json"] = {"project_name": "Test"}

    from agents.reviewer import run_reviewer
    result = run_reviewer(state)
    assert result["review_passed"] is True
    assert result["review_gaps"] == []


def test_writer_prompt_uses_correct_field_names():
    """Writer prompt must output TypeScript-compatible field names to avoid empty editor sections."""
    from agents.writer import WRITER_PROMPT
    # timeline must use 'details' not 'deliverables'
    assert '"details"' in WRITER_PROMPT, "timeline items must use 'details' not 'deliverables'"
    assert '"deliverables"' not in WRITER_PROMPT, "old field name 'deliverables' must not appear"
    # pricing rows must use 'phase'/'includes' not 'item'/'description'
    assert '"includes"' in WRITER_PROMPT, "pricing rows must use 'includes'"
    # about_section stats must use 'number' not 'value'
    assert '"number"' in WRITER_PROMPT, "about_section stats must use 'number'"
    # architecture rows must use 'boxes' not flat layer/technology/rationale
    assert '"boxes"' in WRITER_PROMPT, "architecture rows must use 'boxes'"
    assert '"layer"' not in WRITER_PROMPT, "old field 'layer' must not appear"
    # tech_stack must use 'role' not 'category'/'description'
    assert '"role"' in WRITER_PROMPT, "tech_stack items must use 'role'"
    assert '"category"' not in WRITER_PROMPT, "old field 'category' must not appear"
    # next_steps must use 'text' not 'description' or 'number'
    assert '"text"' in WRITER_PROMPT, "next_steps steps must use 'text' not 'description'"
