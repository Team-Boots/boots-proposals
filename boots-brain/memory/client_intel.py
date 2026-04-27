"""
Queries client_intelligence for per-client history and psychographics.
Handles cold start (no data) gracefully — returns empty dict, never hallucinates.
Also provides upsert for memory write-back after proposal generation.
"""
import logging
from typing import Optional
from supabase import Client
from memory.embeddings import generate_embedding, build_intel_text

logger = logging.getLogger("boots-brain.client_intel")


def get_client_intel(db: Client, org_id: str, client_name: str) -> dict:
    """
    Returns client's psychographics and deal_history dict.
    Returns {} on cold start — Strategist handles the empty case.

    Also returns `id` and `source_id` so context_node can build attribution
    state for proposals that draw on integration-sourced client_intelligence.
    `source_id` is None for rows created manually (no integration provenance).
    """
    result = db.table("client_intelligence") \
        .select("id, source_id, psychographics, deal_history") \
        .eq("org_id", org_id) \
        .eq("client_name", client_name) \
        .limit(1) \
        .execute()

    if not result.data:
        return {}

    row = result.data[0]
    return {
        "id": row.get("id"),
        "source_id": row.get("source_id"),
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

        # Generate and store embedding (non-fatal)
        try:
            text = build_intel_text(client_name, merged_psych, history)
            embedding = generate_embedding(text)
            if embedding:
                db.table("client_intelligence") \
                    .update({"embedding": embedding}) \
                    .eq("id", row["id"]) \
                    .execute()
                logger.info(f"Embedding updated for {client_name} (org={org_id})")
        except Exception as e:
            logger.warning(f"Embedding generation failed for {client_name} (non-fatal): {e}")
    else:
        result = db.table("client_intelligence") \
            .insert({
                "org_id": org_id,
                "client_name": client_name,
                "psychographics": new_psychographics,
                "deal_history": [deal_entry],
            }) \
            .execute()
        logger.info(f"Created client_intelligence for {client_name} (org={org_id})")

        # Generate and store embedding for new row (non-fatal)
        try:
            new_id = result.data[0]["id"] if result.data else None
            if new_id:
                text = build_intel_text(client_name, new_psychographics, [deal_entry])
                embedding = generate_embedding(text)
                if embedding:
                    db.table("client_intelligence") \
                        .update({"embedding": embedding}) \
                        .eq("id", new_id) \
                        .execute()
                    logger.info(f"Embedding created for {client_name} (org={org_id})")
        except Exception as e:
            logger.warning(f"Embedding generation failed for new {client_name} (non-fatal): {e}")


def search_similar_clients(db: Client, org_id: str, query_text: str,
                           match_count: int = 5) -> list[dict]:
    """
    Vector search against client_intelligence using match_client_intelligence RPC.
    Returns similar clients ranked by cosine similarity, or [] on failure.
    """
    try:
        embedding = generate_embedding(query_text)
        if not embedding:
            return []

        result = db.rpc("match_client_intelligence", {
            "query_embedding": embedding,
            "match_threshold": 0.5,
            "match_count": match_count,
            "filter_org_id": org_id,
        }).execute()

        if not result.data:
            return []

        return [
            {
                "client_name": row["client_name"],
                "psychographics": row.get("psychographics", {}),
                "deal_history": row.get("deal_history", []),
                "similarity": row.get("similarity", 0.0),
            }
            for row in result.data
        ]
    except Exception as e:
        logger.error(f"Vector search failed for org {org_id}: {e}")
        return []
