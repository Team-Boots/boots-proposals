# Retire Node Worker — Migrate to boots-brain Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Migrate contract generation and extract-text from the Node.js worker into boots-brain (Python), then delete the Node worker entirely.

**Architecture:** boots-brain already polls `proposals` for brain proposals. We add a second poll path that claims jobs from the `jobs` table (contracts + extract-text). Reports already call Claude inline in Vercel — no changes needed there. Frontend polling for contracts stays unchanged (still polls `/api/jobs/[id]`).

**Tech Stack:** Python 3.11, FastAPI, supabase-py, anthropic SDK, pytest. Node worker (`worker/`) deleted at end.

---

## Current State (read before starting)

| Job type | Current path | Move to |
|---|---|---|
| `generate_proposal` | jobs table → Node worker | Already replaced by brain |
| `generate_contract` | jobs table → Node worker | jobs table → boots-brain |
| `extract_text` | jobs table → Node worker | jobs table → boots-brain |
| report generation | Vercel API route (inline) | No change needed |

Key files:
- `boots-brain/main.py` — poll loop (currently proposals only)
- `boots-brain/db.py` — Supabase queries
- `worker/src/handlers/generate-contract.ts` — source logic to port
- `worker/src/handlers/extract-text.ts` — source logic to port
- `app/api/generate-contract/route.ts` — creates `generate_contract` job, unchanged

---

### Task 1: Add `claim_next_job()` to boots-brain db.py

**Files:**
- Modify: `boots-brain/db.py`
- Test: `boots-brain/tests/test_poll_loop.py`

**Step 1: Write the failing test**

Add to `boots-brain/tests/test_poll_loop.py`:

```python
def test_claim_next_job_returns_job(mock_db):
    """claim_next_job returns first row from RPC or None if empty."""
    mock_db.rpc.return_value.execute.return_value.data = [
        {"id": "job-1", "job_type": "generate_contract", "payload": {"notes": "test"}, "org_id": "org-1"}
    ]
    import asyncio
    from db import claim_next_job
    result = asyncio.get_event_loop().run_until_complete(claim_next_job(mock_db))
    assert result["id"] == "job-1"
    mock_db.rpc.assert_called_with("claim_next_job", {"p_job_types": ["generate_contract", "extract_text"]})

def test_claim_next_job_returns_none_when_empty(mock_db):
    mock_db.rpc.return_value.execute.return_value.data = []
    import asyncio
    from db import claim_next_job
    result = asyncio.get_event_loop().run_until_complete(claim_next_job(mock_db))
    assert result is None
```

**Step 2: Run to confirm failure**

```bash
cd boots-brain && python -m pytest tests/test_poll_loop.py::test_claim_next_job_returns_job -v
```
Expected: FAIL — `claim_next_job` not found in db.py

**Step 3: Add `claim_next_job` and `write_job_result` to db.py**

Append to `boots-brain/db.py`:

```python
async def claim_next_job(db: Client) -> Optional[dict]:
    """
    Atomically claim next queued contract/extract-text job.
    Reuses the existing claim_next_job() RPC — same FOR UPDATE SKIP LOCKED guarantee.
    """
    result = db.rpc("claim_next_job", {
        "p_job_types": ["generate_contract", "extract_text"]
    }).execute()
    if result.data:
        return result.data[0]
    return None


async def write_job_result(db: Client, job_id: str, result_data: dict,
                            input_tokens: int = 0, output_tokens: int = 0) -> None:
    """Write completed job result back to jobs table."""
    # Claude Sonnet 4.6 pricing: $3/MTok input, $15/MTok output
    cost_cents = int((input_tokens / 1_000_000 * 3 + output_tokens / 1_000_000 * 15) * 100)
    db.table("jobs").update({
        "status": "completed",
        "result": result_data,
        "input_tokens": input_tokens,
        "output_tokens": output_tokens,
        "actual_cost_cents": cost_cents,
    }).eq("id", job_id).execute()


async def write_job_error(db: Client, job_id: str, error_message: str) -> None:
    """Mark job as failed with error message."""
    db.table("jobs").update({
        "status": "failed",
        "error": error_message[:500],
    }).eq("id", job_id).execute()
```

**Step 4: Run tests**

```bash
cd boots-brain && python -m pytest tests/test_poll_loop.py -v
```
Expected: PASS

**Step 5: Commit**

```bash
git add boots-brain/db.py boots-brain/tests/test_poll_loop.py
git commit -m "feat(brain): add claim_next_job and write_job_result to db.py"
```

---

### Task 2: Add generate_contract handler to boots-brain

**Files:**
- Create: `boots-brain/handlers/__init__.py`
- Create: `boots-brain/handlers/generate_contract.py`
- Create: `boots-brain/tests/test_handlers.py`

**Step 1: Write the failing test**

Create `boots-brain/tests/test_handlers.py`:

```python
"""Tests for job handlers: generate_contract, extract_text."""
import pytest
from unittest.mock import patch, MagicMock


def test_generate_contract_returns_result():
    """generate_contract calls Claude and returns parsed JSON result."""
    mock_response = MagicMock()
    mock_response.content = [MagicMock(text='{"title": "Services Agreement", "project_name": "Test"}')]
    mock_response.usage.input_tokens = 100
    mock_response.usage.output_tokens = 200

    with patch("handlers.generate_contract.Anthropic") as mock_client:
        mock_client.return_value.messages.create.return_value = mock_response
        from handlers.generate_contract import handle_generate_contract
        job = {
            "id": "job-1",
            "payload": {"notes": "Build an AI chatbot for $20k", "org_branding": None},
        }
        result = handle_generate_contract(job)
        assert result["data"]["title"] == "Services Agreement"
        assert result["tokens"]["input"] == 100
        assert result["tokens"]["output"] == 200


def test_generate_contract_raises_on_missing_notes():
    """generate_contract raises ValueError when notes are missing."""
    from handlers.generate_contract import handle_generate_contract
    with pytest.raises(ValueError, match="notes"):
        handle_generate_contract({"id": "job-1", "payload": {}})


def test_generate_contract_uses_org_branding():
    """generate_contract includes org company name in prompt when branding present."""
    mock_response = MagicMock()
    mock_response.content = [MagicMock(text='{"title": "Acme Agreement"}')]
    mock_response.usage.input_tokens = 50
    mock_response.usage.output_tokens = 100

    with patch("handlers.generate_contract.Anthropic") as mock_client:
        mock_client.return_value.messages.create.return_value = mock_response
        from handlers.generate_contract import handle_generate_contract
        job = {
            "id": "job-2",
            "payload": {
                "notes": "Some project notes",
                "org_branding": {"companyName": "Acme Corp", "contract": {"governingState": "Texas"}},
            },
        }
        result = handle_generate_contract(job)
        # Verify Claude was called with Acme Corp in the system prompt
        call_kwargs = mock_client.return_value.messages.create.call_args[1]
        assert "Acme Corp" in call_kwargs["system"][0]["text"]
        assert "Texas" in call_kwargs["system"][0]["text"]
```

**Step 2: Run to confirm failure**

```bash
cd boots-brain && python -m pytest tests/test_handlers.py -v
```
Expected: FAIL — `handlers` module not found

**Step 3: Create handlers package**

```bash
mkdir -p boots-brain/handlers
touch boots-brain/handlers/__init__.py
```

Create `boots-brain/handlers/generate_contract.py`:

```python
"""
Contract generation handler — ported from worker/src/handlers/generate-contract.ts.
Single-pass Claude call; no multi-agent pipeline needed for contracts.
"""
import json
import re
from anthropic import Anthropic

DEFAULT_COMPANY_NAME = "Boots On The Ground AI"


def _build_system_prompt(org_branding: dict | None) -> str:
    company_name = (org_branding or {}).get("companyName") or DEFAULT_COMPANY_NAME
    contract = (org_branding or {}).get("contract") or {}
    revision_rounds = contract.get("revisionRounds", 2)
    governing_state = contract.get("governingState") or "Illinois"

    return f"""You are a contract writer for {company_name}. Given a scope of work document, an RFP, meeting notes, or any project description, generate a complete services agreement in JSON format.

Return a JSON object with these fields:

{{
  "title": "Services Agreement title",
  "project_name": "The project name",
  "client_name": "The client or organization name if mentioned",
  "scope_description": "A comprehensive description of the project scope and goals",
  "scope_deliverables": ["Deliverable 1", "Deliverable 2", "Deliverable 3"],
  "total_value": "$X,XXX",
  "timeline_days": "30",
  "payment_deposit": "50%",
  "payment_prototype": "25%",
  "payment_final": "25%",
  "ip_option": "A",
  "revision_rounds": {revision_rounds},
  "maintenance_tier": "none",
  "maintenance_rate": "",
  "governing_state": "{governing_state}",
  "notes": ""
}}

Guidelines:
- Extract all relevant project details from the input document
- Create 3-8 specific, actionable deliverables
- Infer a realistic total value based on scope complexity:
  - Small projects: $3K-8K / Medium: $10K-20K / Large: $25K-50K
- Estimate timeline in days based on scope
- IP Option A = full transfer to client, B = shared license, C = provider retains
- Default to IP Option A
- Set maintenance_tier to "basic" if project involves ongoing systems, "none" for one-time deliverables
- If client name isn't mentioned, leave client_name as empty string

Return ONLY valid JSON, no markdown fences or explanation."""


def _extract_json(text: str) -> dict:
    """Extract JSON from Claude response, stripping markdown fences if present."""
    text = text.strip()
    # Strip markdown fences
    text = re.sub(r'^```(?:json)?\s*', '', text)
    text = re.sub(r'\s*```$', '', text)
    return json.loads(text.strip())


def handle_generate_contract(job: dict) -> dict:
    """
    Process a generate_contract job.
    Returns: {"data": {...contract_json...}, "tokens": {"input": int, "output": int}}
    """
    payload = job.get("payload", {})
    notes = payload.get("notes")
    if not notes or not notes.strip():
        raise ValueError("notes are required in job payload")

    org_branding = payload.get("org_branding")
    client = Anthropic()

    message = client.messages.create(
        model="claude-sonnet-4-6",
        max_tokens=16384,
        system=[{
            "type": "text",
            "text": _build_system_prompt(org_branding),
            "cache_control": {"type": "ephemeral"},
        }],
        messages=[{
            "role": "user",
            "content": f"Generate a professional services agreement from these notes:\n\n{notes}",
        }],
    )

    result = _extract_json(message.content[0].text)
    return {
        "data": result,
        "tokens": {
            "input": message.usage.input_tokens,
            "output": message.usage.output_tokens,
        },
    }
```

**Step 4: Run tests**

```bash
cd boots-brain && python -m pytest tests/test_handlers.py -v
```
Expected: PASS (3 tests)

**Step 5: Commit**

```bash
git add boots-brain/handlers/ boots-brain/tests/test_handlers.py
git commit -m "feat(brain): add generate_contract handler (ported from Node worker)"
```

---

### Task 3: Add extract_text handler to boots-brain

**Files:**
- Create: `boots-brain/handlers/extract_text.py`
- Modify: `boots-brain/tests/test_handlers.py`

**Step 1: Check if extract_text jobs are actually created anywhere**

```bash
grep -r "extract_text\|extract-text" /Users/agentboots/AI/services/boots-proposal-system/app/api --include="*.ts" -l
```

Note: If no routes create extract_text jobs, this handler is dead code and can be skipped. Proceed only if grep finds results.

**Step 2: Write the failing tests**

Append to `boots-brain/tests/test_handlers.py`:

```python
def test_extract_text_raises_on_missing_storage_path():
    from handlers.extract_text import handle_extract_text
    mock_db = MagicMock()
    with pytest.raises(ValueError, match="storage_path"):
        handle_extract_text({"id": "j1", "payload": {"filename": "test.pdf"}}, mock_db)


def test_extract_text_raises_on_missing_filename():
    from handlers.extract_text import handle_extract_text
    mock_db = MagicMock()
    with pytest.raises(ValueError, match="filename"):
        handle_extract_text({"id": "j1", "payload": {"storage_path": "org/doc.pdf"}}, mock_db)


def test_extract_text_returns_text_for_txt_file():
    from handlers.extract_text import handle_extract_text
    mock_db = MagicMock()
    mock_db.storage.from_.return_value.download.return_value = (
        MagicMock(content=b"Hello world document text"), None
    )
    result = handle_extract_text(
        {"id": "j1", "payload": {"storage_path": "org/file.txt", "filename": "file.txt"}},
        mock_db,
    )
    assert "Hello world" in result["data"]["text"]
    assert result["data"]["filename"] == "file.txt"
```

**Step 3: Run to confirm failure**

```bash
cd boots-brain && python -m pytest tests/test_handlers.py::test_extract_text_raises_on_missing_storage_path -v
```
Expected: FAIL

**Step 4: Create extract_text handler**

Create `boots-brain/handlers/extract_text.py`:

```python
"""
Extract-text handler — ported from worker/src/handlers/extract-text.ts.
Downloads file from Supabase Storage, extracts text based on file type.
Supports: PDF (pypdf), DOCX (python-docx), TXT/MD (utf-8 decode).
"""
from supabase import Client

MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024  # 10 MB


def handle_extract_text(job: dict, db: Client) -> dict:
    """
    Process an extract_text job.
    Returns: {"data": {"text": str, "filename": str, "storage_path": str}}
    """
    payload = job.get("payload", {})
    storage_path = payload.get("storage_path")
    filename = payload.get("filename")

    if not storage_path:
        raise ValueError("storage_path is required in job payload")
    if not filename:
        raise ValueError("filename is required in job payload")

    # Download from Supabase Storage
    file_data, error = db.storage.from_("documents").download(storage_path)
    if error or not file_data:
        raise RuntimeError(f"Failed to download file: {error}")

    content = file_data.content if hasattr(file_data, 'content') else bytes(file_data)

    if len(content) > MAX_FILE_SIZE_BYTES:
        mb = len(content) / 1024 / 1024
        raise RuntimeError(f"File too large ({mb:.1f} MB). Maximum is 10 MB.")

    name = filename.lower()
    text = ""

    if name.endswith(".pdf"):
        import io
        from pypdf import PdfReader
        reader = PdfReader(io.BytesIO(content))
        text = "\n".join(page.extract_text() or "" for page in reader.pages)
    elif name.endswith(".docx"):
        import io
        from docx import Document
        doc = Document(io.BytesIO(content))
        text = "\n".join(para.text for para in doc.paragraphs)
    elif name.endswith(".doc"):
        raise RuntimeError("Legacy .doc files are not supported. Convert to .docx or .pdf first.")
    else:
        # TXT, MD, or any text file
        text = content.decode("utf-8", errors="replace")

    if not text.strip():
        raise RuntimeError("No text content found in file")

    return {
        "data": {
            "text": text.strip(),
            "filename": filename,
            "storage_path": storage_path,
        }
    }
```

**Step 5: Add pypdf and python-docx to requirements.txt**

Open `boots-brain/requirements.txt` and add:
```
pypdf>=4.0.0
python-docx>=1.1.0
```

**Step 6: Run tests**

```bash
cd boots-brain && pip install pypdf python-docx && python -m pytest tests/test_handlers.py -v
```
Expected: All tests PASS

**Step 7: Commit**

```bash
git add boots-brain/handlers/extract_text.py boots-brain/tests/test_handlers.py boots-brain/requirements.txt
git commit -m "feat(brain): add extract_text handler (ported from Node worker)"
```

---

### Task 4: Wire both job types into brain's main poll loop

**Files:**
- Modify: `boots-brain/main.py`
- Test: `boots-brain/tests/test_poll_loop.py`

**Step 1: Write the failing test**

Add to `boots-brain/tests/test_poll_loop.py`:

```python
@pytest.mark.asyncio
async def test_poll_loop_handles_generate_contract_job(mock_db):
    """Poll loop dispatches generate_contract jobs to the correct handler."""
    contract_job = {
        "id": "job-c1",
        "job_type": "generate_contract",
        "org_id": "org-1",
        "payload": {"notes": "Build AI chatbot", "org_branding": None},
    }
    mock_db.rpc.side_effect = [
        MagicMock(execute=lambda: MagicMock(data=[])),   # no brain proposal
        MagicMock(execute=lambda: MagicMock(data=[contract_job])),  # one contract job
        MagicMock(execute=lambda: MagicMock(data=[])),   # then empty
    ]
    with patch("main.handle_generate_contract") as mock_handler, \
         patch("main.write_job_result") as mock_write:
        mock_handler.return_value = {"data": {"title": "Agreement"}, "tokens": {"input": 10, "output": 20}}
        # run one tick
        await process_one_tick(mock_db)
        mock_handler.assert_called_once_with(contract_job)
        mock_write.assert_called_once()
```

**Step 2: Run to confirm failure**

```bash
cd boots-brain && python -m pytest tests/test_poll_loop.py::test_poll_loop_handles_generate_contract_job -v
```

**Step 3: Update main.py to handle job types**

Replace `boots-brain/main.py` with:

```python
"""FastAPI app and main polling loop for boots-brain."""
import asyncio
import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI
from config import settings
from db import (
    get_supabase, claim_next_proposal, update_agent_run,
    claim_next_job, write_job_result, write_job_error,
)
from agents.orchestrator import run_agent_pipeline
from handlers.generate_contract import handle_generate_contract
from handlers.extract_text import handle_extract_text

logging.basicConfig(level=settings.log_level)
logger = logging.getLogger("boots-brain")

db = get_supabase()
_running = True


async def process_one_tick(db):
    """Process one proposal OR one job — proposals take priority."""
    # Priority 1: brain proposals
    proposal = await claim_next_proposal(db)
    if proposal:
        logger.info(f"Claimed proposal {proposal['id']}")
        try:
            await run_agent_pipeline(db, proposal)
        except Exception as e:
            logger.error(f"Agent pipeline failed for {proposal['id']}: {e}")
            db.table("proposals").update({"brain_status": "failed"}).eq("id", proposal["id"]).execute()
            await update_agent_run(db, proposal["id"], proposal["org_id"],
                                   "failed", f"Error: {str(e)[:200]}")
        return

    # Priority 2: contract / extract-text jobs
    job = await claim_next_job(db)
    if job:
        job_id = job["id"]
        job_type = job["job_type"]
        logger.info(f"Claimed job {job_id} type={job_type}")
        try:
            if job_type == "generate_contract":
                result = handle_generate_contract(job)
            elif job_type == "extract_text":
                result = handle_extract_text(job, db)
            else:
                raise ValueError(f"Unknown job type: {job_type}")

            await write_job_result(
                db, job_id, result["data"],
                input_tokens=result.get("tokens", {}).get("input", 0),
                output_tokens=result.get("tokens", {}).get("output", 0),
            )
            logger.info(f"Job {job_id} completed")
        except Exception as e:
            logger.error(f"Job {job_id} failed: {e}")
            await write_job_error(db, job_id, str(e))


async def poll_loop():
    """Main loop: poll for queued work (proposals then jobs)."""
    logger.info("boots-brain poll loop started")
    while _running:
        try:
            await process_one_tick(db)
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

**Step 4: Run all brain tests**

```bash
cd boots-brain && python -m pytest tests/ -v
```
Expected: All 15+ tests PASS

**Step 5: Commit**

```bash
git add boots-brain/main.py
git commit -m "feat(brain): wire generate_contract and extract_text into poll loop"
```

---

### Task 5: Deploy boots-brain and verify

**Step 1: Build and deploy**

```bash
cd boots-brain && fly deploy
```

**Step 2: Smoke test health endpoint**

```bash
curl https://boots-brain.fly.dev/health
```
Expected: `{"status": "ok", "service": "boots-brain"}`

**Step 3: Check logs for errors**

```bash
fly logs -a boots-brain
```
Expected: "boots-brain poll loop started" with no errors

**Step 4: Commit deploy confirmation note**

```bash
git commit --allow-empty -m "chore: boots-brain deployed with contract+extract handlers"
```

---

### Task 6: Delete the Node worker

**Step 1: Stop the Fly.io worker app**

```bash
fly apps destroy boots-proposal-worker
```
Type the app name to confirm when prompted.

**Step 2: Delete worker directory**

```bash
rm -rf /Users/agentboots/AI/services/boots-proposal-system/worker
```

**Step 3: Verify no remaining references to the worker**

```bash
grep -r "boots-proposal-worker\|worker/src\|generate-proposal/route" \
  /Users/agentboots/AI/services/boots-proposal-system/app \
  /Users/agentboots/AI/services/boots-proposal-system/lib \
  --include="*.ts" -l
```

If any files still reference the old generate-proposal route (wizard path), note them — those routes may need updating to use `/api/brain/generate` instead.

**Step 4: Commit**

```bash
git add -A
git commit -m "chore: delete Node worker — all AI generation now in boots-brain"
```

---

### Task 7: Run full test suite and update MEMORY.md

**Step 1: Run app tests**

```bash
cd /Users/agentboots/AI/services/boots-proposal-system && npm test
```
Expected: All pass (2 known pricing failures acceptable)

**Step 2: Run brain tests**

```bash
cd boots-brain && python -m pytest tests/ -v
```
Expected: All pass

**Step 3: Update MEMORY.md**

Add to Phase History in MEMORY.md:
- Worker Retirement: contracts/extract-text moved into boots-brain, Node worker deleted. boots-brain is now the sole AI execution service. One Fly.io app, one deploy token, one CI job.

**Step 4: Final commit**

```bash
git add -A
git commit -m "docs: update memory — Node worker retired, boots-brain is sole AI executor"
git push origin main
```
