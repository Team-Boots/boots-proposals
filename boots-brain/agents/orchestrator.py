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
from db import update_agent_run, update_agent_run_field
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
        "similar_clients": [],
        "strategy": None,
        "proposal_json": None,
        "review_passed": False,
        "review_gaps": [],
        "iteration_count": 0,
        "needs_human_review": False,
    }

    # 1. Context Node
    log_step("thinking", f"Loading memory for {state['client_name']}...",
             {"agent": "context", "message": f"Checking memory for {state['client_name']} — deal history, preferred tone, pricing patterns, org knowledge..."})
    context_updates = run_context_node(state, db)
    state.update(context_updates)

    if state["cold_start"]:
        log_step("thinking", f"First proposal for {state['client_name']}.",
                 {"agent": "context", "message": f"No prior history found for {state['client_name']} — this is a cold start. Using neutral professional tone and relying on deal context.", "note": "cold_start"})
    else:
        # Surface what we actually found from client_intel
        intel = state.get("client_intel", {})
        deal_history = intel.get("deal_history", [])
        psychographics = intel.get("psychographics", {})
        deal_count = len(deal_history) if isinstance(deal_history, list) else 0
        risk = psychographics.get("risk_tolerance", "")
        tone_pref = psychographics.get("preferred_tone", "")

        intel_parts = []
        if deal_count > 0:
            intel_parts.append(f"Found {deal_count} previous proposal{'s' if deal_count != 1 else ''} for {state['client_name']}.")
        else:
            intel_parts.append(f"Found existing profile for {state['client_name']}.")
        if risk:
            intel_parts.append(f"Risk tolerance: {risk}.")
        if tone_pref:
            intel_parts.append(f"Preferred tone: {tone_pref}.")
        intel_parts.append("Loaded into context.")

        log_step("thinking", f"Loaded {deal_count} prior deal(s) for {state['client_name']}.",
                 {"agent": "context", "message": " ".join(intel_parts)})

    # 2. Research Node (prospect website scrape — non-fatal)
    website_url = state.get("website_url")
    if website_url:
        research_pre_msg = f"Scraping {website_url} for services, positioning, and competitive intel..."
    else:
        research_pre_msg = f"Looking up {state['client_name']} online — searching for their website, services, and industry signals..."
    log_step("thinking", f"Researching {state['client_name']} online...",
             {"agent": "research", "message": research_pre_msg})
    research_updates = run_research_node(state, db)
    state.update(research_updates)

    method = research_updates.get("research_method", "unknown")
    if method == "cached":
        pr = state.get("prospect_research", {})
        industry = pr.get("industry", "")
        services = pr.get("services", [])
        cached_msg = f"Using cached intel for {state['client_name']} — no need to re-scrape."
        if industry:
            cached_msg += f" Industry: {industry}."
        if services:
            cached_msg += f" Known services: {', '.join(services[:3])}."
        log_step("thinking", f"Loaded cached intel for {state['client_name']}.",
                 {"agent": "research", "message": cached_msg})
    elif method == "jina_scrape":
        pr = state.get("prospect_research", {})
        company = pr.get("company_name", state["client_name"])
        industry = pr.get("industry", "")
        services = pr.get("services", [])
        differentiator = pr.get("differentiator", "")
        size_signals = pr.get("size_signals", "")
        tone = pr.get("tone", "")

        intel_parts = [f"Scraped {company}'s website."]
        if industry:
            intel_parts.append(f"Industry: {industry}.")
        if services:
            svc_list = ', '.join(services[:4])
            intel_parts.append(f"Services: {svc_list}.")
        if differentiator:
            intel_parts.append(differentiator)
        if size_signals:
            intel_parts.append(f"Size: {size_signals}.")
        if tone:
            intel_parts.append(f"Brand voice: {tone}.")

        intel_msg = " ".join(intel_parts)
        log_step("thinking", f"Researched {company}" + (f" — {industry}" if industry else "") + ".",
                 {"agent": "research", "message": intel_msg})
    elif method == "no_url":
        log_step("thinking", f"No website for {state['client_name']} — using deal context only.",
                 {"agent": "research", "message": f"No website URL for {state['client_name']}. Proposal will be built from deal requirements and org knowledge — that's usually enough."})
    else:
        log_step("thinking", f"Website research skipped — continuing with available context.",
                 {"agent": "research", "message": f"Couldn't pull website data for {state['client_name']} (scrape failed or timed out). Continuing with deal context — proposal quality won't be affected."})

    # 3. Strategist Node
    # Build a pre-call message showing what inputs the strategist has to work with
    has_research = bool(state.get("prospect_research"))
    has_history = not state["cold_start"]
    has_req = bool(state.get("requirements_context"))
    inputs = []
    if has_req:
        inputs.append("deal requirements")
    if has_research:
        inputs.append("prospect research")
    if has_history:
        inputs.append("client history")
    inputs_str = ", ".join(inputs) if inputs else "deal context"
    log_step("strategizing", "Building deal strategy...",
             {"agent": "strategist", "message": f"Determining the winning angle for {state['client_name']}. Working from: {inputs_str}."})
    try:
        strategy_updates = run_strategist(state)
    except Exception as e:
        update_agent_run_field(db, proposal_id, "failed_step", "strategist")
        log_step("failed", "Strategy generation failed.",
                 {"agent": "strategist", "message": f"Strategy generation failed: {e}"})
        raise
    state.update(strategy_updates)
    is_fallback = state['strategy'].get('_fallback', False)
    positioning = state['strategy'].get('positioning', '')
    tone = state['strategy'].get('tone', '')
    key_themes = state['strategy'].get('key_themes', [])
    risks = state['strategy'].get('risks_to_address', [])
    pricing_strategy = state['strategy'].get('pricing_strategy', '')
    themes_str = ', '.join(key_themes[:3]) if key_themes else ''
    risk_count = len(risks)
    if is_fallback:
        strategy_msg = (
            f"Content filters blocked the full strategy for {state['client_name']}. "
            "Using a generic starting strategy — review and customize it in the copilot."
        )
        log_step("strategizing", "Strategy generated (generic — customize in copilot)",
                 {"agent": "strategist", "message": strategy_msg, "output": state["strategy"]})
    else:
        strategy_parts = [f"Strategy locked: {positioning}"]
        if tone:
            strategy_parts.append(f"{tone} tone")
        if pricing_strategy:
            strategy_parts.append(f"{pricing_strategy} pricing")
        if risk_count:
            strategy_parts.append(f"addressing {risk_count} risk{'s' if risk_count != 1 else ''}: {', '.join(risks[:2])}")
        strategy_msg = ". ".join(strategy_parts) + "."
        if themes_str:
            strategy_msg += f" Key themes: {themes_str}."
        log_step("strategizing", f"Strategy locked — {tone} tone, {positioning[:60]}{'...' if len(positioning) > 60 else ''}",
                 {"agent": "strategist", "message": strategy_msg, "output": state["strategy"]})

    # 4. Pause for user approval before writing
    # Store strategy output and set awaiting status — pipeline stops here.
    # User approves via /api/brain/approve-strategy, which sets resume_from='strategy'
    # and brain_status='queued'. Poll loop picks it up and calls resume_from_strategy_approval.
    update_agent_run_field(db, proposal_id, "strategy_output", state["strategy"])
    log_step("awaiting_strategy_approval", "Strategy ready — waiting for your approval.",
             {"agent": "strategist", "message": "Strategy ready — review it in the copilot and approve or redirect.", "awaiting_approval": True})
    return


async def _run_writer_reviewer_commit(
    db: Client, state: ProposalState, log_step, gap_feedback: str = ""
) -> None:
    """Writer → Reviewer loop → Commit → Memory. Callable standalone for resume_from."""
    proposal_id = state["proposal_id"]
    org_id = state["org_id"]

    while True:
        pass_num = state['iteration_count'] + 1
        # Surface the strategy angle so users know the writer has context
        strat_angle = state['strategy'].get('positioning', '') if state.get('strategy') else ''
        if pass_num == 1:
            writer_pre = f"Writing the full proposal for {state['client_name']} — executive summary, architecture, pricing, timeline, everything."
            if strat_angle:
                writer_pre += f" Leading angle: {strat_angle}."
        else:
            writer_pre = f"Rewriting pass {pass_num} — incorporating reviewer feedback. Tightening the draft."
        log_step("writing", f"Writing proposal (pass {pass_num})...",
                 {"agent": "writer", "message": writer_pre})

        # Section progress callback — fires as each section is detected in the stream
        sections_written = []

        def _on_section_progress(section_key: str, section_label: str) -> None:
            sections_written.append(section_key)
            count = len(sections_written)
            log_step(
                "writing",
                f"Writing: {section_label} ({count}/9 sections)...",
                {
                    "agent": "writer",
                    "message": f"Writing {section_label}... ({count} of 9 sections started)",
                    "section_key": section_key,
                    "sections_started": count,
                },
            )

        try:
            writer_updates = run_writer(
                state,
                gap_feedback=gap_feedback,
                on_section_progress=_on_section_progress,
            )
        except Exception as e:
            update_agent_run_field(db, proposal_id, "failed_step", "writer")
            log_step("failed", "Proposal writing failed.",
                     {"agent": "writer", "message": f"Proposal writing failed: {e}"})
            raise
        state.update(writer_updates)

        # Cache writer output before reviewer runs (for resume-from-step)
        if state.get("proposal_json"):
            try:
                update_agent_run_field(db, proposal_id, "cached_writer_output", state["proposal_json"])
            except Exception as cache_err:
                logger.warning(f"[{proposal_id}] Failed to cache writer output (non-fatal): {cache_err}")

        # Count sections written for reviewer pre-message
        proposal_json = state.get("proposal_json") or {}
        section_count = len([k for k, v in proposal_json.items() if v and not isinstance(v, str)])
        timeline = proposal_json.get("timeline", [])
        phase_count = len(timeline) if isinstance(timeline, list) else 0
        draft_summary = f"Draft complete — {section_count} section{'s' if section_count != 1 else ''}"
        if phase_count:
            draft_summary += f", {phase_count} timeline phase{'s' if phase_count != 1 else ''}"
        draft_summary += ". Sending to reviewer for quality check..."
        log_step("reviewing", "Reviewer checking draft...",
                 {"agent": "reviewer", "message": draft_summary})
        try:
            reviewer_updates = run_reviewer(state)
        except Exception as e:
            update_agent_run_field(db, proposal_id, "failed_step", "reviewer")
            log_step("failed", "Review check failed.",
                     {"agent": "reviewer", "message": f"Review check failed: {e}"})
            raise
        state.update(reviewer_updates)

        decision = should_continue_loop(state, settings.reviewer_max_iterations)

        if decision == "commit":
            if not state["review_passed"]:
                state["needs_human_review"] = True
                flag_count = len(state['review_gaps'])
                gap_list = state['review_gaps'][:3]  # show up to 3 gaps
                gap_preview = "; ".join(gap_list) if gap_list else "see details"
                log_step("reviewing", f"Draft ready — {flag_count} item(s) flagged for your review.",
                         {"agent": "reviewer",
                          "message": f"Reviewer flagged {flag_count} item{'s' if flag_count != 1 else ''} to check before sending: {gap_preview}. Best-effort draft is ready in your editor.",
                          "gaps": state["review_gaps"]})
            else:
                attempt_word = "first attempt" if state.get("iteration_count", 1) == 1 else f"pass {state.get('iteration_count', 1)}"
                log_step("reviewing", "Reviewer passed — proposal is ready.",
                         {"agent": "reviewer", "message": f"Reviewer passed on {attempt_word} — no gaps found. Saving final proposal now."})
            break
        else:
            gap_feedback = "\n".join(state["review_gaps"])
            gap_count = len(state['review_gaps'])
            gap_preview = "; ".join(state['review_gaps'][:2])
            log_step("writing", f"Revising — addressing {gap_count} reviewer note(s)...",
                     {"agent": "writer",
                      "message": f"Reviewer found {gap_count} gap{'s' if gap_count != 1 else ''}: {gap_preview}. Revising now.",
                      "gaps": state["review_gaps"]})

    # 5. Commit Node
    proposal_name = (state.get("proposal_json") or {}).get("project_name", "proposal")
    log_step("done", "Your proposal is ready.",
             {"agent": "commit", "message": f'"{proposal_name}" saved successfully. Opening your editor now — review, adjust, and send.'})
    run_commit_node(state, db)

    # 6. Memory Write-Back (non-fatal — never blocks proposal delivery)
    try:
        run_memory_node(state, db)
    except Exception as e:
        logger.warning(f"[{proposal_id}] Memory write-back failed (non-fatal): {e}")

    update_agent_run(db, proposal_id, org_id, "done", "Your proposal is ready.")


async def resume_from_strategy_approval(db: Client, proposal: dict, approved_strategy: dict) -> None:
    """
    Resume a paused pipeline after the user approved (or modified) the strategy.
    Skips Context, Research, and Strategist — runs Writer → Reviewer → Commit with the approved strategy.
    """
    proposal_id = proposal["id"]
    org_id = proposal["org_id"]

    def log_step(status: str, step: str, log_entry: dict = None):
        update_agent_run(db, proposal_id, org_id, status, step, log_entry)
        logger.info(f"[{proposal_id}] (resume-strategy) {step}")

    # Build state with approved strategy and context from the proposal row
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
        "similar_clients": [],
        "strategy": approved_strategy,
        "proposal_json": None,
        "review_passed": False,
        "review_gaps": [],
        "iteration_count": 0,
        "needs_human_review": False,
    }

    # Reload org context and client intel so the writer has full context
    context_updates = run_context_node(state, db)
    state.update(context_updates)

    # Reload prospect research if available
    research_updates = run_research_node(state, db)
    state.update(research_updates)

    # Clear resume_from so the pipeline doesn't loop if re-queued
    update_agent_run_field(db, proposal_id, "resume_from", None)

    positioning = approved_strategy.get("positioning", "")
    tone = approved_strategy.get("tone", "")
    log_step("writing", f"Strategy approved — writing proposal with {tone} tone.",
             {"agent": "strategist", "message": f"User approved strategy: {positioning}. Handing off to writer."})

    await _run_writer_reviewer_commit(db, state, log_step)


async def resume_from_reviewer(db: Client, proposal: dict, cached_writer_output: dict) -> None:
    """
    Resume a failed pipeline from the reviewer step using cached writer output.
    Skips Context, Research, Strategist, and Writer — replays only Reviewer → Commit.
    """
    proposal_id = proposal["id"]
    org_id = proposal["org_id"]

    def log_step(status: str, step: str, log_entry: dict = None):
        update_agent_run(db, proposal_id, org_id, status, step, log_entry)
        logger.info(f"[{proposal_id}] (resume) {step}")

    # Build minimal state with cached writer output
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
        "similar_clients": [],
        "strategy": None,
        "proposal_json": cached_writer_output,
        "review_passed": False,
        "review_gaps": [],
        "iteration_count": 0,
        "needs_human_review": False,
    }

    log_step("reviewing", "Resuming from reviewer — using cached draft.",
             {"agent": "context", "message": "Skipping Research, Strategy, and Writer — cached draft found. Re-running reviewer only."})

    # Mark resume_from on the agent_run
    update_agent_run_field(db, proposal_id, "resume_from", "reviewer")

    # Run only Reviewer → Commit (no writer pass — go straight to review)
    proposal_json = state.get("proposal_json") or {}
    section_count = len([k for k, v in proposal_json.items() if v and not isinstance(v, str)])
    log_step("reviewing", "Reviewer checking cached draft...",
             {"agent": "reviewer", "message": f"Reviewing cached draft ({section_count} sections) — checking for gaps..."})

    try:
        reviewer_updates = run_reviewer(state)
    except Exception as e:
        update_agent_run_field(db, proposal_id, "failed_step", "reviewer")
        log_step("failed", "Review check failed.",
                 {"agent": "reviewer", "message": f"Review check failed on resume: {e}"})
        raise
    state.update(reviewer_updates)

    if not state["review_passed"]:
        state["needs_human_review"] = True
        flag_count = len(state['review_gaps'])
        gap_preview = "; ".join(state['review_gaps'][:3]) if state['review_gaps'] else "see details"
        log_step("reviewing", f"Draft ready — {flag_count} item(s) flagged for your review.",
                 {"agent": "reviewer",
                  "message": f"Reviewer flagged {flag_count} item{'s' if flag_count != 1 else ''}: {gap_preview}. Best-effort draft is ready.",
                  "gaps": state["review_gaps"]})
    else:
        log_step("reviewing", "Reviewer passed — proposal is ready.",
                 {"agent": "reviewer", "message": "Reviewer passed on resume — no gaps found. Saving final proposal now."})

    # Commit
    proposal_name = (state.get("proposal_json") or {}).get("project_name", "proposal")
    log_step("done", "Your proposal is ready.",
             {"agent": "commit", "message": f'"{proposal_name}" saved successfully. Opening your editor now — review, adjust, and send.'})
    run_commit_node(state, db)

    # Memory write-back (non-fatal)
    try:
        run_memory_node(state, db)
    except Exception as e:
        logger.warning(f"[{proposal_id}] Memory write-back failed (non-fatal): {e}")

    update_agent_run(db, proposal_id, org_id, "done", "Your proposal is ready.")
