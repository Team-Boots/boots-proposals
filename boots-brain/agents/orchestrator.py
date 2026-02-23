"""
Orchestrator: wires all agent nodes together.
This is the main entry point called by the poll loop in main.py.
Progress is written to agent_runs after each step for Supabase Realtime display.
"""
import logging
from supabase import Client
from agents.state import ProposalState
from agents.context_node import run_context_node
from agents.research_node import run_research_node
from agents.strategist import run_strategist
from agents.writer import run_writer
from agents.reviewer import run_reviewer, should_continue_loop
from agents.commit_node import run_commit_node
from agents.memory_node import run_memory_node
from db import update_agent_run
from config import settings

logger = logging.getLogger("boots-brain.orchestrator")


async def run_agent_pipeline(db: Client, proposal: dict) -> None:
    """
    Full agent pipeline: Context → Research → Strategist → Writer → Reviewer → Commit.
    Errors are caught and propagated to caller (main.py marks brain_status=failed).
    """
    proposal_id = proposal["id"]
    org_id = proposal["org_id"]

    def log_step(status: str, step: str, log_entry: dict = None):
        update_agent_run(db, proposal_id, org_id, status, step, log_entry)
        logger.info(f"[{proposal_id}] {step}")

    # Initialize state
    state: ProposalState = {
        "proposal_id": proposal_id,
        "org_id": org_id,
        "client_name": proposal.get("client_name", "Client"),
        "requirements_context": proposal.get("requirements_context"),
        "client_id": proposal.get("client_id"),
        "website_url": proposal.get("website_url"),
        "org_context": "",
        "client_intel": {},
        "cold_start": True,
        "strategy": None,
        "proposal_json": None,
        "review_passed": False,
        "review_gaps": [],
        "iteration_count": 0,
        "needs_human_review": False,
    }

    # 1. Context Node
    log_step("thinking", f"Researching {state['client_name']}...",
             {"agent": "context", "message": f"Scanning intel on {state['client_name']}. Pulling deal history, org context, and any prior patterns..."})
    context_updates = run_context_node(state, db)
    state.update(context_updates)

    if state["cold_start"]:
        log_step("thinking", f"No history for {state['client_name']}. Using neutral tone.",
                 {"agent": "context", "message": f"No prior history on {state['client_name']}. Starting fresh \u2014 using a neutral, professional tone.", "note": "cold_start"})
    else:
        log_step("thinking", f"Found existing intel on {state['client_name']}.",
                 {"agent": "context", "message": f"Found prior intel on {state['client_name']}. Loaded psychographic profile and deal history into context."})

    # 2. Research Node (prospect website scrape — non-fatal)
    log_step("thinking", f"Checking {state['client_name']}'s online presence...",
             {"agent": "research", "message": f"Looking up {state['client_name']}'s website for services, industry, and positioning clues..."})
    research_updates = run_research_node(state, db)
    state.update(research_updates)

    method = research_updates.get("research_method", "unknown")
    if method == "cached":
        log_step("thinking", f"Loaded cached research on {state['client_name']}.",
                 {"agent": "research", "message": f"Found cached research on {state['client_name']}. Using existing prospect profile."})
    elif method == "jina_scrape":
        pr = state.get("prospect_research", {})
        company = pr.get("company_name", state["client_name"])
        industry = pr.get("industry", "")
        services = pr.get("services", [])
        differentiator = pr.get("differentiator", "")
        size_signals = pr.get("size_signals", "")
        tone = pr.get("tone", "")

        # Build a rich intelligence summary for the user
        intel_parts = [f"Scraped {company}'s website."]
        if industry:
            intel_parts.append(f"Industry: {industry}.")
        if services:
            intel_parts.append(f"Services: {', '.join(services[:5])}.")
        if differentiator:
            intel_parts.append(differentiator)
        if size_signals:
            intel_parts.append(f"Size signals: {size_signals}.")
        if tone:
            intel_parts.append(f"Brand voice: {tone}.")

        intel_msg = " ".join(intel_parts)
        log_step("thinking", f"Researched {company}" + (f" ({industry})" if industry else "") + ".",
                 {"agent": "research", "message": intel_msg})
    elif method == "no_url":
        log_step("thinking", f"No website found for {state['client_name']}. Continuing without prospect research.",
                 {"agent": "research", "message": f"No website URL available for {state['client_name']}. Proposal will use deal context and org knowledge only."})
    else:
        log_step("thinking", f"Could not research {state['client_name']}. Continuing without prospect data.",
                 {"agent": "research", "message": f"Website research failed for {state['client_name']}. No worries — proposal continues with available context."})

    # 3. Strategist Node
    log_step("strategizing", "Building deal strategy...",
             {"agent": "strategist", "message": "Analyzing the deal. Figuring out the right positioning, tone, and what will actually close this one..."})
    strategy_updates = run_strategist(state)
    state.update(strategy_updates)
    positioning = state['strategy'].get('positioning', '')
    tone = state['strategy'].get('tone', '')
    key_themes = state['strategy'].get('key_themes', [])
    themes_str = ', '.join(key_themes[:3]) if key_themes else ''
    strategy_msg = f"Strategy locked. {positioning}" + (f" Tone: {tone}." if tone else '') + (f" Key themes: {themes_str}." if themes_str else '')
    log_step("strategizing", f"Strategy: {positioning}",
             {"agent": "strategist", "message": strategy_msg, "output": state["strategy"]})

    # 4. Writer → Reviewer loop (max REVIEWER_MAX_ITERATIONS)
    gap_feedback = ""
    while True:
        pass_num = state['iteration_count'] + 1
        log_step("writing", f"Drafting proposal (pass {pass_num})...",
                 {"agent": "writer", "message": f"Got the strategy. Writing the full proposal now \u2014 executive summary, architecture, pricing, everything. Pass {pass_num}..."})
        writer_updates = run_writer(state, gap_feedback=gap_feedback)
        state.update(writer_updates)

        log_step("reviewing", "Reviewing completeness...",
                 {"agent": "reviewer", "message": "Checking quality, completeness, and internal consistency of the draft..."})
        reviewer_updates = run_reviewer(state)
        state.update(reviewer_updates)

        decision = should_continue_loop(state, settings.reviewer_max_iterations)

        if decision == "commit":
            if not state["review_passed"]:
                state["needs_human_review"] = True
                flag_count = len(state['review_gaps'])
                log_step("reviewing", "Best-effort draft ready. Flagged for human review.",
                         {"agent": "reviewer",
                          "message": f"Flagged {flag_count} item(s) for your attention. Best draft is ready \u2014 review before sending.",
                          "gaps": state["review_gaps"]})
            else:
                log_step("reviewing", "Proposal passed review.",
                         {"agent": "reviewer", "message": "Passed all quality checks. This one is ready to ship."})
            break
        else:
            gap_feedback = "\n".join(state["review_gaps"])
            gap_count = len(state['review_gaps'])
            log_step("writing", f"Addressing {gap_count} gap(s)...",
                     {"agent": "writer",
                      "message": f"Spotted {gap_count} gap(s) in the draft. Revising and tightening...",
                      "gaps": state["review_gaps"]})

    # 5. Commit Node
    log_step("done", "Your proposal is ready.",
             {"agent": "commit", "message": "Proposal saved successfully. Opening your editor now..."})
    run_commit_node(state, db)

    # 6. Memory Write-Back (non-fatal — never blocks proposal delivery)
    try:
        run_memory_node(state, db)
    except Exception as e:
        logger.warning(f"[{proposal_id}] Memory write-back failed (non-fatal): {e}")

    update_agent_run(db, proposal_id, org_id, "done", "Your proposal is ready.")
