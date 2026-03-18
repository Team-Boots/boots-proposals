"""
Commit Node: writes the final proposal to Supabase and signals completion.
Sets needs_human_review if the reviewer loop was exhausted without passing.
"""
from supabase import Client
from agents.state import ProposalState

PROPOSAL_FIELDS = [
    "project_name", "client_name", "subtitle", "prepared_for",
    "cover_footer_text", "version", "executive_summary",
    "problem_section", "features", "architecture", "tech_stack",
    "timeline", "pricing", "about_section", "next_steps",
    # NOTE: "date" is intentionally excluded — the API route sets the correct
    # date at proposal creation time. The Writer agent may hallucinate dates,
    # so we never let it overwrite the source-of-truth value.
]


def run_commit_node(state: ProposalState, db: Client) -> None:
    """
    Writes proposal JSON to Supabase, marks brain_status = 'content_generated'.
    The Node.js worker picks up from here to render PDF.
    """
    proposal = state["proposal_json"]
    needs_review = not state["review_passed"]

    # Build update payload from the generated JSON (only known proposal fields)
    update_payload = {k: proposal[k] for k in PROPOSAL_FIELDS if k in proposal}
    update_payload.update({
        "brain_status": "content_generated",
        "generated_by_brain": True,
        "needs_human_review": needs_review,
    })

    db.table("proposals") \
        .update(update_payload) \
        .eq("id", state["proposal_id"]) \
        .execute()
