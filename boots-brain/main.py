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


async def poll_loop():
    """Main loop: poll for queued proposals, run agent pipeline."""
    logger.info("boots-brain poll loop started")
    while _running:
        try:
            proposal = await claim_next_proposal(db)
            if proposal:
                logger.info(f"Claimed proposal {proposal['id']}")
                try:
                    await run_agent_pipeline(db, proposal)
                except Exception as e:
                    logger.error(f"Agent pipeline failed for {proposal['id']}: {e}")
                    db.table("proposals").update({
                        "brain_status": "failed",
                    }).eq("id", proposal["id"]).execute()
                    await update_agent_run(db, proposal["id"], proposal["org_id"],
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
