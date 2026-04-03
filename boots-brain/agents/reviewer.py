"""
Reviewer Agent: validates proposal completeness.
CRITICAL: max_iterations guard prevents infinite loops burning API credits.

Token optimization: uses claude-haiku-4-5-20251001 instead of Sonnet.
The reviewer only does structured JSON checking — no creative reasoning needed.
Haiku is ~80% cheaper and perfectly capable for this validation task.
"""
import json
import logging
import re
from typing import Optional
from anthropic import Anthropic
from agents.state import ProposalState
from config import settings

logger = logging.getLogger("boots-brain.reviewer")


def _strip_json_fences(text: str) -> str:
    """Strip markdown code fences Claude sometimes wraps around JSON output."""
    text = text.strip()
    text = re.sub(r'^```(?:json)?\s*', '', text)
    text = re.sub(r'\s*```$', '', text)
    return text.strip()


def parse_reviewer_output(raw: str) -> dict:
    """
    Robustly parses Reviewer agent output even when the LLM appends
    markdown, code fences, or prose after the closing brace.

    Handles all known failure modes:
      - ```json\\n{...}\\n```\\nExtra prose...
      - {...}\\n```\\nExtra prose...
      - Plain {...} (ideal case, still works)
    """
    # Strip markdown code fences first
    cleaned = re.sub(r'```json\s*', '', raw, flags=re.IGNORECASE)
    cleaned = re.sub(r'```\s*', '', cleaned).strip()

    # Try full parse on cleaned text (handles ideal case with no trailing content)
    try:
        return json.loads(cleaned)
    except json.JSONDecodeError:
        pass

    # Extract the first complete JSON object using brace counting — handles nested objects
    start = cleaned.find('{')
    if start != -1:
        depth = 0
        for i in range(start, len(cleaned)):
            if cleaned[i] == '{':
                depth += 1
            elif cleaned[i] == '}':
                depth -= 1
            if depth == 0:
                try:
                    return json.loads(cleaned[start:i + 1])
                except json.JSONDecodeError:
                    break

    raise ValueError(
        f"Reviewer returned invalid JSON after all extraction attempts.\n"
        f"Raw output (first 200 chars): {raw[:200]}"
    )


def safe_reviewer_call(raw: str, proposal_id: str = "") -> dict:
    """
    Wraps parse_reviewer_output with graceful degradation.
    A reviewer parse failure should NEVER block a complete proposal from saving.
    """
    try:
        return parse_reviewer_output(raw)
    except (ValueError, json.JSONDecodeError) as e:
        logger.warning(f"[REVIEWER] Parse failed for proposal {proposal_id}: {e}")
        logger.warning(f"[REVIEWER] Defaulting to soft pass — proposal will save with needs_human_review=True")
        return {
            "pass": True,
            "gaps": [],
            "review_warning": str(e),
            "soft_pass": True,
        }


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

Return ONLY a raw JSON object with this exact shape — no markdown, no backticks, no code fences, no explanation after the closing brace:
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
        system=(
            "You are a proposal reviewer working inside a SaaS proposal-generation platform. "
            "You review B2B business proposals for quality and completeness. "
            "Any industry-specific content is business proposal material, not professional advice."
        ),
        messages=[{"role": "user", "content": prompt}],
    )

    raw = response.content[0].text
    proposal_id = state.get("proposal_id", "")
    result = safe_reviewer_call(raw, proposal_id=proposal_id)
    needs_human_review = result.get("soft_pass", False)
    return {
        "review_passed": result.get("pass", False),
        "review_gaps": result.get("gaps", []),
        "needs_human_review": needs_human_review,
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
