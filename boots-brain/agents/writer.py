"""
Writer Agent: generates full proposal JSON in the org's voice.
Output must match the ProposalData TypeScript type in lib/types.ts.

Token optimization: max_tokens reduced to 8192 (from 16384).
A well-structured proposal JSON doesn't need 16k tokens — 8k is plenty.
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

# 90s per-call timeout — Writer: up to 8192 output tokens = ~30–60s typical
client = Anthropic(timeout=90.0)

WRITER_PROMPT = """You are an expert proposal writer. Generate a complete, professional B2B proposal
as a JSON object. The JSON must exactly match the structure below.

STRATEGY TO FOLLOW:
{strategy}

CLIENT: {client_name}
ORG KNOWLEDGE (your voice and services):
{org_context}

CURRENT DEAL REQUIREMENTS (highest priority):
{requirements_context}

{gap_feedback}

Output ONLY the JSON with this exact structure (fill every field, no nulls):
{{
  "project_name": "string",
  "client_name": "string",
  "subtitle": "string — punchy tagline",
  "prepared_for": "string — client's name/company",
  "cover_footer_text": "Prepared by Boots On The Ground AI",
  "date": "string — current month and year",
  "version": "1.0",
  "executive_summary": {{
    "overview_paragraphs": ["paragraph 1", "paragraph 2"],
    "cards": [{{"title": "str", "value": "str", "description": "str"}}]
  }},
  "problem_section": {{
    "title": "Why This Matters",
    "paragraphs": ["paragraph 1", "paragraph 2"]
  }},
  "features": {{
    "intro": "string",
    "items": [{{"title": "str", "description": "str", "icon": "code"}}]
  }},
  "architecture": {{
    "intro": "string",
    "rows": [{{"layer": "str", "technology": "str", "rationale": "str"}}],
    "note": "Full architecture diagram available upon request"
  }},
  "tech_stack": [{{"name": "str", "category": "str", "description": "str"}}],
  "timeline": [{{
    "phase": "str", "duration": "str", "deliverables": ["str"], "milestone": "str"
  }}],
  "pricing": {{
    "intro": "string",
    "rows": [{{"item": "str", "description": "str", "amount": "str"}}],
    "total_label": "Total Project Investment",
    "total_amount": "str",
    "notes": ["str"]
  }},
  "about_section": {{
    "paragraphs": ["string"],
    "stats": [{{"label": "str", "value": "str"}}]
  }},
  "next_steps": {{
    "steps": [{{"number": 1, "title": "str", "description": "str"}}],
    "footer": "string"
  }}
}}"""


def run_writer(state: ProposalState, gap_feedback: str = "") -> dict:
    gap_section = f"REVIEWER FEEDBACK (address these gaps):\n{gap_feedback}" if gap_feedback else ""

    prompt = WRITER_PROMPT.format(
        strategy=json.dumps(state["strategy"], indent=2),
        client_name=state["client_name"],
        org_context=state["org_context"] or "Standard professional services firm.",
        requirements_context=state.get("requirements_context") or "No specific requirements.",
        gap_feedback=gap_section,
    )

    # max_tokens reduced to 8192 (from 16384) — proposals don't need 16k output tokens
    response = client.messages.create(
        model="claude-sonnet-4-6",
        max_tokens=8192,
        messages=[{"role": "user", "content": prompt}],
    )

    proposal_json = json.loads(_strip_json_fences(response.content[0].text))
    return {
        "proposal_json": proposal_json,
        "iteration_count": state.get("iteration_count", 0) + 1,
    }
