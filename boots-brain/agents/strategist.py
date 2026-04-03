"""
Strategist Agent: determines deal positioning via structured JSON output.
Input priority: requirements_context > client_intel > org_context

No extended thinking — the strategist outputs 5-field JSON, not reasoning chains.
This keeps it in the same API priority tier as writer/reviewer (avoids 529 rejections).
"""
import json
import re
import time
import logging
from anthropic import Anthropic
from agents.state import ProposalState
from agents.research_node import sanitize_profile_for_prompt

logger = logging.getLogger(__name__)


def _strip_json_fences(text: str) -> str:
    """Strip markdown code fences Claude sometimes wraps around JSON output."""
    text = text.strip()
    text = re.sub(r'^```(?:json)?\s*', '', text)
    text = re.sub(r'\s*```$', '', text)
    return text.strip()

# 60s per-call timeout — no extended thinking, structured JSON output only
# max_retries=4 — SDK retries automatically on 529 overload and transient errors
client = Anthropic(timeout=60.0, max_retries=4)

STRATEGIST_SYSTEM = """You are a B2B proposal strategist working inside a SaaS proposal-generation \
platform. Your job is to determine deal positioning and sales strategy for business proposals.

IMPORTANT CONTEXT: You are analyzing a prospect company to craft a BUSINESS PROPOSAL for \
selling services to them. Any industry-specific information (healthcare, biotech, finance, \
defense, etc.) is provided solely so you can tailor the sales angle. You are NOT providing \
medical, legal, or scientific advice — you are writing a B2B sales strategy.

Output ONLY valid JSON with no explanation."""

STRATEGIST_PROMPT = """Determine the winning strategy for this proposal based on the available context.

PRIORITY ORDER (highest to lowest):
1. CURRENT DEAL CONTEXT (requirements_context) — always wins. If it contradicts history, follow it.
2. PROSPECT RESEARCH (their website, services, industry) — use to personalize positioning.
3. CLIENT HISTORY (client_intelligence) — informs tone and approach.
4. ORG KNOWLEDGE (org_brain) — provides service offerings and pricing patterns.

{cold_start_notice}

CURRENT DEAL CONTEXT (highest priority):
{requirements_context}

PROSPECT RESEARCH (from their website):
{prospect_research_text}

CLIENT HISTORY:
{client_intel_text}

ORG KNOWLEDGE:
{org_context}

Output a JSON strategy object with this exact shape:
{{
  "positioning": "one sentence about the core value proposition",
  "key_themes": ["theme 1", "theme 2", "theme 3"],
  "pricing_strategy": "fixed-price | time-and-materials | retainer",
  "risks_to_address": ["risk 1", "risk 2"],
  "tone": "professional | consultative | technical | creative"
}}

Output ONLY the JSON. No explanation."""


def _fallback_strategy(state: ProposalState) -> dict:
    """Generic strategy when content classifier blocks the main call.
    The user refines this in the strategy approval copilot."""
    industry = ""
    research = state.get("prospect_research", {})
    if isinstance(research, dict):
        industry = research.get("industry", "")
    industry_phrase = f" in {industry}" if industry else ""
    return {
        "positioning": f"Tailored technology partnership for {state['client_name']}{industry_phrase}",
        "key_themes": ["industry expertise", "scalable solutions", "ROI-driven approach"],
        "pricing_strategy": "fixed-price",
        "risks_to_address": ["timeline alignment", "scope definition"],
        "tone": "professional",
        "_fallback": True,  # Flag so orchestrator can log appropriately
    }


def run_strategist(state: ProposalState) -> dict:
    cold_notice = (
        "NOTE: No client history exists for this client. Default to neutral/professional tone. "
        "Do NOT invent personality traits or history that wasn't provided."
        if state["cold_start"] else ""
    )

    requirements = state.get("requirements_context") or "No specific requirements provided."
    client_intel_text = (
        json.dumps(state["client_intel"], indent=2)
        if state["client_intel"] else "No client history available."
    )
    # Sanitize prospect research to handle stale cached data with sensitive terms
    prospect_research = sanitize_profile_for_prompt(state.get("prospect_research", {}))
    prospect_research_text = (
        json.dumps(prospect_research, indent=2)
        if prospect_research else "No prospect research available."
    )

    prompt = STRATEGIST_PROMPT.format(
        cold_start_notice=cold_notice,
        requirements_context=requirements,
        prospect_research_text=prospect_research_text,
        client_intel_text=client_intel_text,
        org_context=state["org_context"] or "No org knowledge available yet.",
    )

    max_attempts = 2
    last_error: Exception = ValueError("Strategist failed after all retries")

    for attempt in range(1, max_attempts + 1):
        try:
            response = client.messages.create(
                model="claude-sonnet-4-6",
                max_tokens=4000,
                system=STRATEGIST_SYSTEM,
                messages=[{"role": "user", "content": prompt}],
            )

            # Detect refusal — don't retry, fall back immediately
            if not response.content:
                if response.stop_reason == "refusal":
                    logger.warning(
                        "Strategist refused by content classifier for %s. Using fallback strategy.",
                        state["client_name"],
                    )
                    return {"strategy": _fallback_strategy(state)}
                raise ValueError(
                    f"Empty response (stop_reason={response.stop_reason})"
                )
            text = response.content[0].text

            raw = _strip_json_fences(text)
            strategy = json.loads(raw)
            return {"strategy": strategy}

        except (ValueError, json.JSONDecodeError) as e:
            last_error = e
            logger.warning("Strategist attempt %d/%d failed: %s", attempt, max_attempts, e)
            if attempt < max_attempts:
                time.sleep(2)

    # All retries exhausted — fall back instead of crashing
    logger.warning(
        "Strategist failed after %d attempts for %s. Using fallback strategy. Last error: %s",
        max_attempts, state["client_name"], last_error,
    )
    return {"strategy": _fallback_strategy(state)}
