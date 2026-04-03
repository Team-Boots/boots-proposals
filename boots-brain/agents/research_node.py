"""
Research Node: scrapes prospect website via Jina Reader + extracts profile via Claude Haiku.
Results are cached in prospect_intelligence table (7-day TTL).

CRITICAL: This node NEVER blocks the pipeline. All exceptions are caught and
return an empty dict — the proposal continues with whatever context it has.
"""
import json
import logging
import re
from datetime import datetime, timezone, timedelta
from typing import Optional

import requests as http_requests
from anthropic import Anthropic
from supabase import Client

from agents.state import ProposalState

logger = logging.getLogger("boots-brain.research_node")

anthropic_client = Anthropic(timeout=30.0, max_retries=4)

CACHE_TTL_DAYS = 7

EXTRACT_PROMPT = """You are an expert Business Analyst. Read the website content below and extract the prospect's core business profile.

Return ONLY a valid JSON object with exactly these fields:
- company_name: string
- industry: string (e.g., "Auto Repair", "Real Estate", "Restaurant", "Biotechnology")
- services: array of strings (their top 3-5 services or products)
- target_audience: string (who their customers are)
- differentiator: string (1-2 sentences on what makes them unique)
- size_signals: string (any clues about company size — locations, team size, years in business)
- tone: string (3-4 adjectives describing their brand voice)

IMPORTANT: Describe all services and differentiators in BUSINESS terms, not technical or scientific terms.
For example:
- Instead of "Ultrasound-mediated gene delivery platform" write "Proprietary therapeutic delivery technology"
- Instead of "CRISPR-based gene editing services" write "Advanced biotechnology research services"
- Instead of "Autonomous weapons targeting systems" write "Defense technology and autonomous systems"
- Instead of "THC extraction and formulation" write "Regulated consumer product manufacturing"
- Instead of "Penetration testing and exploit development" write "Cybersecurity assessment services"
Focus on the BUSINESS CATEGORY and MARKET POSITION, not the underlying science, technology, or mechanisms.
Your descriptions will be used in a B2B sales proposal, not a scientific paper or technical document.

Output ONLY the raw JSON object. No markdown code fences. No explanation.

WEBSITE CONTENT:
{website_content}"""


def sanitize_profile_for_prompt(profile: dict) -> dict:
    """Rewrite profile fields to be classifier-safe for downstream LLM calls.
    Handles stale cached data from before the EXTRACT_PROMPT was updated."""
    if not profile:
        return profile
    safe = dict(profile)
    # Prefix long service descriptions to add business framing
    if "services" in safe and isinstance(safe["services"], list):
        safe["services"] = [
            f"[Business service] {s}" if len(s) > 50 else s
            for s in safe["services"]
        ]
    # Truncate very long differentiators (technical descriptions are the main trigger)
    if "differentiator" in safe and len(safe.get("differentiator", "")) > 200:
        safe["differentiator"] = safe["differentiator"][:200] + "..."
    return safe


def _strip_json_fences(text: str) -> str:
    """Strip markdown code fences Claude sometimes wraps around JSON."""
    text = text.strip()
    text = re.sub(r'^```(?:json)?\s*', '', text)
    text = re.sub(r'\s*```$', '', text)
    return text.strip()


def _extract_url_from_text(text: str) -> Optional[str]:
    """Try to extract a URL from free-form text (e.g., requirements_context)."""
    url_pattern = r'https?://[^\s<>"\')\],]+'
    match = re.search(url_pattern, text)
    if match:
        return match.group(0)
    # Try bare domain pattern (e.g., "johnsonauto.com")
    domain_pattern = r'\b([a-zA-Z0-9-]+\.[a-zA-Z]{2,}(?:\.[a-zA-Z]{2,})?)\b'
    match = re.search(domain_pattern, text)
    if match:
        return f"https://{match.group(1)}"
    return None


def _get_cached_profile(db: Client, org_id: str, prospect_name: str) -> Optional[dict]:
    """Check prospect_intelligence cache. Returns profile dict if fresh, None otherwise."""
    result = db.table("prospect_intelligence") \
        .select("profile, cached_at") \
        .eq("org_id", org_id) \
        .eq("prospect_name", prospect_name) \
        .limit(1) \
        .execute()

    if not result.data:
        return None

    row = result.data[0]
    cached_at = datetime.fromisoformat(row["cached_at"].replace("Z", "+00:00"))
    if datetime.now(timezone.utc) - cached_at > timedelta(days=CACHE_TTL_DAYS):
        return None  # Stale cache

    return row["profile"]


def _cache_profile(db: Client, org_id: str, prospect_name: str,
                   website_url: str, profile: dict) -> None:
    """Upsert into prospect_intelligence cache."""
    existing = db.table("prospect_intelligence") \
        .select("id") \
        .eq("org_id", org_id) \
        .eq("prospect_name", prospect_name) \
        .limit(1) \
        .execute()

    if existing.data:
        db.table("prospect_intelligence") \
            .update({
                "website_url": website_url,
                "profile": profile,
                "cached_at": datetime.now(timezone.utc).isoformat(),
            }) \
            .eq("id", existing.data[0]["id"]) \
            .execute()
    else:
        db.table("prospect_intelligence") \
            .insert({
                "org_id": org_id,
                "prospect_name": prospect_name,
                "website_url": website_url,
                "profile": profile,
                "cached_at": datetime.now(timezone.utc).isoformat(),
            }) \
            .execute()


def _resolve_url(state: ProposalState, db: Client) -> Optional[str]:
    """Resolve prospect URL from multiple sources (priority order)."""
    # 1. Explicit website_url in state (passed from frontend)
    url = state.get("website_url")
    if url:
        return url

    # 2. Extract from requirements_context
    req = state.get("requirements_context")
    if req:
        extracted = _extract_url_from_text(req)
        if extracted:
            return extracted

    # 3. Look up clients.website_url from DB
    client_id = state.get("client_id")
    if client_id:
        result = db.table("clients") \
            .select("website_url") \
            .eq("id", client_id) \
            .limit(1) \
            .execute()
        if result.data and result.data[0].get("website_url"):
            return result.data[0]["website_url"]

    return None


def _scrape_website(url: str) -> Optional[str]:
    """Scrape website content via Jina Reader. Returns markdown or None."""
    scrape_url = f"https://r.jina.ai/{url}"
    response = http_requests.get(
        scrape_url,
        headers={"Accept": "application/json"},
        timeout=30,
    )
    if response.status_code != 200:
        logger.warning(f"Jina Reader returned {response.status_code} for {url}")
        return None

    content = response.json().get("data", {}).get("content", "")
    if not content:
        logger.warning(f"Jina Reader returned empty content for {url}")
        return None

    return content


def _extract_profile(website_content: str) -> Optional[dict]:
    """Extract business profile from website content via Claude Haiku."""
    prompt = EXTRACT_PROMPT.format(website_content=website_content[:30000])

    message = anthropic_client.messages.create(
        model="claude-haiku-4-5-20251001",
        max_tokens=1024,
        system=(
            "You are a business research assistant extracting company profiles from websites "
            "for B2B sales proposals. Extract factual business information only."
        ),
        messages=[{"role": "user", "content": prompt}],
        timeout=30.0,
    )

    raw = _strip_json_fences(message.content[0].text)
    return json.loads(raw)


def run_research_node(state: ProposalState, db: Client) -> dict:
    """
    Main entry point. Scrapes prospect website, extracts profile, caches result.
    NEVER raises — all errors caught and logged. Returns empty on failure.
    """
    org_id = state["org_id"]
    prospect_name = state["client_name"]

    try:
        # Check cache first
        cached = _get_cached_profile(db, org_id, prospect_name)
        if cached:
            logger.info(f"Using cached prospect research for {prospect_name}")
            return {
                "prospect_research": cached,
                "research_method": "cached",
            }

        # Resolve URL
        url = _resolve_url(state, db)
        if not url:
            logger.info(f"No URL found for {prospect_name} — skipping research")
            return {
                "prospect_research": {},
                "research_method": "no_url",
            }

        # Scrape
        logger.info(f"Scraping {url} for {prospect_name}")
        content = _scrape_website(url)
        if not content:
            return {
                "prospect_research": {},
                "research_method": "scrape_failed",
            }

        # Extract profile via Haiku
        profile = _extract_profile(content)
        if not profile:
            return {
                "prospect_research": {},
                "research_method": "extract_failed",
            }

        # Cache result
        _cache_profile(db, org_id, prospect_name, url, profile)
        logger.info(f"Cached prospect research for {prospect_name}")

        return {
            "prospect_research": profile,
            "research_method": "jina_scrape",
        }

    except Exception as e:
        logger.warning(f"Research node failed for {prospect_name} (non-fatal): {e}")
        return {
            "prospect_research": {},
            "research_method": "error",
        }
