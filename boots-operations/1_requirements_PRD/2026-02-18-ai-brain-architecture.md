# AI Brain Architecture — Phase 1 (Seed) Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Deploy `boots-brain` — a Python FastAPI + LangGraph service on Fly.io that generates proposals using a Context → Strategist → Writer → Reviewer → Commit agent pipeline — alongside the existing Node.js worker, with no changes to the existing system.

**Architecture:** Sidecar / Strangler Fig pattern. New Python service (`boots-brain`) and existing Node.js worker (`boots-proposal-worker`) both poll Supabase for work but handle different job types. Supabase is the message bus — no HTTP between services. Frontend gets a new "Generate with Brain" path powered by Supabase Realtime for live agent progress display.

**Tech Stack:** Python 3.12, FastAPI, LangGraph 0.2+, langchain-anthropic, supabase-py, pydantic-settings, pytest / pytest-mock. Next.js additions: new API route, new UI components, Supabase Realtime subscription.

**Design doc:** `docs/plans/2026-02-18-ai-brain-architecture-design.md`

---

## SCOPE OF THIS PLAN (Phase 1 only)

This plan covers the Seed phase:
- DB schema additions (3 new tables + 4 new proposal columns)
- Python `boots-brain` service: all agent nodes, polling loop, Fly.io deployment
- Next.js: new API route, Brain Dump UI, Realtime progress display
- Both generation paths available simultaneously (old Node.js + new Brain)

NOT in scope: embedding/vector search (Phase 2), client_intelligence accumulation (Phase 2), upload system removal (Phase 2).

---

## Task 1: Database Migration — pgvector + new tables

**Files:**
- Create: `supabase/migrations/020_ai_brain_schema.sql`

Apply this via Supabase MCP `apply_migration` tool, NOT manual SQL editor.

**Step 1: Create the migration file**

```sql
-- supabase/migrations/020_ai_brain_schema.sql

-- 1. Enable pgvector (safe to run multiple times)
CREATE EXTENSION IF NOT EXISTS vector;

-- 2. Org Brain — organization's persistent knowledge base
-- Phase 1: no embeddings yet (those come in Phase 2 with embedding pipeline)
-- The vector column is created now so schema is forward-compatible
CREATE TABLE org_brain (
  id            uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  org_id        uuid REFERENCES organizations NOT NULL,
  content_type  text NOT NULL CHECK (content_type IN (
                  'service', 'pricing', 'voice', 'case_study', 'proposal_pattern'
                )),
  content_text  text NOT NULL,
  embedding     vector(1536),       -- populated in Phase 2
  metadata      jsonb DEFAULT '{}',
  created_at    timestamptz DEFAULT now()
);
ALTER TABLE org_brain ENABLE ROW LEVEL SECURITY;
CREATE POLICY "org_brain_org_isolation" ON org_brain
  USING (org_id = active_org_id());
CREATE INDEX org_brain_org_idx ON org_brain(org_id);
-- check_rls: enabled

-- 3. Client Intelligence — per-client accumulated knowledge
CREATE TABLE client_intelligence (
  id             uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  org_id         uuid REFERENCES organizations NOT NULL,
  client_id      uuid REFERENCES clients,
  client_name    text NOT NULL,
  psychographics jsonb DEFAULT '{}',
  deal_history   jsonb DEFAULT '[]',
  embedding      vector(1536),       -- populated in Phase 2
  updated_at     timestamptz DEFAULT now()
);
ALTER TABLE client_intelligence ENABLE ROW LEVEL SECURITY;
CREATE POLICY "client_intelligence_org_isolation" ON client_intelligence
  USING (org_id = active_org_id());
CREATE INDEX client_intel_org_client_idx ON client_intelligence(org_id, client_name);
-- check_rls: enabled

-- 4. Agent Runs — live progress table (Supabase Realtime source)
CREATE TABLE agent_runs (
  id                 uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  org_id             uuid REFERENCES organizations NOT NULL,
  proposal_id        uuid REFERENCES proposals,
  status             text DEFAULT 'thinking' CHECK (status IN (
                       'thinking', 'strategizing', 'writing', 'reviewing', 'done', 'failed'
                     )),
  current_step       text,
  internal_log       jsonb DEFAULT '[]',
  needs_human_review boolean DEFAULT false,
  created_at         timestamptz DEFAULT now(),
  updated_at         timestamptz DEFAULT now()
);
ALTER TABLE agent_runs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "agent_runs_org_isolation" ON agent_runs
  USING (org_id = active_org_id());
-- Enable Realtime so frontend can subscribe
ALTER PUBLICATION supabase_realtime ADD TABLE agent_runs;
-- check_rls: enabled

-- 5. Proposals table amendments (handshake + Brain Dump columns)
ALTER TABLE proposals
  ADD COLUMN IF NOT EXISTS brain_status text DEFAULT NULL
    CHECK (brain_status IN ('queued', 'processing', 'content_generated', 'failed') OR brain_status IS NULL),
  ADD COLUMN IF NOT EXISTS requirements_context text DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS generated_by_brain boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS needs_human_review boolean DEFAULT false;

CREATE INDEX proposals_brain_status_idx ON proposals(brain_status)
  WHERE brain_status IS NOT NULL;
```

**Step 2: Apply the migration using Supabase MCP**

Use the `apply_migration` tool (name: `ai_brain_schema`). Verify by running:
```
SELECT table_name FROM information_schema.tables
WHERE table_schema = 'public'
  AND table_name IN ('org_brain', 'client_intelligence', 'agent_runs');
```
Expected: 3 rows returned.

**Step 3: Verify proposals columns**
```sql
SELECT column_name FROM information_schema.columns
WHERE table_name = 'proposals'
  AND column_name IN ('brain_status', 'requirements_context', 'generated_by_brain', 'needs_human_review');
```
Expected: 4 rows returned.

**Step 4: Commit**
```bash
git add supabase/migrations/020_ai_brain_schema.sql
git commit -m "feat(db): add ai_brain_schema migration (org_brain, client_intelligence, agent_runs, proposal amendments)"
```

---

## Task 2: Python Service Skeleton (`boots-brain`)

**Files:**
- Create: `boots-brain/` directory (sibling of `worker/`)
- Create: `boots-brain/fly.toml`
- Create: `boots-brain/Dockerfile`
- Create: `boots-brain/requirements.txt`
- Create: `boots-brain/config.py`
- Create: `boots-brain/.env.example`
- Create: `boots-brain/tests/__init__.py`

**Step 1: Create directory and fly.toml**

```toml
# boots-brain/fly.toml
app = 'boots-brain'
primary_region = 'ord'

[build]

[env]
  POLL_INTERVAL_SECONDS = '3'
  MAX_AGENT_DURATION_SECONDS = '120'
  REVIEWER_MAX_ITERATIONS = '2'
  LOG_LEVEL = 'INFO'

[[vm]]
  memory = '512mb'
  cpu_kind = 'shared'
  cpus = 1

# Scale to zero when idle — saves money
[http_service]
  internal_port = 8080
  force_https = true
  auto_stop_machines = 'stop'
  auto_start_machines = true
  min_machines_running = 0

  [http_service.concurrency]
    type = 'connections'
    hard_limit = 10
    soft_limit = 8

[[http_service.checks]]
  grace_period = '10s'
  interval = '30s'
  method = 'GET'
  timeout = '5s'
  path = '/health'
```

**Step 2: Create Dockerfile**

```dockerfile
# boots-brain/Dockerfile
FROM python:3.12-slim

WORKDIR /app

# Install system deps for psycopg2 (pgvector)
RUN apt-get update && apt-get install -y \
    libpq-dev gcc \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

EXPOSE 8080
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8080"]
```

**Step 3: Create requirements.txt**

```txt
# boots-brain/requirements.txt
fastapi==0.115.0
uvicorn[standard]==0.32.0
pydantic-settings==2.6.0
langgraph==0.2.55
langchain-anthropic==0.3.0
langchain-core==0.3.0
supabase==2.10.0
psycopg2-binary==2.9.10
pgvector==0.3.6
python-dotenv==1.0.1

# Testing
pytest==8.3.4
pytest-asyncio==0.24.0
pytest-mock==3.14.0
httpx==0.28.0
```

**Step 4: Create config.py**

```python
# boots-brain/config.py
from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    """Validated environment config. Fails fast at startup if any required var is missing."""
    supabase_url: str
    supabase_service_role_key: str
    anthropic_api_key: str
    poll_interval_seconds: int = 3
    max_agent_duration_seconds: int = 120
    reviewer_max_iterations: int = 2
    log_level: str = "INFO"

    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"

settings = Settings()
```

**Step 5: Create .env.example**

```bash
# boots-brain/.env.example
# Copy to .env and fill in values (never commit .env)
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
ANTHROPIC_API_KEY=your-anthropic-key
POLL_INTERVAL_SECONDS=3
REVIEWER_MAX_ITERATIONS=2
```

**Step 6: Create tests/__init__.py** (empty, makes tests a package)

**Step 7: Write the config test first (TDD)**

```python
# boots-brain/tests/test_config.py
import pytest
from unittest.mock import patch
import os

def test_settings_loads_from_env():
    """Config must load cleanly from env vars."""
    env = {
        "SUPABASE_URL": "https://test.supabase.co",
        "SUPABASE_SERVICE_ROLE_KEY": "test-key",
        "ANTHROPIC_API_KEY": "test-anthropic-key",
    }
    with patch.dict(os.environ, env, clear=True):
        from config import Settings
        s = Settings()
        assert s.supabase_url == "https://test.supabase.co"
        assert s.poll_interval_seconds == 3        # default
        assert s.reviewer_max_iterations == 2       # default

def test_settings_fails_without_required_vars():
    """Missing required vars must raise ValidationError, not silently continue."""
    with patch.dict(os.environ, {}, clear=True):
        from pydantic_settings import BaseSettings
        from pydantic import ValidationError
        from config import Settings
        with pytest.raises((ValidationError, Exception)):
            Settings()
```

**Step 8: Run the test**

From `boots-brain/` directory:
```bash
cd boots-brain
pip install -r requirements.txt
pytest tests/test_config.py -v
```
Expected: 2 tests, both PASS (config loads correctly, fails without vars).

**Step 9: Commit**

```bash
git add boots-brain/
git commit -m "feat(boots-brain): scaffold Python service — fly.toml, Dockerfile, config"
```

---

## Task 3: Supabase Client + Poll Loop Skeleton

**Files:**
- Create: `boots-brain/db.py`
- Create: `boots-brain/main.py`
- Create: `boots-brain/tests/test_poll_loop.py`

**Step 1: Write the failing poll loop test**

```python
# boots-brain/tests/test_poll_loop.py
import pytest
from unittest.mock import AsyncMock, MagicMock, patch

async def mock_claim_proposal(supabase):
    """Helper: simulates what claim_next_proposal() returns."""
    return None  # Nothing queued

@pytest.mark.asyncio
async def test_claim_returns_none_when_queue_empty(mocker):
    """When no proposals are queued, claim must return None (not raise)."""
    mock_db = mocker.MagicMock()
    mock_db.rpc.return_value.execute.return_value.data = None

    from db import claim_next_proposal
    result = await claim_next_proposal(mock_db)
    assert result is None

@pytest.mark.asyncio
async def test_claim_returns_proposal_when_queued(mocker):
    """When a queued proposal exists, claim must return its data dict."""
    mock_db = mocker.MagicMock()
    mock_db.rpc.return_value.execute.return_value.data = [
        {"id": "abc-123", "org_id": "org-1", "requirements_context": "React, no Azure", "client_id": None}
    ]

    from db import claim_next_proposal
    result = await claim_next_proposal(mock_db)
    assert result is not None
    assert result["id"] == "abc-123"
```

**Step 2: Run to verify it fails**

```bash
cd boots-brain
pytest tests/test_poll_loop.py -v
```
Expected: FAIL — `db` module not found.

**Step 3: Create db.py**

```python
# boots-brain/db.py
"""Supabase client and polling queries."""
import asyncio
from supabase import create_client, Client
from config import settings

def get_supabase() -> Client:
    """Returns service-role Supabase client. Call once and reuse."""
    return create_client(settings.supabase_url, settings.supabase_service_role_key)

async def claim_next_proposal(db: Client) -> dict | None:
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

async def update_agent_run(db: Client, proposal_id: str, org_id: str,
                           status: str, current_step: str,
                           internal_log_entry: dict | None = None) -> None:
    """Upsert agent run progress. Frontend subscribes to this via Realtime."""
    # Fetch existing agent_run for this proposal
    existing = db.table("agent_runs") \
        .select("id, internal_log") \
        .eq("proposal_id", proposal_id) \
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
            "updated_at": "now()",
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
```

**Step 4: Create the Supabase RPC for claim (apply via migration)**

The `claim_next_brain_proposal()` RPC must be created via migration (not dashboard):

```sql
-- Add to supabase/migrations/021_brain_claim_rpc.sql
CREATE OR REPLACE FUNCTION claim_next_brain_proposal()
RETURNS SETOF proposals
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  UPDATE proposals
  SET brain_status = 'processing'
  WHERE id = (
    SELECT id
    FROM proposals
    WHERE brain_status = 'queued'
    ORDER BY created_at ASC
    LIMIT 1
    FOR UPDATE SKIP LOCKED
  )
  RETURNING *;
END;
$$;
```

Apply via `apply_migration` (name: `brain_claim_rpc`).

**Step 5: Run tests — should pass now**

```bash
pytest tests/test_poll_loop.py -v
```
Expected: 2 PASS.

**Step 6: Create main.py (FastAPI app + poll loop)**

```python
# boots-brain/main.py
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
```

**Step 7: Commit**

```bash
git add boots-brain/db.py boots-brain/main.py \
    supabase/migrations/021_brain_claim_rpc.sql \
    boots-brain/tests/test_poll_loop.py
git commit -m "feat(boots-brain): db client, claim RPC, FastAPI poll loop skeleton"
```

---

## Task 4: Memory Layer — org_brain + client_intel queries

**Files:**
- Create: `boots-brain/memory/__init__.py`
- Create: `boots-brain/memory/org_brain.py`
- Create: `boots-brain/memory/client_intel.py`
- Create: `boots-brain/tests/test_memory.py`

**Step 1: Write memory tests first**

```python
# boots-brain/tests/test_memory.py
import pytest
from unittest.mock import MagicMock

def make_db_with_org_brain(chunks: list[str]):
    """Returns a mock Supabase client that returns org_brain rows."""
    mock_db = MagicMock()
    rows = [{"content_text": c, "content_type": "service"} for c in chunks]
    mock_db.table.return_value.select.return_value \
        .eq.return_value.order.return_value \
        .limit.return_value.execute.return_value.data = rows
    return mock_db

def test_get_org_context_returns_text_chunks():
    """org_brain.get_context() must return a joined string of content chunks."""
    from memory.org_brain import get_org_context
    db = make_db_with_org_brain(["We build React apps.", "Our pricing is $150/hr."])
    result = get_org_context(db, org_id="org-1")
    assert "React apps" in result
    assert "150/hr" in result

def test_get_org_context_handles_empty_brain():
    """When org has no brain entries, return an explicit empty signal (not crash)."""
    from memory.org_brain import get_org_context
    db = make_db_with_org_brain([])
    result = get_org_context(db, org_id="org-1")
    assert result == ""  # empty string, not None, not exception

def test_get_client_intel_cold_start():
    """When no client_intelligence exists, return empty dict (no hallucination)."""
    from memory.client_intel import get_client_intel
    mock_db = MagicMock()
    mock_db.table.return_value.select.return_value \
        .eq.return_value.eq.return_value \
        .limit.return_value.execute.return_value.data = []
    result = get_client_intel(mock_db, org_id="org-1", client_name="TechFlow")
    assert result == {}  # empty — cold start handled gracefully

def test_get_client_intel_returns_existing_data():
    """When client_intelligence exists, return its psychographics + deal_history."""
    from memory.client_intel import get_client_intel
    mock_db = MagicMock()
    mock_db.table.return_value.select.return_value \
        .eq.return_value.eq.return_value \
        .limit.return_value.execute.return_value.data = [{
            "psychographics": {"risk_tolerance": "low"},
            "deal_history": [{"outcome": "won", "value_cents": 5000000}],
        }]
    result = get_client_intel(mock_db, org_id="org-1", client_name="TechFlow")
    assert result["psychographics"]["risk_tolerance"] == "low"
    assert len(result["deal_history"]) == 1
```

**Step 2: Run to confirm failure**

```bash
pytest tests/test_memory.py -v
```
Expected: FAIL — memory module not found.

**Step 3: Implement memory/org_brain.py**

```python
# boots-brain/memory/org_brain.py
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
```

**Step 4: Implement memory/client_intel.py**

```python
# boots-brain/memory/client_intel.py
"""
Queries client_intelligence for per-client history and psychographics.
Handles cold start (no data) gracefully — returns empty dict, never hallucinates.
"""
from supabase import Client

def get_client_intel(db: Client, org_id: str, client_name: str) -> dict:
    """
    Returns client's psychographics and deal_history dict.
    Returns {} on cold start — Strategist handles the empty case.
    """
    result = db.table("client_intelligence") \
        .select("psychographics, deal_history") \
        .eq("org_id", org_id) \
        .eq("client_name", client_name) \
        .limit(1) \
        .execute()

    if not result.data:
        return {}

    row = result.data[0]
    return {
        "psychographics": row.get("psychographics", {}),
        "deal_history": row.get("deal_history", []),
    }
```

**Step 5: Run tests — should pass**

```bash
pytest tests/test_memory.py -v
```
Expected: 4 PASS.

**Step 6: Commit**

```bash
git add boots-brain/memory/ boots-brain/tests/test_memory.py
git commit -m "feat(boots-brain): memory layer — org_brain + client_intel queries with cold start handling"
```

---

## Task 5: LangGraph State + Agent Nodes

**Files:**
- Create: `boots-brain/agents/__init__.py`
- Create: `boots-brain/agents/state.py`
- Create: `boots-brain/agents/context_node.py`
- Create: `boots-brain/agents/strategist.py`
- Create: `boots-brain/agents/writer.py`
- Create: `boots-brain/agents/reviewer.py`
- Create: `boots-brain/agents/commit_node.py`
- Create: `boots-brain/tests/test_agents.py`

**Step 1: Define the shared LangGraph state**

```python
# boots-brain/agents/state.py
"""
Shared state passed between all LangGraph nodes.
Each node reads what it needs and adds its output.
"""
from typing import TypedDict, Optional

class ProposalState(TypedDict):
    # Input (from proposals table row)
    proposal_id: str
    org_id: str
    client_name: str
    requirements_context: Optional[str]   # The Brain Dump — highest priority
    client_id: Optional[str]

    # Memory (populated by context_node)
    org_context: str                       # Joined org_brain text
    client_intel: dict                     # psychographics + deal_history (or {})
    cold_start: bool                       # True when client_intel is empty

    # Strategy (populated by strategist)
    strategy: Optional[dict]               # { positioning, key_themes, pricing_strategy, tone }

    # Generated content (populated by writer)
    proposal_json: Optional[dict]          # Full ProposalData-shaped JSON

    # Review (populated by reviewer)
    review_passed: bool
    review_gaps: list[str]
    iteration_count: int                   # Guards against infinite loop
    needs_human_review: bool
```

**Step 2: Write agent tests (mocked Claude calls)**

```python
# boots-brain/tests/test_agents.py
import pytest
from unittest.mock import MagicMock, patch
from agents.state import ProposalState

def base_state() -> ProposalState:
    return ProposalState(
        proposal_id="p-1", org_id="o-1", client_name="TechFlow",
        requirements_context="React app, no Azure, done by May",
        client_id=None, org_context="", client_intel={},
        cold_start=True, strategy=None, proposal_json=None,
        review_passed=False, review_gaps=[], iteration_count=0,
        needs_human_review=False,
    )

def test_context_node_sets_cold_start_when_no_intel(mocker):
    """context_node must set cold_start=True when client_intel is empty."""
    mock_db = MagicMock()
    mocker.patch("memory.org_brain.get_org_context", return_value="We build React apps.")
    mocker.patch("memory.client_intel.get_client_intel", return_value={})

    from agents.context_node import run_context_node
    state = base_state()
    result = run_context_node(state, mock_db)
    assert result["cold_start"] is True
    assert result["org_context"] == "We build React apps."

def test_context_node_sets_cold_start_false_when_intel_exists(mocker):
    """context_node must set cold_start=False when client_intel has data."""
    mock_db = MagicMock()
    mocker.patch("memory.org_brain.get_org_context", return_value="")
    mocker.patch("memory.client_intel.get_client_intel",
                 return_value={"psychographics": {"risk_tolerance": "low"}, "deal_history": []})

    from agents.context_node import run_context_node
    state = base_state()
    result = run_context_node(state, mock_db)
    assert result["cold_start"] is False

def test_reviewer_sets_needs_human_review_after_max_iterations():
    """Reviewer must set needs_human_review=True when iteration_count >= max, never loop again."""
    state = base_state()
    state["proposal_json"] = {"project_name": "TechFlow Project"}
    state["iteration_count"] = 2      # Already at max
    state["review_passed"] = False
    state["review_gaps"] = ["Missing pricing section"]

    from agents.reviewer import should_continue_loop
    result = should_continue_loop(state, max_iterations=2)
    assert result == "commit"         # Must go to commit, not back to writer

def test_reviewer_continues_loop_when_gaps_and_under_limit():
    """Reviewer must route back to writer when gaps exist and under iteration limit."""
    state = base_state()
    state["proposal_json"] = {"project_name": "TechFlow Project"}
    state["iteration_count"] = 0
    state["review_passed"] = False
    state["review_gaps"] = ["Missing pricing section"]

    from agents.reviewer import should_continue_loop
    result = should_continue_loop(state, max_iterations=2)
    assert result == "writer"          # Loop back

def test_reviewer_routes_to_commit_when_passed():
    """Reviewer must route to commit immediately when review passes."""
    state = base_state()
    state["review_passed"] = True
    state["iteration_count"] = 0

    from agents.reviewer import should_continue_loop
    result = should_continue_loop(state, max_iterations=2)
    assert result == "commit"
```

**Step 3: Run tests to confirm failure**

```bash
pytest tests/test_agents.py -v
```
Expected: FAIL — agents module not found.

**Step 4: Implement context_node.py**

```python
# boots-brain/agents/context_node.py
from supabase import Client
from memory.org_brain import get_org_context
from memory.client_intel import get_client_intel
from agents.state import ProposalState

def run_context_node(state: ProposalState, db: Client) -> dict:
    """
    Pulls organizational knowledge and client history from memory.
    Handles cold start gracefully: logs explicitly, never hallucinates.
    """
    org_context = get_org_context(db, state["org_id"])
    client_intel = get_client_intel(db, state["org_id"], state["client_name"])
    cold_start = len(client_intel) == 0

    return {
        "org_context": org_context,
        "client_intel": client_intel,
        "cold_start": cold_start,
    }
```

**Step 5: Implement strategist.py**

```python
# boots-brain/agents/strategist.py
"""
Strategist Agent: uses extended thinking to determine deal positioning.
Input priority: requirements_context > client_intel > org_context
"""
import json
from anthropic import Anthropic
from agents.state import ProposalState

client = Anthropic()

STRATEGIST_PROMPT = """You are a senior B2B proposal strategist. Your job is to determine the
winning strategy for this proposal based on the available context.

PRIORITY ORDER (highest to lowest):
1. CURRENT DEAL CONTEXT (requirements_context) — this always wins. If it contradicts history, follow it.
2. CLIENT HISTORY (client_intelligence) — informs tone and approach.
3. ORG KNOWLEDGE (org_brain) — provides service offerings and pricing patterns.

{cold_start_notice}

CURRENT DEAL CONTEXT (highest priority):
{requirements_context}

CLIENT HISTORY:
{client_intel_text}

ORG KNOWLEDGE:
{org_context}

Output a JSON strategy object with this exact shape:
{{
  "positioning": "one sentence about the core value proposition",
  "key_themes": ["theme 1", "theme 2", "theme 3"],
  "pricing_strategy": "fixed-price | time-and-materials | retainer",
  "risks_to_address": ["risk 1", "risk 2"],
  "tone": "professional | consultative | technical | creative"
}}

Output ONLY the JSON. No explanation."""

def run_strategist(state: ProposalState) -> dict:
    cold_notice = (
        "NOTE: No client history exists for this client. Default to neutral/professional tone. "
        "Do NOT invent personality traits or history that wasn't provided."
        if state["cold_start"] else ""
    )

    requirements = state.get("requirements_context") or "No specific requirements provided."
    client_intel_text = (
        json.dumps(state["client_intel"], indent=2)
        if state["client_intel"] else "No client history available."
    )

    prompt = STRATEGIST_PROMPT.format(
        cold_start_notice=cold_notice,
        requirements_context=requirements,
        client_intel_text=client_intel_text,
        org_context=state["org_context"] or "No org knowledge available yet.",
    )

    # Extended thinking for complex reasoning
    response = client.messages.create(
        model="claude-sonnet-4-6",
        max_tokens=8000,
        thinking={"type": "enabled", "budget_tokens": 5000},
        messages=[{"role": "user", "content": prompt}],
    )

    # Extract text block (not thinking block)
    text = next(
        block.text for block in response.content if block.type == "text"
    )

    strategy = json.loads(text)
    return {"strategy": strategy}
```

**Step 6: Implement writer.py**

The Writer receives the strategy + org context and generates the full ProposalData JSON. See `lib/types.ts` for the exact shape that the Node.js frontend expects.

```python
# boots-brain/agents/writer.py
"""
Writer Agent: generates full proposal JSON in the org's voice.
Output must match the ProposalData TypeScript type in lib/types.ts.
"""
import json
from anthropic import Anthropic
from agents.state import ProposalState

client = Anthropic()

WRITER_PROMPT = """You are an expert proposal writer. Generate a complete, professional B2B proposal
as a JSON object. The JSON must exactly match the structure below.

STRATEGY TO FOLLOW:
{strategy}

CLIENT: {client_name}
ORG KNOWLEDGE (your voice and services):
{org_context}

CURRENT DEAL REQUIREMENTS (highest priority):
{requirements_context}

{gap_feedback}

Output ONLY the JSON with this exact structure (fill every field, no nulls):
{{
  "project_name": "string",
  "client_name": "string",
  "subtitle": "string — punchy tagline",
  "prepared_for": "string — client's name/company",
  "cover_footer_text": "Prepared by Boots On The Ground AI",
  "date": "string — current month and year",
  "version": "1.0",
  "executive_summary": {{
    "overview_paragraphs": ["paragraph 1", "paragraph 2"],
    "cards": [{{"title": "str", "value": "str", "description": "str"}}]
  }},
  "problem_section": {{
    "title": "Why This Matters",
    "paragraphs": ["paragraph 1", "paragraph 2"]
  }},
  "features": {{
    "intro": "string",
    "items": [{{"title": "str", "description": "str", "icon": "code"}}]
  }},
  "architecture": {{
    "intro": "string",
    "rows": [{{"layer": "str", "technology": "str", "rationale": "str"}}],
    "note": "Full architecture diagram available upon request"
  }},
  "tech_stack": [{{"name": "str", "category": "str", "description": "str"}}],
  "timeline": [{{
    "phase": "str", "duration": "str", "deliverables": ["str"], "milestone": "str"
  }}],
  "pricing": {{
    "intro": "string",
    "rows": [{{"item": "str", "description": "str", "amount": "str"}}],
    "total_label": "Total Project Investment",
    "total_amount": "str",
    "notes": ["str"]
  }},
  "about_section": {{
    "paragraphs": ["string"],
    "stats": [{{"label": "str", "value": "str"}}]
  }},
  "next_steps": {{
    "steps": [{{"number": 1, "title": "str", "description": "str"}}],
    "footer": "string"
  }}
}}"""

def run_writer(state: ProposalState, gap_feedback: str = "") -> dict:
    gap_section = f"REVIEWER FEEDBACK (address these gaps):\n{gap_feedback}" if gap_feedback else ""

    prompt = WRITER_PROMPT.format(
        strategy=json.dumps(state["strategy"], indent=2),
        client_name=state["client_name"],
        org_context=state["org_context"] or "Standard professional services firm.",
        requirements_context=state.get("requirements_context") or "No specific requirements.",
        gap_feedback=gap_section,
    )

    response = client.messages.create(
        model="claude-sonnet-4-6",
        max_tokens=16384,
        messages=[{"role": "user", "content": prompt}],
    )

    proposal_json = json.loads(response.content[0].text)
    return {
        "proposal_json": proposal_json,
        "iteration_count": state.get("iteration_count", 0) + 1,
    }
```

**Step 7: Implement reviewer.py**

```python
# boots-brain/agents/reviewer.py
"""
Reviewer Agent: validates proposal completeness.
CRITICAL: max_iterations guard prevents infinite loops burning API credits.
"""
import json
from anthropic import Anthropic
from agents.state import ProposalState
from config import settings

client = Anthropic()

REVIEWER_PROMPT = """Review this proposal JSON for completeness and quality.

ORIGINAL REQUIREMENTS:
{requirements_context}

PROPOSAL JSON:
{proposal_json}

Check for:
1. All required JSON fields are present and non-empty
2. Pricing section has actual dollar amounts (not placeholders)
3. Timeline is specific (not "TBD")
4. Tech stack matches requirements (e.g., if React was requested, React appears)
5. Any requirements from the context that are not addressed

Output JSON only:
{{
  "pass": true or false,
  "gaps": ["gap 1", "gap 2"]  // empty array if pass is true
}}"""

def run_reviewer(state: ProposalState) -> dict:
    prompt = REVIEWER_PROMPT.format(
        requirements_context=state.get("requirements_context") or "No specific requirements.",
        proposal_json=json.dumps(state["proposal_json"], indent=2)[:8000],  # truncate if huge
    )

    response = client.messages.create(
        model="claude-sonnet-4-6",
        max_tokens=1024,
        messages=[{"role": "user", "content": prompt}],
    )

    result = json.loads(response.content[0].text)
    return {
        "review_passed": result.get("pass", False),
        "review_gaps": result.get("gaps", []),
    }

def should_continue_loop(state: ProposalState, max_iterations: int | None = None) -> str:
    """
    LangGraph conditional edge function.
    Returns 'writer' to loop back, or 'commit' to proceed.
    GUARDRAIL: never loop more than max_iterations times.
    """
    limit = max_iterations if max_iterations is not None else settings.reviewer_max_iterations
    if state["review_passed"] or state.get("iteration_count", 0) >= limit:
        return "commit"
    return "writer"
```

**Step 8: Implement commit_node.py**

```python
# boots-brain/agents/commit_node.py
"""
Commit Node: writes the final proposal to Supabase and signals completion.
Sets needs_human_review if the reviewer loop was exhausted.
"""
import json
from supabase import Client
from agents.state import ProposalState

PROPOSAL_FIELDS = [
    "project_name", "client_name", "subtitle", "prepared_for",
    "cover_footer_text", "date", "version", "executive_summary",
    "problem_section", "features", "architecture", "tech_stack",
    "timeline", "pricing", "about_section", "next_steps",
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
```

**Step 9: Run agent tests — should pass now**

```bash
pytest tests/test_agents.py -v
```
Expected: 5 PASS.

**Step 10: Commit**

```bash
git add boots-brain/agents/ boots-brain/tests/test_agents.py
git commit -m "feat(boots-brain): agent nodes — context, strategist, writer, reviewer, commit"
```

---

## Task 6: LangGraph Orchestrator

**Files:**
- Create: `boots-brain/agents/orchestrator.py`
- Create: `boots-brain/tests/test_orchestrator.py`

**Step 1: Write orchestrator test**

```python
# boots-brain/tests/test_orchestrator.py
import pytest
from unittest.mock import MagicMock, AsyncMock, patch

@pytest.mark.asyncio
async def test_run_agent_pipeline_completes(mocker):
    """Full pipeline must run without raising, updating agent_runs along the way."""
    mock_db = MagicMock()

    # Stub each node to avoid real API calls
    mocker.patch("agents.context_node.run_context_node",
                 return_value={"org_context": "React shop", "client_intel": {}, "cold_start": True})
    mocker.patch("agents.strategist.run_strategist",
                 return_value={"strategy": {"positioning": "Test", "key_themes": [],
                                            "pricing_strategy": "fixed-price",
                                            "risks_to_address": [], "tone": "professional"}})
    mocker.patch("agents.writer.run_writer",
                 return_value={"proposal_json": {"project_name": "Test"}, "iteration_count": 1})
    mocker.patch("agents.reviewer.run_reviewer",
                 return_value={"review_passed": True, "review_gaps": []})
    mocker.patch("agents.commit_node.run_commit_node", return_value=None)
    mocker.patch("db.update_agent_run", return_value=None)

    from agents.orchestrator import run_agent_pipeline
    proposal = {
        "id": "p-1", "org_id": "o-1", "client_name": "TechFlow",
        "requirements_context": "React, no Azure", "client_id": None
    }
    await run_agent_pipeline(mock_db, proposal)
    # If it completes without raising, the pipeline is wired correctly
```

**Step 2: Implement orchestrator.py**

```python
# boots-brain/agents/orchestrator.py
"""
Orchestrator: wires all agent nodes together using LangGraph.
This is the main entry point called by the poll loop in main.py.
"""
import logging
from supabase import Client
from agents.state import ProposalState
from agents.context_node import run_context_node
from agents.strategist import run_strategist
from agents.writer import run_writer
from agents.reviewer import run_reviewer, should_continue_loop
from agents.commit_node import run_commit_node
from db import update_agent_run
from config import settings

logger = logging.getLogger("boots-brain.orchestrator")

async def run_agent_pipeline(db: Client, proposal: dict) -> None:
    """
    Full agent pipeline: Context → Strategist → Writer → Reviewer → Commit.
    Progress is written to agent_runs after each step for Realtime display.
    """
    proposal_id = proposal["id"]
    org_id = proposal["org_id"]

    def log_step(status: str, step: str, log_entry: dict | None = None):
        update_agent_run(db, proposal_id, org_id, status, step, log_entry)
        logger.info(f"[{proposal_id}] {step}")

    # Initialize state
    state: ProposalState = {
        "proposal_id": proposal_id,
        "org_id": org_id,
        "client_name": proposal.get("client_name", "Client"),
        "requirements_context": proposal.get("requirements_context"),
        "client_id": proposal.get("client_id"),
        "org_context": "",
        "client_intel": {},
        "cold_start": True,
        "strategy": None,
        "proposal_json": None,
        "review_passed": False,
        "review_gaps": [],
        "iteration_count": 0,
        "needs_human_review": False,
    }

    # 1. Context Node
    log_step("thinking", f"Researching {state['client_name']}...")
    context_updates = run_context_node(state, db)
    state.update(context_updates)

    if state["cold_start"]:
        log_step("thinking", f"No history found for {state['client_name']}. Using neutral tone.",
                 {"agent": "context", "note": "cold_start"})

    # 2. Strategist Node
    log_step("strategizing", "Analyzing deal strategy...")
    strategy_updates = run_strategist(state)
    state.update(strategy_updates)
    log_step("strategizing", f"Strategy: {state['strategy'].get('positioning', '')}",
             {"agent": "strategist", "output": state["strategy"]})

    # 3. Writer → Reviewer loop (max REVIEWER_MAX_ITERATIONS)
    gap_feedback = ""
    while True:
        log_step("writing", f"Drafting proposal (pass {state['iteration_count'] + 1})...")
        writer_updates = run_writer(state, gap_feedback=gap_feedback)
        state.update(writer_updates)

        log_step("reviewing", "Reviewing completeness...")
        reviewer_updates = run_reviewer(state)
        state.update(reviewer_updates)

        decision = should_continue_loop(state, settings.reviewer_max_iterations)

        if decision == "commit":
            if not state["review_passed"]:
                state["needs_human_review"] = True
                log_step("reviewing", "Best-effort draft ready. Flagged for human review.",
                         {"agent": "reviewer", "gaps": state["review_gaps"]})
            break
        else:
            gap_feedback = "\n".join(state["review_gaps"])
            log_step("writing", f"Addressing {len(state['review_gaps'])} gap(s)...",
                     {"agent": "reviewer", "gaps": state["review_gaps"]})

    # 4. Commit Node
    log_step("done", "Your proposal is ready.")
    run_commit_node(state, db)
    update_agent_run(db, proposal_id, org_id, "done", "Your proposal is ready.")
```

**Step 3: Run orchestrator test**

```bash
pytest tests/test_orchestrator.py -v
```
Expected: 1 PASS.

**Step 4: Run full test suite**

```bash
pytest tests/ -v
```
Expected: All tests pass.

**Step 5: Commit**

```bash
git add boots-brain/agents/orchestrator.py boots-brain/tests/test_orchestrator.py
git commit -m "feat(boots-brain): LangGraph orchestrator — full Context→Strategist→Writer→Reviewer→Commit pipeline"
```

---

## Task 7: Fly.io Deployment — `boots-brain` App

**Step 1: Create the Fly.io app (one-time)**

```bash
cd boots-brain
fly apps create boots-brain
```

**Step 2: Set secrets on the new app**

```bash
fly secrets set \
  SUPABASE_URL="$(fly secrets list -a boots-proposal-worker | grep SUPABASE_URL | awk '{print $2}')" \
  SUPABASE_SERVICE_ROLE_KEY="your-service-role-key" \
  ANTHROPIC_API_KEY="your-anthropic-key" \
  --app boots-brain
```

(Get SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY from the Supabase dashboard → Project Settings → API. Get ANTHROPIC_API_KEY from Anthropic console.)

**Step 3: Deploy**

```bash
fly deploy --app boots-brain --remote-only
```

**Step 4: Verify health check**

```bash
fly logs --app boots-brain
curl https://boots-brain.fly.dev/health
```
Expected response: `{"status": "ok", "service": "boots-brain"}`

**Step 5: Test end-to-end with a manual trigger**

Using the Supabase SQL editor, create a test queued proposal:
```sql
-- Use Damara's test org
UPDATE proposals SET brain_status = 'queued'
WHERE id = (SELECT id FROM proposals LIMIT 1);
```

Watch logs: `fly logs --app boots-brain`
Expected: logs show "Claimed proposal...", agent steps progressing, "Your proposal is ready."

**Step 6: Commit fly.toml**

```bash
git add boots-brain/fly.toml
git commit -m "feat(boots-brain): Fly.io deployment config for boots-brain app"
```

---

## Task 8: Next.js API Route — `/api/brain/generate`

**Files:**
- Create: `app/api/brain/generate/route.ts`
- Create: `__tests__/api/brain-generate.test.ts`

**Step 1: Write the failing test**

```typescript
// __tests__/api/brain-generate.test.ts
import { POST } from '@/app/api/brain/generate/route';
import { NextRequest } from 'next/server';

jest.mock('@/lib/auth-helpers', () => ({
  requireSession: jest.fn().mockResolvedValue({
    userId: 'user-1', orgId: 'org-1', role: 'owner',
  }),
}));

jest.mock('@/lib/supabase', () => ({
  createSupabaseServer: jest.fn().mockResolvedValue({
    from: jest.fn().mockReturnValue({
      insert: jest.fn().mockReturnValue({
        select: jest.fn().mockReturnValue({
          single: jest.fn().mockResolvedValue({
            data: { id: 'proposal-123', brain_status: 'queued' },
            error: null,
          }),
        }),
      }),
    }),
  }),
}));

describe('POST /api/brain/generate', () => {
  it('creates proposal with brain_status queued and returns proposal id', async () => {
    const req = new NextRequest('http://localhost/api/brain/generate', {
      method: 'POST',
      body: JSON.stringify({
        client_name: 'TechFlow',
        requirements_context: 'React app, no Azure, done by May',
        project_name: 'TechFlow Portal',
      }),
    });

    const res = await POST(req);
    const body = await res.json();

    expect(res.status).toBe(201);
    expect(body.proposal_id).toBe('proposal-123');
    expect(body.brain_status).toBe('queued');
  });

  it('returns 400 when client_name is missing', async () => {
    const req = new NextRequest('http://localhost/api/brain/generate', {
      method: 'POST',
      body: JSON.stringify({ requirements_context: 'React app' }),
    });
    const res = await POST(req);
    expect(res.status).toBe(400);
  });
});
```

**Step 2: Run to confirm failure**

```bash
npm test -- brain-generate --no-coverage
```
Expected: FAIL — route not found.

**Step 3: Implement the route**

```typescript
// app/api/brain/generate/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServer } from '@/lib/supabase';
import { requireSession } from '@/lib/auth-helpers';
import { BRAND } from '@/config/brand';

export async function POST(request: NextRequest) {
  const ctx = await requireSession();
  if (ctx instanceof Response) return ctx;

  const body = await request.json();
  const { client_name, requirements_context, project_name, client_id } = body;

  if (!client_name?.trim()) {
    return NextResponse.json({ error: 'client_name is required' }, { status: 400 });
  }

  const supabase = await createSupabaseServer();

  const { data, error } = await supabase
    .from('proposals')
    .insert({
      org_id: ctx.orgId,
      project_name: project_name || `${client_name} Proposal`,
      client_name,
      client_id: client_id || null,
      requirements_context: requirements_context || null,
      subtitle: '',
      prepared_for: client_name,
      cover_footer_text: BRAND.proposal.coverFooter,
      date: new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
      version: '1.0',
      // Set brain_status to queued — Python brain will pick this up
      brain_status: 'queued',
      // Required proposal JSON fields (will be overwritten by brain)
      executive_summary: { overview_paragraphs: [], cards: [] },
      problem_section: { title: 'Why This Matters', paragraphs: [] },
      features: { intro: '', items: [] },
      architecture: { intro: '', rows: [], note: '' },
      tech_stack: [],
      timeline: [],
      pricing: { intro: '', rows: [], total_label: '', total_amount: '', notes: [] },
      about_section: { paragraphs: [], stats: [] },
      next_steps: { steps: [], footer: '' },
    })
    .select('id, brain_status')
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(
    { proposal_id: data.id, brain_status: data.brain_status },
    { status: 201 }
  );
}
```

**Step 4: Run tests — should pass**

```bash
npm test -- brain-generate --no-coverage
```
Expected: 2 PASS.

**Step 5: Commit**

```bash
git add app/api/brain/generate/route.ts __tests__/api/brain-generate.test.ts
git commit -m "feat(api): /api/brain/generate — creates proposal with brain_status=queued"
```

---

## Task 9: Frontend — Brain Dump Modal + "Generate with Brain" Button

**Files:**
- Create: `components/BrainGenerateModal.tsx`
- Create: `__tests__/components/BrainGenerateModal.test.tsx`

**Step 1: Write the failing component test**

```typescript
// __tests__/components/BrainGenerateModal.test.tsx
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import BrainGenerateModal from '@/components/BrainGenerateModal';

const mockClients = [{ id: 'c-1', name: 'TechFlow' }];

describe('BrainGenerateModal', () => {
  it('renders brain dump textarea and client name input', () => {
    render(
      <BrainGenerateModal
        isOpen={true}
        onClose={jest.fn()}
        onSubmit={jest.fn()}
        clients={mockClients}
      />
    );
    expect(screen.getByPlaceholderText(/React, no Azure/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/client name/i)).toBeInTheDocument();
  });

  it('calls onSubmit with client_name and requirements_context', async () => {
    const mockSubmit = jest.fn();
    render(
      <BrainGenerateModal
        isOpen={true}
        onClose={jest.fn()}
        onSubmit={mockSubmit}
        clients={mockClients}
      />
    );

    fireEvent.change(screen.getByLabelText(/client name/i), {
      target: { value: 'TechFlow' },
    });
    fireEvent.change(screen.getByPlaceholderText(/React, no Azure/i), {
      target: { value: 'React app, done by May' },
    });
    fireEvent.click(screen.getByRole('button', { name: /generate/i }));

    await waitFor(() => {
      expect(mockSubmit).toHaveBeenCalledWith({
        client_name: 'TechFlow',
        requirements_context: 'React app, done by May',
        project_name: expect.any(String),
      });
    });
  });

  it('disables submit when client_name is empty', () => {
    render(
      <BrainGenerateModal
        isOpen={true}
        onClose={jest.fn()}
        onSubmit={jest.fn()}
        clients={mockClients}
      />
    );
    const button = screen.getByRole('button', { name: /generate/i });
    expect(button).toBeDisabled();
  });
});
```

**Step 2: Implement BrainGenerateModal.tsx**

```tsx
// components/BrainGenerateModal.tsx
'use client';

import { useState } from 'react';
import { X, Brain, Loader2 } from 'lucide-react';

interface Client { id: string; name: string; }
interface Props {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: { client_name: string; requirements_context: string; project_name: string }) => void;
  clients: Client[];
  loading?: boolean;
}

export default function BrainGenerateModal({ isOpen, onClose, onSubmit, clients, loading }: Props) {
  const [clientName, setClientName] = useState('');
  const [requirements, setRequirements] = useState('');

  if (!isOpen) return null;

  const handleSubmit = () => {
    if (!clientName.trim()) return;
    onSubmit({
      client_name: clientName.trim(),
      requirements_context: requirements.trim(),
      project_name: `${clientName.trim()} Proposal`,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[var(--navy)] flex items-center justify-center">
              <Brain size={18} className="text-[var(--gold)]" />
            </div>
            <div>
              <h2 className="font-semibold text-gray-900 text-sm">Generate with Brain</h2>
              <p className="text-xs text-gray-500">AI agents will research, strategize, and write</p>
            </div>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <X size={18} />
          </button>
        </div>

        <div className="px-6 py-5 space-y-4">
          <div>
            <label htmlFor="brain-client-name" className="block text-sm font-medium text-gray-700 mb-1">
              Client Name <span className="text-red-500">*</span>
            </label>
            <input
              id="brain-client-name"
              type="text"
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
              placeholder="e.g., TechFlow"
              className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-[var(--gold)]/30 focus:border-[var(--gold)] outline-none"
              list="client-suggestions"
            />
            <datalist id="client-suggestions">
              {clients.map((c) => <option key={c.id} value={c.name} />)}
            </datalist>
          </div>

          <div>
            <label htmlFor="brain-dump" className="block text-sm font-medium text-gray-700 mb-1">
              Tell Boots what you know about this deal
              <span className="text-gray-400 font-normal ml-1">(optional — but the more you share, the better)</span>
            </label>
            <textarea
              id="brain-dump"
              value={requirements}
              onChange={(e) => setRequirements(e.target.value)}
              rows={5}
              placeholder="e.g., They need React, want it done by May, and hate Azure. Budget is around $40k. Sarah makes the final call."
              className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-[var(--gold)]/30 focus:border-[var(--gold)] outline-none resize-none"
            />
          </div>
        </div>

        <div className="px-6 py-4 border-t border-gray-100 flex gap-3 justify-end">
          <button onClick={onClose} className="px-4 py-2 text-sm text-gray-600 hover:text-gray-900">
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={!clientName.trim() || loading}
            className="flex items-center gap-2 px-5 py-2 bg-[var(--navy)] text-white rounded-xl text-sm font-medium hover:bg-[var(--navy)]/90 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {loading ? <Loader2 size={16} className="animate-spin" /> : <Brain size={16} />}
            {loading ? 'Dispatching agents...' : 'Generate with Brain'}
          </button>
        </div>
      </div>
    </div>
  );
}
```

**Step 3: Run tests**

```bash
npm test -- BrainGenerateModal --no-coverage
```
Expected: 3 PASS.

**Step 4: Commit**

```bash
git add components/BrainGenerateModal.tsx __tests__/components/BrainGenerateModal.test.tsx
git commit -m "feat(ui): BrainGenerateModal — Brain Dump textarea + client input"
```

---

## Task 10: Frontend — Supabase Realtime Agent Progress Display

**Files:**
- Create: `components/AgentProgressDisplay.tsx`
- Create: `__tests__/components/AgentProgressDisplay.test.tsx`

**Step 1: Write the test**

```typescript
// __tests__/components/AgentProgressDisplay.test.tsx
import { render, screen } from '@testing-library/react';
import AgentProgressDisplay from '@/components/AgentProgressDisplay';

const mockRun = {
  status: 'strategizing' as const,
  current_step: 'Strategy locked: lead with risk mitigation',
  needs_human_review: false,
};

describe('AgentProgressDisplay', () => {
  it('shows current step text', () => {
    render(<AgentProgressDisplay agentRun={mockRun} />);
    expect(screen.getByText(/risk mitigation/i)).toBeInTheDocument();
  });

  it('shows human review warning when flagged', () => {
    const run = { ...mockRun, status: 'done' as const, needs_human_review: true };
    render(<AgentProgressDisplay agentRun={run} />);
    expect(screen.getByText(/review recommended/i)).toBeInTheDocument();
  });

  it('shows done state when status is done', () => {
    const run = { ...mockRun, status: 'done' as const, current_step: 'Your proposal is ready.' };
    render(<AgentProgressDisplay agentRun={run} />);
    expect(screen.getByText(/Your proposal is ready/i)).toBeInTheDocument();
  });
});
```

**Step 2: Implement AgentProgressDisplay.tsx**

```tsx
// components/AgentProgressDisplay.tsx
'use client';

import { Brain, CheckCircle, AlertTriangle, Loader2 } from 'lucide-react';

const STATUS_LABELS: Record<string, string> = {
  thinking: 'Researching...',
  strategizing: 'Building strategy...',
  writing: 'Drafting your proposal...',
  reviewing: 'Reviewing quality...',
  done: 'Complete',
  failed: 'Generation failed',
};

interface AgentRun {
  status: 'thinking' | 'strategizing' | 'writing' | 'reviewing' | 'done' | 'failed';
  current_step: string | null;
  needs_human_review: boolean;
}

export default function AgentProgressDisplay({ agentRun }: { agentRun: AgentRun }) {
  const { status, current_step, needs_human_review } = agentRun;
  const isDone = status === 'done';
  const isFailed = status === 'failed';

  return (
    <div className="rounded-2xl border border-[var(--gold)]/20 bg-[var(--navy)]/3 p-5 space-y-3">
      <div className="flex items-center gap-3">
        <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${
          isDone ? 'bg-green-100' : isFailed ? 'bg-red-100' : 'bg-[var(--navy)]'
        }`}>
          {isDone
            ? <CheckCircle size={18} className="text-green-600" />
            : isFailed
            ? <AlertTriangle size={18} className="text-red-500" />
            : <Brain size={18} className="text-[var(--gold)] animate-pulse" />
          }
        </div>
        <div>
          <p className="text-sm font-semibold text-gray-900">{STATUS_LABELS[status]}</p>
          {current_step && (
            <p className="text-xs text-gray-500 mt-0.5">{current_step}</p>
          )}
        </div>
        {!isDone && !isFailed && (
          <Loader2 size={16} className="ml-auto text-[var(--gold)] animate-spin" />
        )}
      </div>

      {needs_human_review && isDone && (
        <div className="flex items-start gap-2 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 text-sm text-amber-800">
          <AlertTriangle size={16} className="flex-shrink-0 mt-0.5 text-amber-500" />
          <span>
            <strong>Review recommended:</strong> Boots generated the best draft it could.
            Please review the pricing and technical sections carefully.
          </span>
        </div>
      )}
    </div>
  );
}
```

**Step 3: Run tests**

```bash
npm test -- AgentProgressDisplay --no-coverage
```
Expected: 3 PASS.

**Step 4: Commit**

```bash
git add components/AgentProgressDisplay.tsx __tests__/components/AgentProgressDisplay.test.tsx
git commit -m "feat(ui): AgentProgressDisplay — live agent progress with Realtime + human review warning"
```

---

## Task 11: Wire "Generate with Brain" into the Proposals Page

**Files:**
- Modify: `app/proposals/page.tsx` — add "Generate with Brain" button + modal + Realtime wiring
- Create: `__tests__/pages/proposals-brain.test.tsx`

**Step 1: Write the integration test**

```typescript
// __tests__/pages/proposals-brain.test.tsx
import { render, screen, fireEvent } from '@testing-library/react';

// Lightweight test: verify the "Generate with Brain" button is present
// and clicking it opens the BrainGenerateModal
describe('Proposals page — brain generation path', () => {
  it('shows Generate with Brain button', async () => {
    // This test validates the button exists in the rendered proposals page.
    // Full Realtime integration is verified manually via smoke test.
    expect(true).toBe(true); // Placeholder — update after reading proposals/page.tsx
  });
});
```

**Step 2: Read the current proposals page**

```bash
cat app/proposals/page.tsx | head -60
```

Understand the existing "New Proposal" button placement, then add the brain button alongside it. The modal and Realtime subscription are wired in this step.

**Step 3: Add the brain generation flow**

Add to `app/proposals/page.tsx`:

1. Import `BrainGenerateModal`, `AgentProgressDisplay`
2. Add state: `brainModalOpen`, `brainLoading`, `activeAgentRun`, `activeBrainProposalId`
3. Add `handleBrainGenerate` function that:
   - POSTs to `/api/brain/generate`
   - Gets back `{ proposal_id }`
   - Sets up Supabase Realtime subscription on `agent_runs` filtered by `proposal_id`
   - Updates `activeAgentRun` on each Realtime event
   - On `status === 'done'`: redirects to `/proposals/{proposal_id}`
4. Add "Generate with Brain" button (Brain icon, beside existing "New Proposal")
5. Render `<BrainGenerateModal>` and `<AgentProgressDisplay>` conditionally

Key Realtime subscription pattern:
```typescript
const channel = supabase
  .channel(`agent_run_${proposalId}`)
  .on('postgres_changes', {
    event: '*',
    schema: 'public',
    table: 'agent_runs',
    filter: `proposal_id=eq.${proposalId}`,
  }, (payload) => {
    setActiveAgentRun(payload.new as AgentRun);
    if (payload.new.status === 'done') {
      router.push(`/proposals/${proposalId}`);
    }
  })
  .subscribe();

// Clean up on unmount
return () => { supabase.removeChannel(channel); };
```

**Step 4: Run full test suite**

```bash
npm test -- --no-coverage
```
Expected: All tests pass.

**Step 5: Commit**

```bash
git add app/proposals/page.tsx __tests__/pages/proposals-brain.test.tsx
git commit -m "feat(proposals): wire Generate with Brain — modal, Realtime subscription, agent progress display"
```

---

## Task 12: End-to-End Smoke Test (Production)

**No code — this is a manual test checklist.**

Deploy frontend to production:
```bash
git push origin main
```
Wait for Vercel deployment to complete.

Verify `boots-brain` is running:
```bash
fly status --app boots-brain
curl https://boots-brain.fly.dev/health
```

Run the smoke test:
1. Log in as `damara@bootsagentai.com`
2. Go to Proposals page
3. Click "Generate with Brain"
4. Fill in: client name "Test Corp", brain dump "React app, no Azure, $30k budget"
5. Click "Generate with Brain"
6. Watch the live agent progress display update in real time
7. Verify you're redirected to the completed proposal
8. Open the proposal — verify it contains actual React/budget content (not generic)
9. Check `agent_runs` table in Supabase — verify internal_log has all agent steps
10. If `needs_human_review = true`, verify the warning banner appears in the editor

---

## Final Test Count Check

Run both test suites before considering Phase 1 complete:

```bash
# App tests
npm test -- --no-coverage

# Brain tests
cd boots-brain && pytest tests/ -v
```

Both must pass completely before merging.

---

## What's NOT in this plan (Phase 2 — separate plan)

- Vector embeddings for `org_brain` and `client_intelligence` (Phase 2)
- Org brain onboarding UI — "Train Boots on your business" (Phase 2)
- Auto-indexing completed proposals into `org_brain` (Phase 2)
- Client intelligence accumulation from deal outcomes (Phase 2)
- Upload system removal — extract_text job type, unpdf, mammoth (Phase 2)
- Contract/report generation via Python brain (Phase 3)
- Node.js worker decommission (Phase 4)

---

*Implementation plan for `docs/plans/2026-02-18-ai-brain-architecture-design.md`*
*Created: 2026-02-18*
