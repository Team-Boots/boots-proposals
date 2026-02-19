"""
Queries the org_brain table for organizational knowledge.
Phase 1: simple ordered fetch (no vector search yet — Phase 2 adds embeddings).
"""
from supabase import Client


def get_org_context(db: Client, org_id: str, limit: int = 10) -> str:
    """
    Returns a concatenated string of the org's brain entries.
    Empty string if nothing exists — never None.
    Phase 2 will add vector similarity search with embedding parameter.
    """
    result = db.table("org_brain") \
        .select("content_text, content_type") \
        .eq("org_id", org_id) \
        .order("created_at", desc=False) \
        .limit(limit) \
        .execute()

    if not result.data:
        return ""

    chunks = [row["content_text"] for row in result.data]
    return "\n\n".join(chunks)
