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
client = Anthropic(timeout=30.0)

REVIEWER_PROMPT = """Review this proposal JSON for completeness and quality.

ORIGINAL REQUIREMENTS:
{requirements_context}

PROPOSAL JSON:
{proposal_json}

Check for:
1. All required JSON fields are present and non-empty
2. Pricing section has actual dollar amounts (not placeholders)
3. Timeline is specific (not "TBD")
4. Tech stack matches requirements (e.g., if React was requested, React appears)
5. Any requirements from the context that are not addressed

Output JSON only:
{{
  "pass": true or false,
  "gaps": ["gap 1", "gap 2"]
}}"""


def run_reviewer(state: ProposalState) -> dict:
    prompt = REVIEWER_PROMPT.format(
        requirements_context=state.get("requirements_context") or "No specific requirements.",
        proposal_json=json.dumps(state["proposal_json"], indent=2)[:6000],  # truncate if huge
    )

    # Haiku for review: ~80% cheaper than Sonnet, fully capable for JSON validation
    response = client.messages.create(
        model="claude-haiku-4-5-20251001",
        max_tokens=1024,
        messages=[{"role": "user", "content": prompt}],
    )

    result = json.loads(_strip_json_fences(response.content[0].text))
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
