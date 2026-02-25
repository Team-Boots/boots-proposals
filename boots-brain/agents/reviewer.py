"""
Reviewer Agent: validates proposal completeness.
CRITICAL: max_iterations guard prevents infinite loops burning API credits.

Token optimization: uses claude-haiku-4-5-20251001 instead of Sonnet.
The reviewer only does structured JSON checking — no creative reasoning needed.
Haiku is ~80% cheaper and perfectly capable for this validation task.
"""
import json
import re
from typing import Optional
from anthropic import Anthropic
from agents.state import ProposalState
from config import settings


def _strip_json_fences(text: str) -> str:
    """Strip markdown code fences Claude sometimes wraps around JSON output."""
    text = text.strip()
    text = re.sub(r'^```(?:json)?\s*', '', text)
    text = re.sub(r'\s*```$', '', text)
    return text.strip()

# 30s per-call timeout — Reviewer: Haiku, 1024 max_tokens = ~5–10s typical
# max_retries=4 — SDK retries automatically on 529 overload and transient errors
client = Anthropic(timeout=30.0, max_retries=4)

REVIEWER_PROMPT = """Review this AI-generated proposal JSON for critical issues only.

ORIGINAL REQUIREMENTS:
{requirements_context}

PROPOSAL JSON (may be truncated for review):
{proposal_json}

ONLY flag issues that would embarrass the sender. Specifically check:
1. Pricing has real dollar amounts (not "$X" or "TBD") — if present
2. Timeline phases have actual durations (not "TBD") — if present
3. Any glaring factual contradictions

DO NOT flag:
- Missing optional sections (the AI may have intentionally omitted them)
- Stylistic preferences or minor wording
- Truncation artifacts from this review window
- Sections that look complete but could theoretically be "more detailed"
- Tech stack mismatches unless the requirement was very explicit

Be generous. A proposal with real content should pass. Only fail if there are genuine gaps that would make the proposal look unprofessional.

Output JSON only:
{{
  "pass": true or false,
  "gaps": ["gap 1", "gap 2"]
}}"""


def run_reviewer(state: ProposalState) -> dict:
    prompt = REVIEWER_PROMPT.format(
        requirements_context=state.get("requirements_context") or "No specific requirements.",
        proposal_json=json.dumps(state["proposal_json"], indent=2)[:20000],  # truncate only very large proposals
    )

    # Haiku for review: ~80% cheaper than Sonnet, fully capable for JSON validation
    response = client.messages.create(
        model="claude-haiku-4-5-20251001",
        max_tokens=1024,
        messages=[{"role": "user", "content": prompt}],
    )

    raw = _strip_json_fences(response.content[0].text)
    try:
        result = json.loads(raw)
    except json.JSONDecodeError as e:
        raise ValueError(f"Reviewer returned invalid JSON: {e}. Raw output: {raw[:200]}") from e
    return {
        "review_passed": result.get("pass", False),
        "review_gaps": result.get("gaps", []),
    }


def should_continue_loop(state: ProposalState, max_iterations: Optional[int] = None) -> str:
    """
    LangGraph conditional edge function.
    Returns 'writer' to loop back, or 'commit' to proceed.
    GUARDRAIL: never loop more than max_iterations times.
    """
    limit = max_iterations if max_iterations is not None else settings.reviewer_max_iterations
    if state["review_passed"] or state.get("iteration_count", 0) >= limit:
        return "commit"
    return "writer"
