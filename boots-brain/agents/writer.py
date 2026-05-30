"""
Writer Agent: generates full proposal JSON in the org's voice.
Output must match the ProposalData TypeScript type in lib/types.ts.

Token optimization: max_tokens reduced to 8192 (from 16384).
A well-structured proposal JSON doesn't need 16k tokens — 8k is plenty.

Streaming: uses client.messages.stream() to get tokens incrementally.
As each top-level section key is detected in the accumulating JSON,
a progress callback fires so the orchestrator can update agent_runs
in real time — giving users section-by-section visibility instead of
a blank spinner for 60-120 seconds.
"""
import json
import logging
import re
from typing import Callable, Optional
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

# 120s per-call timeout — extended budget for complex proposals
# max_retries=4 — SDK retries automatically on 529 overload and transient errors
client = Anthropic(timeout=120.0, max_retries=4)

WRITER_PROMPT = """You are an expert proposal writer. Generate a complete, professional B2B proposal
as a JSON object. The JSON must exactly match the structure below.

TODAY'S DATE: {current_date}

STRATEGY TO FOLLOW:
{strategy}

CLIENT: {client_name}
PROSPECT RESEARCH (their website — use to personalize the proposal):
{prospect_research_text}

ORG KNOWLEDGE (your voice and services):
{org_context}

CURRENT DEAL REQUIREMENTS (highest priority):
{requirements_context}

{gap_feedback}

ARCHITECTURE BOX TYPES for color-coded diagrams:
- compute: grey/infra (servers, containers, frontend)
- ai: gold/AI (LLMs, ML models, AI APIs)
- storage: teal/data (databases, caches, object storage)
- external: coral/3rd-party (Stripe, Twilio, external APIs)
- delivery: coral/output (CDN, email, notification services)
Use VARIED types across boxes so the architecture diagram has visual depth and color.

Output ONLY the JSON with this exact structure (fill every field, no nulls):
{{
  "project_name": "string",
  "client_name": "string",
  "subtitle": "string — punchy tagline",
  "prepared_for": "string — client's name/company",
  "cover_footer_text": "Prepared by Boots On The Ground AI",
  "date": "{current_date}",
  "version": "1.0",
  "executive_summary": {{
    "overview_paragraphs": ["paragraph 1", "paragraph 2"],
    "cards": [{{"icon": "zap", "title": "str", "text": "str"}}]
  }},
  "problem_section": {{
    "title": "Why This Matters",
    "paragraphs": ["paragraph 1", "paragraph 2"]
  }},
  "features": {{
    "intro": "string",
    "items": [{{"title": "str", "text": "str"}}]
  }},
  "architecture": {{
    "intro": "string",
    "rows": [{{"boxes": [{{"label": "str", "sub": "str", "type": "compute|ai|storage|external|delivery"}}]}}],
    "note": "Full architecture diagram available upon request"
  }},
  "tech_stack": [{{"name": "str", "role": "str"}}],
  "timeline": [{{
    "phase": "str", "title": "str", "duration": "str", "details": ["str"], "completed": false
  }}],
  "pricing": {{
    "intro": "string",
    "rows": [{{"phase": "str", "includes": "str", "amount": "str"}}],
    "total_label": "Total Project Investment",
    "total_amount": "str",
    "notes": ["str"]
  }},
  "about_section": {{
    "paragraphs": ["string"],
    "stats": [{{"number": "str", "label": "str"}}]
  }},
  "next_steps": {{
    "steps": [{{"title": "str", "text": "str"}}],
    "footer": "string"
  }}
}}"""


# Top-level JSON keys that map to proposal sections — used for progress detection.
# Order matches the WRITER_PROMPT output structure.
SECTION_KEYS = [
    "executive_summary",
    "problem_section",
    "features",
    "architecture",
    "tech_stack",
    "timeline",
    "pricing",
    "about_section",
    "next_steps",
]

# Human-readable labels for progress messages
SECTION_LABELS = {
    "executive_summary": "Executive Summary",
    "problem_section": "Problem Statement",
    "features": "Features",
    "architecture": "Architecture",
    "tech_stack": "Tech Stack",
    "timeline": "Timeline",
    "pricing": "Pricing",
    "about_section": "About",
    "next_steps": "Next Steps",
}


def _detect_sections_in_progress(accumulated: str, already_seen: set) -> list[str]:
    """Detect newly started top-level section keys in the accumulating JSON text.

    Uses a simple regex scan for top-level key patterns like "executive_summary":
    This is reliable because the writer outputs a flat JSON object with known keys.
    Returns list of newly detected section keys (not previously seen).
    """
    newly_found = []
    for key in SECTION_KEYS:
        if key not in already_seen:
            # Anchor to line start so nested keys inside section objects don't
            # fire early (e.g., problem_section.features won't match "features")
            pattern = rf'^\s*"{key}"\s*:'
            if re.search(pattern, accumulated, re.MULTILINE):
                newly_found.append(key)
                already_seen.add(key)
    return newly_found


def run_writer(
    state: ProposalState,
    gap_feedback: str = "",
    on_section_progress: Optional[Callable[[str, str], None]] = None,
) -> dict:
    """Run the writer agent with streaming for real-time section progress.

    Args:
        state: Current pipeline state.
        gap_feedback: Reviewer feedback for rewrite passes.
        on_section_progress: Optional callback(section_key, section_label) called
            when a new section is detected in the streaming output.
    """
    gap_section = f"REVIEWER FEEDBACK (address these gaps):\n{gap_feedback}" if gap_feedback else ""
    # Sanitize prospect research to handle stale cached data with sensitive terms
    prospect_research = sanitize_profile_for_prompt(state.get("prospect_research", {}))
    prospect_research_text = (
        json.dumps(prospect_research, indent=2)
        if prospect_research else "No prospect research available."
    )

    from datetime import datetime
    current_date = datetime.now().strftime("%B %Y")

    prompt = WRITER_PROMPT.format(
        strategy=json.dumps(state["strategy"], indent=2),
        client_name=state["client_name"],
        prospect_research_text=prospect_research_text,
        org_context=state["org_context"] or "Standard professional services firm.",
        requirements_context=state.get("requirements_context") or "No specific requirements.",
        gap_feedback=gap_section,
        current_date=current_date,
    )

    system_prompt = (
        "You are a proposal writer working inside a SaaS proposal-generation platform. "
        "You write B2B business proposals for selling services to prospect companies. "
        "Any industry-specific information (healthcare, biotech, finance, defense, etc.) "
        "is provided solely to tailor the proposal. You are NOT providing medical, legal, "
        "or scientific advice — you are writing a business sales document."
    )

    # Stream the response for real-time section progress visibility.
    # max_tokens reduced to 8192 (from 16384) — proposals don't need 16k output tokens.
    accumulated_text = ""
    seen_sections: set[str] = set()

    with client.messages.stream(
        model="claude-sonnet-4-6",
        max_tokens=8192,
        system=system_prompt,
        messages=[{"role": "user", "content": prompt}],
    ) as stream:
        for text_chunk in stream.text_stream:
            accumulated_text += text_chunk

            # Check for newly detected sections in the accumulating output
            if on_section_progress:
                new_sections = _detect_sections_in_progress(accumulated_text, seen_sections)
                for section_key in new_sections:
                    label = SECTION_LABELS.get(section_key, section_key)
                    on_section_progress(section_key, label)

        # Get the final message to check for refusal / empty response
        final_message = stream.get_final_message()

    if not final_message.content:
        reason = final_message.stop_reason
        if reason == "refusal":
            raise ValueError(
                f"Content classifier blocked proposal writing for {state['client_name']}. "
                "The prospect's industry may have triggered safety filters. "
                "Try simplifying the prospect description or removing technical details from deal requirements."
            )
        raise ValueError(f"Writer returned empty response (stop_reason={reason})")

    raw = _strip_json_fences(accumulated_text)
    try:
        proposal_json = json.loads(raw)
    except json.JSONDecodeError as e:
        raise ValueError(f"Writer returned invalid JSON: {e}. Raw output: {raw[:200]}") from e
    return {
        "proposal_json": proposal_json,
        "iteration_count": state.get("iteration_count", 0) + 1,
    }
