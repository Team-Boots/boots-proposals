"""
Strategist Agent: uses extended thinking to determine deal positioning.
Input priority: requirements_context > client_intel > org_context

Token optimization: thinking budget reduced to 1500 (from 5000).
Strategy formation doesn't require deep reasoning chains — 1500 is plenty.
"""
import json
import re
from anthropic import Anthropic
from agents.state import ProposalState


def _strip_json_fences(text: str) -> str:
    """Strip markdown code fences Claude sometimes wraps around JSON output."""
    text = text.strip()
    text = re.sub(r'^```(?:json)?\s*', '', text)
    text = re.sub(r'\s*```$', '', text)
    return text.strip()

# 120s per-call timeout — extended thinking + cold API starts need 2x headroom
client = Anthropic(timeout=120.0)

STRATEGIST_PROMPT = """You are a senior B2B proposal strategist. Determine the winning strategy
for this proposal based on the available context.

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
    prospect_research = state.get("prospect_research", {})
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

    # Extended thinking for complex reasoning — budget capped at 1500 tokens
    # (reduced from 5000; strategy formation doesn't need deep reasoning chains)
    response = client.messages.create(
        model="claude-sonnet-4-6",
        max_tokens=4000,
        thinking={"type": "enabled", "budget_tokens": 1500},
        messages=[{"role": "user", "content": prompt}],
    )

    # Extract text block (not thinking block)
    text = next(
        block.text for block in response.content if block.type == "text"
    )

    raw = _strip_json_fences(text)
    try:
        strategy = json.loads(raw)
    except json.JSONDecodeError as e:
        raise ValueError(f"Strategist returned invalid JSON: {e}. Raw output: {raw[:200]}") from e
    return {"strategy": strategy}
