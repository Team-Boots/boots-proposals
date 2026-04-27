"""
Shared state passed between all LangGraph nodes.
Each node reads what it needs and adds its output.
"""
from typing import TypedDict, Optional, List


class ProposalState(TypedDict):
    # Input (from proposals table row)
    proposal_id: str
    org_id: str
    client_name: str
    requirements_context: Optional[str]   # The Brain Dump — highest priority
    client_id: Optional[str]
    website_url: Optional[str]            # Prospect's website URL (from frontend)

    # Memory (populated by context_node)
    org_context: str                       # Joined org_brain text
    client_intel: dict                     # psychographics + deal_history (or {})
    cold_start: bool                       # True when client_intel is empty

    # Integration attribution (populated by context_node, consumed by memory_node)
    # List of (client_intelligence.id, source_id) tuples for integration-sourced
    # rows that informed this proposal. Empty when client_intel is manual.
    client_intel_source_ids: list[tuple[str, str]]

    # Research (populated by research_node)
    prospect_research: Optional[dict]     # Extracted prospect profile (or {})
    research_method: Optional[str]        # cached | jina_scrape | no_url | error

    # Strategy (populated by strategist)
    strategy: Optional[dict]              # { positioning, key_themes, pricing_strategy, tone }

    # Generated content (populated by writer)
    proposal_json: Optional[dict]         # Full ProposalData-shaped JSON

    # Similar clients (populated by context_node via vector search)
    similar_clients: list                  # Similar client intel from vector search (or [])

    # Review (populated by reviewer)
    review_passed: bool
    review_gaps: List[str]
    iteration_count: int                   # Guards against infinite loop
    needs_human_review: bool
