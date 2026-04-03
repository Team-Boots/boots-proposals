"""Supabase client and polling queries."""
from typing import Optional, Any
from supabase import create_client, Client
from config import settings


def get_supabase() -> Client:
    """Returns service-role Supabase client. Call once and reuse."""
    return create_client(settings.supabase_url, settings.supabase_service_role_key)


async def claim_next_proposal(db: Client) -> Optional[dict]:
    """
    Atomically claim the next queued proposal for the brain to process.
    Uses FOR UPDATE SKIP LOCKED to prevent race conditions when
    multiple brain containers are running.
    Returns the proposal row dict, or None if nothing is queued.
    """
    result = db.rpc("claim_next_brain_proposal").execute()
    if result.data:
        return result.data[0]
    return None


def update_agent_run(db: Client, proposal_id: str, org_id: str,
                     status: str, current_step: str,
                     internal_log_entry: Optional[dict] = None) -> None:
    """Upsert agent run progress. Frontend subscribes to this via Realtime."""
    # Fetch existing agent_run for this proposal
    existing = db.table("agent_runs") \
        .select("id, internal_log") \
        .eq("proposal_id", proposal_id) \
        .order("created_at", desc=True) \
        .limit(1) \
        .execute()

    if existing.data:
        run_id = existing.data[0]["id"]
        log = existing.data[0].get("internal_log", [])
        if internal_log_entry:
            log.append(internal_log_entry)
        db.table("agent_runs").update({
            "status": status,
            "current_step": current_step,
            "internal_log": log,
        }).eq("id", run_id).execute()
    else:
        log = [internal_log_entry] if internal_log_entry else []
        db.table("agent_runs").insert({
            "org_id": org_id,
            "proposal_id": proposal_id,
            "status": status,
            "current_step": current_step,
            "internal_log": log,
        }).execute()


def update_agent_run_field(db: Client, proposal_id: str, field: str, value: Any) -> None:
    """Update a single field on the agent_run for this proposal."""
    existing = db.table("agent_runs") \
        .select("id") \
        .eq("proposal_id", proposal_id) \
        .order("created_at", desc=True) \
        .limit(1) \
        .execute()
    if existing.data:
        db.table("agent_runs").update({
            field: value,
        }).eq("id", existing.data[0]["id"]).execute()
