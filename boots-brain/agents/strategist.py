"""
Strategist Agent: determines deal positioning via structured JSON output.
Input priority: requirements_context > client_intel > org_context

No extended thinking — the strategist outputs 5-field JSON, not reasoning chains.
This keeps it in the same API priority tier as writer/reviewer (avoids 529 rejections).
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

# 60s per-call timeout — no extended thinking, structured JSON output only
# max_retries=4 — SDK retries automatically on 529 overload and transient errors
client = Anthropic(timeout=60.0, max_retries=4)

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

    response = client.messages.create(
        model="claude-sonnet-4-6",
        max_tokens=4000,
        messages=[{"role": "user", "content": prompt}],
    )

    text = response.content[0].text

    raw = _strip_json_fences(text)
    try:
        strategy = json.loads(raw)
    except json.JSONDecodeError as e:
        raise ValueError(f"Strategist returned invalid JSON: {e}. Raw output: {raw[:200]}") from e
    return {"strategy": strategy}
