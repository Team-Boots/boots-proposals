import logging

from supabase import Client
from memory.org_brain import get_org_context
from memory.client_intel import get_client_intel, search_similar_clients
from agents.state import ProposalState

logger = logging.getLogger("boots-brain.context_node")


def run_context_node(state: ProposalState, db: Client) -> dict:
    """
    Pulls organizational knowledge and client history from memory.
    Also runs vector search for similar past clients when requirements_context is available.
    Handles cold start gracefully: logs explicitly, never hallucinates.
    """
    org_context = get_org_context(db, state["org_id"])
    client_intel = get_client_intel(db, state["org_id"], state["client_name"])
    cold_start = not client_intel

    # Build attribution list for integration-sourced client_intelligence rows.
    # memory_node consumes this to write source_attribution rows post-commit.
    client_intel_source_ids: list[tuple[str, str]] = []
    ci_id = client_intel.get("id")
    ci_source_id = client_intel.get("source_id")
    if ci_id and ci_source_id:
        client_intel_source_ids.append((ci_id, ci_source_id))

    # Vector search for similar clients using the brain dump as query
    similar_clients: list[dict] = []
    if state.get("requirements_context"):
        similar_clients = search_similar_clients(
            db, state["org_id"], state["requirements_context"], match_count=3
        )
        # Exclude the exact-match client to avoid duplication
        similar_clients = [
            c for c in similar_clients
            if c["client_name"] != state["client_name"]
        ]
        if similar_clients:
            names = [c["client_name"] for c in similar_clients]
            logger.info(f"Found {len(similar_clients)} similar client(s): {', '.join(names)}")
        else:
            logger.debug("No similar clients found via vector search")

    return {
        "org_context": org_context,
        "client_intel": client_intel,
        "cold_start": cold_start,
        "similar_clients": similar_clients,
        "client_intel_source_ids": client_intel_source_ids,
    }
