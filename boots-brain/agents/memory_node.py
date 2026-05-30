"""
Memory Node: writes what the pipeline learned back to client_intelligence.
Runs after commit_node. Non-fatal — failures are logged but never crash the pipeline.
"""
import logging
from datetime import datetime
from supabase import Client
from agents.state import ProposalState
from memory.client_intel import upsert_client_intel

logger = logging.getLogger("boots-brain.memory_node")


def run_memory_node(state: ProposalState, db: Client) -> None:
    """After commit_node: consolidate strategy insights into client_intelligence."""
    strategy = state.get("strategy")
    client_name = state.get("client_name")

    if not strategy or not client_name:
        logger.debug("Skipping memory write — missing strategy or client_name")
        return

    new_psychographics = {
        "preferred_tone": strategy.get("tone"),
        "key_themes": strategy.get("key_themes", []),
        "risks_noted": strategy.get("risks_to_address", []),
        "pricing_strategy_used": strategy.get("pricing_strategy"),
    }

    deal_entry = {
        "proposal_id": state["proposal_id"],
        "date": datetime.utcnow().isoformat()[:10],
        "positioning": strategy.get("positioning"),
        "key_themes": strategy.get("key_themes", []),
        "pricing_strategy": strategy.get("pricing_strategy"),
        "outcome": "pending",
    }

    upsert_client_intel(db, state["org_id"], client_name,
                        new_psychographics, deal_entry)
    logger.info(f"[{state['proposal_id']}] Memory consolidated for {client_name}")

    # Source attribution write-back: record which integration-sourced
    # client_intelligence rows informed this proposal. Wrapped in try/except
    # because attribution failure must NOT crash proposal generation — the
    # proposal has already been committed by commit_node at this point.
    source_ids = state.get("client_intel_source_ids", [])
    if source_ids:
        try:
            rows = [
                {
                    "org_id": state["org_id"],
                    "proposal_id": state["proposal_id"],
                    "client_intelligence_id": ci_id,
                    "agent_role": "context",
                    "section_name": "client_intel",
                    "relevance_score": None,
                }
                for ci_id, _source_id in source_ids
            ]
            db.table("source_attribution").insert(rows).execute()
            logger.info(
                f"[{state['proposal_id']}] Wrote {len(rows)} source_attribution row(s)"
            )
        except Exception as e:
            logger.warning(
                f"[{state['proposal_id']}] source_attribution write failed: {e}"
            )
