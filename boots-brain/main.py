"""FastAPI app and main polling loop for boots-brain."""
import asyncio
import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI
from config import settings
from db import get_supabase, claim_next_proposal, update_agent_run
from agents.orchestrator import run_agent_pipeline

logging.basicConfig(level=settings.log_level)
logger = logging.getLogger("boots-brain")

db = get_supabase()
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


@app.get("/health")
async def health():
    return {"status": "ok", "service": "boots-brain"}
