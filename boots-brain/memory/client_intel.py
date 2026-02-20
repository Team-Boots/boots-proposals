"""
Queries client_intelligence for per-client history and psychographics.
Handles cold start (no data) gracefully — returns empty dict, never hallucinates.
Also provides upsert for memory write-back after proposal generation.
"""
import logging
from typing import Optional
from supabase import Client

logger = logging.getLogger("boots-brain.client_intel")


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


def _merge_psychographics(existing: dict, new_insights: dict) -> dict:
    """
    Shallow merge: new scalar values win, lists are concatenated and deduplicated.
    """
    merged = dict(existing)
    for key, value in new_insights.items():
        if value is None:
            continue
        old = merged.get(key)
        if isinstance(value, list) and isinstance(old, list):
            # Concatenate + deduplicate while preserving order
            seen = set()
            combined = []
            for item in old + value:
                item_key = str(item)
                if item_key not in seen:
                    seen.add(item_key)
                    combined.append(item)
            merged[key] = combined
        else:
            merged[key] = value
    return merged


def upsert_client_intel(db: Client, org_id: str, client_name: str,
                        new_psychographics: dict, deal_entry: dict) -> None:
    """
    UPSERT into client_intelligence. For existing rows: merge psychographics,
    append deal_entry to deal_history. For new rows: create fresh.
    Uses the UNIQUE constraint client_intelligence_org_client_unique(org_id, client_name).
    """
    # Check if row exists
    existing = db.table("client_intelligence") \
        .select("id, psychographics, deal_history") \
        .eq("org_id", org_id) \
        .eq("client_name", client_name) \
        .limit(1) \
        .execute()

    if existing.data:
        row = existing.data[0]
        merged_psych = _merge_psychographics(
            row.get("psychographics") or {}, new_psychographics)
        history = row.get("deal_history") or []
        history.append(deal_entry)

        db.table("client_intelligence") \
            .update({"psychographics": merged_psych, "deal_history": history}) \
            .eq("id", row["id"]) \
            .execute()
        logger.info(f"Updated client_intelligence for {client_name} (org={org_id})")
    else:
        db.table("client_intelligence") \
            .insert({
                "org_id": org_id,
                "client_name": client_name,
                "psychographics": new_psychographics,
                "deal_history": [deal_entry],
            }) \
            .execute()
        logger.info(f"Created client_intelligence for {client_name} (org={org_id})")
