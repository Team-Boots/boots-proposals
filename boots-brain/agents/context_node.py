from supabase import Client
from memory.org_brain import get_org_context
from memory.client_intel import get_client_intel
from agents.state import ProposalState


def run_context_node(state: ProposalState, db: Client) -> dict:
    """
    Pulls organizational knowledge and client history from memory.
    Handles cold start gracefully: logs explicitly, never hallucinates.
    """
    org_context = get_org_context(db, state["org_id"])
    client_intel = get_client_intel(db, state["org_id"], state["client_name"])
    cold_start = len(client_intel) == 0

    return {
        "org_context": org_context,
        "client_intel": client_intel,
        "cold_start": cold_start,
    }
