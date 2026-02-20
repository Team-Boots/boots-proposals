"""FastAPI app and main polling loop for boots-brain."""
import asyncio
import json
import logging
import re
from contextlib import asynccontextmanager
from fastapi import BackgroundTasks, FastAPI
import requests as http_requests
from anthropic import Anthropic
from config import settings
from db import get_supabase, claim_next_proposal, update_agent_run
from agents.orchestrator import run_agent_pipeline
from schemas import CompanyProfile

logging.basicConfig(level=settings.log_level)
logger = logging.getLogger("boots-brain")

db = get_supabase()
anthropic_client = Anthropic(api_key=settings.anthropic_api_key)
_running = True


def _run_pipeline_sync(proposal: dict) -> None:
    """Thin sync wrapper so asyncio.to_thread can execute the pipeline in a thread."""
    # run_agent_pipeline is async but calls blocking Anthropic SDK methods.
    # Running it via to_thread gives us a real OS thread so asyncio.wait_for
    # can enforce the wall-clock timeout without being blocked by sync calls.
    import asyncio as _asyncio
    _asyncio.run(run_agent_pipeline(db, proposal))


async def poll_loop():
    """Main loop: poll for queued proposals, run agent pipeline.

    Each pipeline execution is wrapped in asyncio.wait_for via asyncio.to_thread
    so MAX_AGENT_DURATION_SECONDS is a hard wall-clock limit. If the pipeline
    exceeds the limit (e.g. Claude API hangs), the proposal is marked failed
    and the poll loop continues — no stuck proposals, no zombie threads.
    """
    logger.info("boots-brain poll loop started")
    while _running:
        try:
            proposal = await claim_next_proposal(db)
            if proposal:
                logger.info(f"Claimed proposal {proposal['id']} — timeout {settings.max_agent_duration_seconds}s")
                try:
                    await asyncio.wait_for(
                        asyncio.to_thread(_run_pipeline_sync, proposal),
                        timeout=settings.max_agent_duration_seconds,
                    )
                except asyncio.TimeoutError:
                    logger.error(
                        f"Pipeline timeout for {proposal['id']} after "
                        f"{settings.max_agent_duration_seconds}s"
                    )
                    db.table("proposals").update({"brain_status": "failed"}) \
                        .eq("id", proposal["id"]).execute()
                    update_agent_run(
                        db, proposal["id"], proposal["org_id"],
                        "failed",
                        f"Timed out after {settings.max_agent_duration_seconds}s. Please try again.",
                    )
                except Exception as e:
                    logger.error(f"Agent pipeline failed for {proposal['id']}: {e}")
                    db.table("proposals").update({"brain_status": "failed"}) \
                        .eq("id", proposal["id"]).execute()
                    update_agent_run(db, proposal["id"], proposal["org_id"],
                                     "failed", f"Error: {str(e)[:200]}")
            else:
                await asyncio.sleep(settings.poll_interval_seconds)
        except Exception as e:
            logger.error(f"Poll loop error: {e}")
            await asyncio.sleep(settings.poll_interval_seconds)


@asynccontextmanager
async def lifespan(app: FastAPI):
    task = asyncio.create_task(poll_loop())
    yield
    global _running
    _running = False
    task.cancel()
    try:
        await task
    except asyncio.CancelledError:
        pass


app = FastAPI(title="boots-brain", lifespan=lifespan)


# ---------------------------------------------------------------------------
# Magic Onboarding: scrape company website and extract business DNA via Claude
# ---------------------------------------------------------------------------

def _strip_json_fences(text: str) -> str:
    """Strip markdown code fences that Claude sometimes wraps around JSON."""
    text = text.strip()
    text = re.sub(r'^```(?:json)?\s*', '', text)
    text = re.sub(r'\s*```$', '', text)
    return text.strip()


def _run_magic_onboarding_sync(org_id: str, url: str) -> None:
    """Synchronous onboarding pipeline. Runs in a thread via asyncio.to_thread."""
    try:
        # Step 1: Notify UI — starting scrape
        db.table("agent_runs").insert({
            "org_id": org_id,
            "status": "thinking",
            "current_step": f"Scraping data from {url}...",
        }).execute()

        # Step 2: Scrape via Jina Reader
        scrape_url = f"https://r.jina.ai/{url}"
        response = http_requests.get(
            scrape_url,
            headers={"Accept": "application/json"},
            timeout=30,
        )
        if response.status_code != 200:
            raise Exception(f"Could not read website (HTTP {response.status_code}).")

        website_markdown = response.json().get("data", {}).get("content", "")
        if not website_markdown:
            raise Exception("Jina Reader returned empty content. Check that the URL is public.")

        # Step 3: Notify UI — extracting
        db.table("agent_runs").insert({
            "org_id": org_id,
            "status": "thinking",
            "current_step": "Extracting services, tone, and positioning...",
        }).execute()

        # Step 4: AI extraction via Claude Haiku (fast + cheap)
        prompt = f"""You are an expert Business Analyst. Read the website content below and extract the company's core profile.

Return ONLY a valid JSON object with exactly these fields:
- company_name: string
- tone_of_voice: string (3-4 adjectives describing the brand's writing style)
- primary_services: array of up to 3 objects, each with: name (string), description (2-sentence string), target_audience (string)
- differentiator: string (1-2 sentences on why they are better than competition)

Output ONLY the raw JSON object. No markdown code fences. No explanation.

WEBSITE CONTENT:
{website_markdown[:30000]}"""

        message = anthropic_client.messages.create(
            model="claude-haiku-4-5-20251001",
            max_tokens=1024,
            messages=[{"role": "user", "content": prompt}],
        )

        raw = _strip_json_fences(message.content[0].text)
        profile_data = json.loads(raw)
        profile = CompanyProfile(**profile_data)

        # Step 5: Save raw profile to org_brain for frontend review
        db.table("org_brain").insert({
            "org_id": org_id,
            "content_type": "company_profile",
            "content_text": profile.model_dump_json(),
            "metadata": {"source_url": url, "type": "auto_extracted"},
        }).execute()

        # Step 6: Notify UI — done
        db.table("agent_runs").insert({
            "org_id": org_id,
            "status": "done",
            "current_step": "Ready for your review!",
        }).execute()

    except Exception as e:
        logger.error(f"Magic onboarding failed for org {org_id}: {e}")
        db.table("agent_runs").insert({
            "org_id": org_id,
            "status": "error",
            "current_step": f"Extraction failed: {str(e)[:200]}",
        }).execute()


@app.post("/onboard_company")
async def onboard_company(request: dict, background_tasks: BackgroundTasks):
    """Kick off a background website scrape + AI extraction for a new org."""
    org_id = request.get("org_id")
    url = request.get("url")
    if not org_id or not url:
        return {"error": "org_id and url are required"}, 400
    background_tasks.add_task(
        asyncio.to_thread, _run_magic_onboarding_sync, org_id, url
    )
    return {"status": "scraping_started", "org_id": org_id}


@app.get("/health")
async def health():
    return {"status": "ok", "service": "boots-brain"}
