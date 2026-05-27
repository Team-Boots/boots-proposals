"""FastAPI app and main polling loop for boots-brain."""
import asyncio
import hmac
import ipaddress
import json
import logging
import os
import re
from contextlib import asynccontextmanager
from urllib.parse import urlparse
from fastapi import BackgroundTasks, Depends, FastAPI, Header, HTTPException, Request
from starlette.middleware.base import BaseHTTPMiddleware
import requests as http_requests
from anthropic import Anthropic
from pythonjsonlogger.json import JsonFormatter
from config import settings
from db import get_supabase, claim_next_proposal, update_agent_run
from agents.orchestrator import run_agent_pipeline, resume_from_reviewer, resume_from_strategy_approval
from schemas import CompanyProfile


def configure_logging():
    handler = logging.StreamHandler()
    handler.setFormatter(JsonFormatter("%(asctime)s %(name)s %(levelname)s %(message)s"))
    root = logging.getLogger()
    root.setLevel(settings.log_level)
    root.handlers = [handler]


configure_logging()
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

    # Check if there's an existing agent_run with resume_from set
    existing_run = db.table("agent_runs") \
        .select("resume_from, cached_writer_output, approved_strategy") \
        .eq("proposal_id", proposal["id"]) \
        .order("created_at", desc=True) \
        .limit(1) \
        .execute()

    resume_from = None
    cached_output = None
    approved_strategy = None
    if existing_run.data:
        resume_from = existing_run.data[0].get("resume_from")
        cached_output = existing_run.data[0].get("cached_writer_output")
        approved_strategy = existing_run.data[0].get("approved_strategy")

    if resume_from == "strategy" and approved_strategy:
        logger.info(f"Resuming proposal {proposal['id']} from strategy approval")
        _asyncio.run(resume_from_strategy_approval(db, proposal, approved_strategy))
    elif resume_from == "reviewer" and cached_output:
        logger.info(f"Resuming proposal {proposal['id']} from reviewer (cached output found)")
        _asyncio.run(resume_from_reviewer(db, proposal, cached_output))
    else:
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
                    try:
                        update_agent_run(
                            db, proposal["id"], proposal["org_id"],
                            "failed",
                            f"Timed out after {settings.max_agent_duration_seconds}s. Please try again.",
                        )
                    except Exception as run_err:
                        logger.error(f"Failed to update agent_run on timeout: {run_err}")
                except Exception as e:
                    logger.error(f"Agent pipeline failed for {proposal['id']}: {e}")
                    db.table("proposals").update({"brain_status": "failed"}) \
                        .eq("id", proposal["id"]).execute()
                    try:
                        update_agent_run(db, proposal["id"], proposal["org_id"],
                                         "failed", f"Error: {str(e)[:200]}")
                    except Exception as run_err:
                        logger.error(f"Failed to update agent_run on error: {run_err}")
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


_is_prod = os.getenv("FLY_APP_NAME") is not None
app = FastAPI(
    title="boots-brain",
    lifespan=lifespan,
    docs_url=None if _is_prod else "/docs",
    redoc_url=None if _is_prod else "/redoc",
)


# ---------------------------------------------------------------------------
# X-Request-Id logging middleware — correlate portal requests to brain logs
# ---------------------------------------------------------------------------

class RequestIdMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        request_id = request.headers.get("x-request-id", "none")
        logger.info("request started", extra={"request_id": request_id, "path": str(request.url.path)})
        response = await call_next(request)
        return response


app.add_middleware(RequestIdMiddleware)


# ---------------------------------------------------------------------------
# Internal authentication — shared secret between Vercel and Fly.io
# ---------------------------------------------------------------------------

def _verify_brain_secret(x_brain_secret: str = Header(default="")):
    """Verify the shared secret sent by the Vercel API proxy.

    Fail-closed-in-prod: if the secret is missing while running on Fly (prod),
    refuse all requests with 503 — this prevents `/internal/embed` and
    `/onboard_company` from silently becoming open internet endpoints if the
    Fly secret is ever unset, renamed, or the app is cloned without it.

    Dev (no FLY_APP_NAME) stays permissive when the secret is empty to keep
    local iteration fast. We reuse the existing FLY_APP_NAME signal that
    already gates `/docs` and `/redoc` above.
    """
    expected = settings.brain_api_secret
    if not expected:
        if os.getenv("FLY_APP_NAME"):
            raise HTTPException(
                status_code=503,
                detail="Brain auth not configured",
            )
        return  # dev mode — unauthenticated
    if not hmac.compare_digest(x_brain_secret, expected):
        raise HTTPException(status_code=401, detail="Unauthorized")


# ---------------------------------------------------------------------------
# SSRF protection — validate URLs before scraping
# ---------------------------------------------------------------------------

_BLOCKED_HOSTS = {
    "localhost", "127.0.0.1", "0.0.0.0", "[::1]",
    "169.254.169.254", "metadata.google.internal",
}


def _validate_scrape_url(url: str) -> str:
    """Validate and normalise a URL before scraping. Raises ValueError on bad input."""
    parsed = urlparse(url if url.startswith(("http://", "https://")) else f"https://{url}")
    if parsed.scheme not in ("http", "https"):
        raise ValueError(f"Invalid URL scheme: {parsed.scheme}")

    hostname = (parsed.hostname or "").lower()
    if hostname in _BLOCKED_HOSTS:
        raise ValueError("Cannot scrape internal/private addresses")
    if hostname.endswith(".internal") or hostname.endswith(".local"):
        raise ValueError("Cannot scrape internal/private addresses")

    # Block RFC-1918 private IPs
    try:
        ip = ipaddress.ip_address(hostname)
        if ip.is_private or ip.is_loopback or ip.is_link_local:
            raise ValueError("Cannot scrape private IP addresses")
    except ValueError as ip_err:
        if "private" in str(ip_err).lower() or "Cannot" in str(ip_err):
            raise
        # hostname is a domain name, not an IP — that's fine

    return url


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
        # Validate URL before doing anything (SSRF protection)
        _validate_scrape_url(url)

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
            timeout=30.0,  # Haiku is fast — fail loudly rather than hang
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
            "status": "failed",
            "current_step": f"Extraction failed: {str(e)[:200]}",
        }).execute()


@app.post("/onboard_company")
async def onboard_company(
    request: dict,
    background_tasks: BackgroundTasks,
    _auth=Depends(_verify_brain_secret),
):
    """Kick off a background website scrape + AI extraction for a new org."""
    org_id = request.get("org_id")
    url = request.get("url")
    if not org_id or not url:
        raise HTTPException(status_code=400, detail="org_id and url are required")

    # Validate URL eagerly so we return 400 before spawning background work
    try:
        _validate_scrape_url(url)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

    background_tasks.add_task(
        asyncio.to_thread, _run_magic_onboarding_sync, org_id, url
    )
    return {"status": "scraping_started", "org_id": org_id}


# ---------------------------------------------------------------------------
# Internal embedding endpoint — worker calls this to embed text chunks
# ---------------------------------------------------------------------------

from pydantic import BaseModel

class EmbedRequest(BaseModel):
    texts: list[str]

class _EmbedResponse(BaseModel):
    embeddings: list[list[float]]
    model: str
    dim: int

@app.post("/internal/embed", response_model=_EmbedResponse, dependencies=[Depends(_verify_brain_secret)])
async def internal_embed(req: EmbedRequest):
    """Generate embeddings via OpenAI text-embedding-3-small. Brain owns model choice.

    NOTE: Intentionally does NOT reuse memory/embeddings.py:generate_embedding.
    Semantics differ: this endpoint is batched (up to 256 texts) and fail-loud
    (raises 503 on missing key) for the ingestion worker. The memory/* version
    is single-text and returns None on failure so the proposal pipeline can
    degrade gracefully. Don't consolidate — they serve different callers.
    """
    import openai as _openai

    if not settings.openai_api_key:
        raise HTTPException(status_code=503, detail="OpenAI API key not configured")

    if not req.texts or len(req.texts) == 0:
        raise HTTPException(status_code=400, detail="texts must be non-empty")

    if len(req.texts) > 256:
        raise HTTPException(status_code=400, detail="Max 256 texts per request")

    client = _openai.OpenAI(api_key=settings.openai_api_key)
    model = "text-embedding-3-small"

    response = client.embeddings.create(input=req.texts, model=model)
    embeddings = [item.embedding for item in response.data]
    dim = len(embeddings[0]) if embeddings else 1536

    return _EmbedResponse(embeddings=embeddings, model=model, dim=dim)


@app.get("/health")
async def health():
    return {"status": "ok", "service": "boots-brain"}
