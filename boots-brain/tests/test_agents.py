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

    # writer.py streams via `with client.messages.stream(...) as stream:` —
    # mock the context manager, its text_stream chunks, and the final message
    mock_stream = MagicMock()
    mock_stream.text_stream = iter([fenced_proposal])
    mock_stream.get_final_message.return_value = MagicMock(
        content=[MagicMock(text=fenced_proposal)], stop_reason="end_turn"
    )

    mocker.patch("agents.writer.Anthropic")
    import agents.writer as writer_module
    writer_module.client = MagicMock()
    writer_module.client.messages.stream.return_value.__enter__.return_value = mock_stream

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


# --- Robust reviewer JSON parsing tests ---
# Root cause of the IBM proposal failure: Claude appends markdown/prose after JSON.

def test_parse_reviewer_output_plain_json():
    """Plain JSON with no fences or trailing content parses cleanly."""
    from agents.reviewer import parse_reviewer_output
    raw = '{"pass": true, "gaps": []}'
    result = parse_reviewer_output(raw)
    assert result == {"pass": True, "gaps": []}


def test_parse_reviewer_output_fenced_json():
    """JSON wrapped in ```json fences parses correctly."""
    from agents.reviewer import parse_reviewer_output
    raw = '```json\n{"pass": true, "gaps": []}\n```'
    result = parse_reviewer_output(raw)
    assert result == {"pass": True, "gaps": []}


def test_parse_reviewer_output_trailing_prose():
    """JSON followed by trailing prose/commentary — the exact IBM failure case."""
    from agents.reviewer import parse_reviewer_output
    raw = '{"pass": true, "gaps": []}\n\nThe proposal looks complete and professional.'
    result = parse_reviewer_output(raw)
    assert result["pass"] is True
    assert result["gaps"] == []


def test_parse_reviewer_output_fenced_with_trailing_prose():
    """JSON in fences followed by extra markdown commentary after closing fence."""
    from agents.reviewer import parse_reviewer_output
    raw = '```json\n{"pass": false, "gaps": ["Missing pricing"]}\n```\n\nThe pricing section needs work.'
    result = parse_reviewer_output(raw)
    assert result["pass"] is False
    assert result["gaps"] == ["Missing pricing"]


def test_parse_reviewer_output_invalid_json_raises():
    """Completely invalid content (no JSON at all) must raise ValueError."""
    from agents.reviewer import parse_reviewer_output
    with pytest.raises(ValueError, match="Reviewer returned invalid JSON"):
        parse_reviewer_output("This is just plain text with no JSON.")


def test_safe_reviewer_call_returns_soft_pass_on_failure():
    """safe_reviewer_call must never crash — returns soft pass on unparseable input."""
    from agents.reviewer import safe_reviewer_call
    result = safe_reviewer_call("totally broken output", proposal_id="p-123")
    assert result["pass"] is True
    assert result["gaps"] == []
    assert result["soft_pass"] is True
    assert "review_warning" in result


def test_safe_reviewer_call_passes_through_valid_json():
    """safe_reviewer_call passes valid JSON through without soft_pass flag."""
    from agents.reviewer import safe_reviewer_call
    result = safe_reviewer_call('{"pass": false, "gaps": ["Missing timeline"]}')
    assert result["pass"] is False
    assert result["gaps"] == ["Missing timeline"]
    assert "soft_pass" not in result


def test_run_reviewer_graceful_on_bad_json(mocker):
    """run_reviewer must NOT crash on invalid JSON — returns soft pass instead."""
    bad_output = '{"pass": true, "gaps": []}\n```\nGreat proposal!\n```'

    mock_response = MagicMock()
    mock_response.content = [MagicMock(text=bad_output)]

    from agents import reviewer as reviewer_module
    reviewer_module.client = MagicMock()
    reviewer_module.client.messages.create.return_value = mock_response

    state = base_state()
    state["proposal_json"] = {"project_name": "IBM Project"}

    from agents.reviewer import run_reviewer
    result = run_reviewer(state)
    assert result["review_passed"] is True
    assert result["review_gaps"] == []


def test_run_reviewer_sets_needs_human_review_on_soft_pass(mocker):
    """When reviewer output is totally unparseable, needs_human_review must be True."""
    mock_response = MagicMock()
    mock_response.content = [MagicMock(text="I think this looks great!")]

    from agents import reviewer as reviewer_module
    reviewer_module.client = MagicMock()
    reviewer_module.client.messages.create.return_value = mock_response

    state = base_state()
    state["proposal_json"] = {"project_name": "Test"}

    from agents.reviewer import run_reviewer
    result = run_reviewer(state)
    assert result["review_passed"] is True
    assert result["needs_human_review"] is True


def test_reviewer_prompt_forbids_backticks():
    """Reviewer prompt must instruct the model to not use backticks or code fences."""
    from agents.reviewer import REVIEWER_PROMPT
    assert "no backticks" in REVIEWER_PROMPT.lower() or "no markdown" in REVIEWER_PROMPT.lower(), \
        "Reviewer prompt must explicitly forbid backticks/markdown"
