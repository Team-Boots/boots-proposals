"""
Queries client_intelligence for per-client history and psychographics.
Handles cold start (no data) gracefully — returns empty dict, never hallucinates.
"""
from supabase import Client


def get_client_intel(db: Client, org_id: str, client_name: str) -> dict:
    """
    Returns client's psychographics and deal_history dict.
    Returns {} on cold start — Strategist handles the empty case.
    """
    result = db.table("client_intelligence") \
        .select("psychographics, deal_history") \
        .eq("org_id", org_id) \
        .eq("client_name", client_name) \
        .limit(1) \
        .execute()

    if not result.data:
        return {}

    row = result.data[0]
    return {
        "psychographics": row.get("psychographics", {}),
        "deal_history": row.get("deal_history", []),
    }
