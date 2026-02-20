"""
Orchestrator: wires all agent nodes together.
This is the main entry point called by the poll loop in main.py.
Progress is written to agent_runs after each step for Supabase Realtime display.
"""
import logging
from supabase import Client
from agents.state import ProposalState
from agents.context_node import run_context_node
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
    Full agent pipeline: Context → Strategist → Writer → Reviewer → Commit.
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
    log_step("thinking", f"Researching {state['client_name']}...")
    context_updates = run_context_node(state, db)
    state.update(context_updates)

    if state["cold_start"]:
        log_step("thinking", f"No history for {state['client_name']}. Using neutral tone.",
                 {"agent": "context", "note": "cold_start"})

    # 2. Strategist Node
    log_step("strategizing", "Analyzing deal strategy...")
    strategy_updates = run_strategist(state)
    state.update(strategy_updates)
    log_step("strategizing", f"Strategy: {state['strategy'].get('positioning', '')}",
             {"agent": "strategist", "output": state["strategy"]})

    # 3. Writer → Reviewer loop (max REVIEWER_MAX_ITERATIONS)
    gap_feedback = ""
    while True:
        log_step("writing", f"Drafting proposal (pass {state['iteration_count'] + 1})...")
        writer_updates = run_writer(state, gap_feedback=gap_feedback)
        state.update(writer_updates)

        log_step("reviewing", "Reviewing completeness...")
        reviewer_updates = run_reviewer(state)
        state.update(reviewer_updates)

        decision = should_continue_loop(state, settings.reviewer_max_iterations)

        if decision == "commit":
            if not state["review_passed"]:
                state["needs_human_review"] = True
                log_step("reviewing", "Best-effort draft ready. Flagged for human review.",
                         {"agent": "reviewer", "gaps": state["review_gaps"]})
            break
        else:
            gap_feedback = "\n".join(state["review_gaps"])
            log_step("writing", f"Addressing {len(state['review_gaps'])} gap(s)...",
                     {"agent": "reviewer", "gaps": state["review_gaps"]})

    # 4. Commit Node
    log_step("done", "Your proposal is ready.")
    run_commit_node(state, db)

    # 5. Memory Write-Back (non-fatal — never blocks proposal delivery)
    try:
        run_memory_node(state, db)
    except Exception as e:
        logger.warning(f"[{proposal_id}] Memory write-back failed (non-fatal): {e}")

    update_agent_run(db, proposal_id, org_id, "done", "Your proposal is ready.")
