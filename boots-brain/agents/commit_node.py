"""
Commit Node: writes the final proposal to Supabase and signals completion.
Sets needs_human_review if the reviewer loop was exhausted without passing.

Dual-write contract (Phase 3/4): every save derives the `sections` jsonb
array from the merged row state and writes it alongside the legacy columns.
Mirrors the TypeScript dual-write in app/api/proposals/[id]/route.ts.
"""
from supabase import Client
from agents.sections_registry import SECTION_COLUMNS, record_to_sections
from agents.state import ProposalState

# Top-level proposal fields the Writer agent populates.
# Section-shaped fields are mirrored into the sections jsonb array below.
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
    proposal_id = state["proposal_id"]

    # Build update payload from the generated JSON (only known proposal fields)
    update_payload = {k: proposal[k] for k in PROPOSAL_FIELDS if k in proposal}

    # Read what the brain can't synthesize from its own state:
    #   - sections_included + template_labels (template metadata set at INSERT)
    #   - any pre-existing legacy column the writer didn't touch (e.g. comparison)
    # Then derive the sections array from the merged state and write it
    # alongside the legacy columns.
    select_cols = ",".join(["sections_included", "template_labels", *SECTION_COLUMNS])
    current = db.table("proposals") \
        .select(select_cols) \
        .eq("id", proposal_id) \
        .single() \
        .execute()
    existing_row = current.data or {}

    new_section_values = {
        col: update_payload[col]
        for col in SECTION_COLUMNS
        if col in update_payload
    }
    merged_row = {**existing_row, **new_section_values}
    update_payload["sections"] = record_to_sections(merged_row)

    update_payload.update({
        "brain_status": "content_generated",
        "generated_by_brain": True,
        "needs_human_review": needs_review,
    })

    db.table("proposals") \
        .update(update_payload) \
        .eq("id", proposal_id) \
        .execute()
