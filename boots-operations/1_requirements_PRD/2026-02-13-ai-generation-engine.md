# AI Generation Engine — Product Requirements Document

> **Document:** AI_ENGINE_PRD.md
> **System:** Boots Proposal System
> **Created:** February 13, 2026
> **Status:** Living document — reflects current production state
> **Related:** `ARCHITECTURE.md` (system overview), `BUG_TRACKER.md` (known issues), `PHASE4_PRD.md` (Phase 4 features)

---

## 1. System Overview

The AI Generation Engine is the core of the Boots Proposal System. It transforms user input (meeting notes, PDFs, READMEs, scope descriptions) into structured business documents (proposals, contracts) using Anthropic's Claude API.

### Three-Plane Architecture

```
BROWSER                    VERCEL (iad1)                SUPABASE (us-east-1)         FLY.IO (ord)
───────                    ─────────────                ────────────────────         ────────────
User clicks Generate  →   API route creates job    →   jobs table (queued)     ←   Worker polls every 2s
                           Returns { id, status }       FOR UPDATE SKIP LOCKED      Claims job → running
Frontend polls         →   GET /api/jobs/{id}       ←   status/result/error     ←   Handler calls Claude
every 1.5s                                                                          Writes result → completed
Displays result        ←   Returns completed job
```

| Plane | Technology | Location | Role |
|-------|-----------|----------|------|
| **Control** | Next.js 16 on Vercel | iad1, Virginia | Auth, validation, job creation, polling endpoint |
| **Data** | Supabase PostgreSQL | us-east-1, Virginia | Jobs table, RLS, `claim_next_job()` RPC, kill switches |
| **Execution** | Node.js Docker on Fly.io | ord, Chicago | Job processing, Claude API calls, text extraction |

### Why Async Jobs?

Vercel Hobby plan has a hard 10-second function timeout. AI generation takes 15-90 seconds. The async job pattern decouples the request from processing:

1. Vercel API route inserts a job row and returns immediately (~200ms)
2. Fly.io worker picks up the job and processes it (up to 120s)
3. Frontend polls for completion

This was the single biggest architectural decision in Phase 2 (see BUG-006 history in `BUG_TRACKER.md`).

---

## 2. Job Lifecycle

### Status Flow

```
queued  →  running  →  completed
                   →  failed
                   →  cancelled (kill switch or user action)
```

### Claiming (Worker Side)

The `claim_next_job()` RPC is the concurrency-safe mechanism for job dispatch:

```sql
SELECT id INTO v_job_id FROM jobs
WHERE status = 'queued' AND job_type = ANY(p_job_types)
ORDER BY created_at ASC
LIMIT 1
FOR UPDATE SKIP LOCKED;
```

- **FOR UPDATE**: Row-level lock prevents other workers from claiming same job
- **SKIP LOCKED**: If row is locked, skip it and try next (no blocking)
- **ORDER BY created_at ASC**: FIFO fairness
- **SECURITY DEFINER**: Runs with service role, bypasses RLS

### 3-Level Kill Switch

Checked before every job is processed (`worker/src/kill-switch.ts`):

| Level | Source | Scope | Use Case |
|-------|--------|-------|----------|
| **Global** | `system_settings` WHERE key = `'ai_kill_switch'` | All orgs, all jobs | System-wide AI shutdown |
| **Org** | `organizations.ai_enabled = false` | Single org | Billing suspension, abuse |
| **Job** | `jobs.status = 'cancelled'` | Single job | User cancellation |

If any level is active, the job is marked `cancelled` and skipped.

### Frontend Polling

```typescript
// lib/jobs.ts — 25 lines
pollJobUntilDone(jobId, intervalMs = 1500, maxMs = 120000)
```

- Polls `GET /api/jobs/{jobId}` every 1.5 seconds
- Returns on `completed`, `failed`, or `cancelled`
- Times out after 120 seconds
- No exponential backoff, no jitter

---

## 3. Job Types

| Job Type | Handler | Lines | AI? | Purpose |
|----------|---------|-------|-----|---------|
| `generate_proposal` | `worker/src/handlers/generate-proposal.ts` | 287 | Yes | Notes/files → structured proposal JSON |
| `generate_contract` | `worker/src/handlers/generate-contract.ts` | 133 | Yes | Scope notes → contract fields JSON |
| `extract_text` | `worker/src/handlers/extract-text.ts` | 60 | No | PDF/DOCX → plain text (zero tokens) |
| `parse_readme` | `worker/src/handlers/parse-readme.ts` | 167 | Yes | README markdown → structured proposal JSON |

### Adding a New Job Type (3-Step Checklist)

1. **Database**: ALTER the `jobs_job_type_check` CHECK constraint to include new type
2. **Database**: UPDATE `claim_next_job()` RPC default `p_job_types` array
3. **Worker**: Add case to `index.ts` switch + create handler file + update `Job` type union in `jobs.ts`

Always query actual DB schema (`pg_constraint`, `pg_proc`) before modifying — never assume from code alone.

---

## 4. Dynamic Prompt Engine

**File**: `worker/src/handlers/generate-proposal.ts`, function `buildDynamicSystemPrompt()` (lines 74-223)

This is the most complex and important function in the system. It constructs the system prompt sent to Claude based on project type and org branding.

### Section Routing by Project Type

| Project Type | Sections Included | Sections Excluded |
|-------------|-------------------|-------------------|
| `web_app`, `mobile_app`, `ai_automation`, `other` | All 10 | None |
| `marketing` | 8 | Architecture, Tech Stack |
| `consulting` | 8 | Architecture, Tech Stack |
| `design` | 9 (Architecture renamed to Design System) | Tech Stack |

### 10 Proposal Sections

1. Cover (project name, client, date, subtitle)
2. Executive Summary (overview paragraphs + feature cards)
3. Problem Statement (title + paragraphs)
4. Features (intro + items with icons)
5. Architecture (intro + rows + note) — *conditional*
6. Tech Stack (items) — *conditional*
7. Timeline (phases with duration/tasks/deliverables)
8. Pricing (rows + total + notes)
9. About Us (paragraphs + stats)
10. Next Steps (steps + footer CTA)

### Branding Injection

The prompt engine resolves branding values with fallback to defaults:

```typescript
interface PromptContext {
  branding: OrgBranding | null;  // From organizations.branding JSONB
  projectType: string | null;     // From wizard or editor selection
}
```

**Branding fields used in proposal generation:**
- `companyName` → injected into "You are a proposal writer for [NAME]"
- `proposal.aboutParagraphs` → About Us section content
- `proposal.aboutStats` → Stats cards (number + label)
- `proposal.nextStepsFooter` → CTA footer HTML

**Branding fields used in contract generation:**
- `companyName` → provider name in contract
- `contract.governingState` → default: "Illinois"
- `contract.revisionRounds` → default: 2

**NOT injected** (exists in branding schema but unused):
- `primaryColor`, `secondaryColor` — not in any prompt
- `tagline`, `location` — not in proposal prompt
- Full branding ignored by `parse_readme` handler entirely

### Pricing Guidelines (in system prompt)

| Size | generate-proposal | parse-readme |
|------|------------------|--------------|
| Small | $3K-8K | $5K-10K |
| Medium | $10K-20K | $15K-25K |
| Large | $25K-50K | $25K-40K |

Note: These ranges are inconsistent between handlers.

### Claude API Call

```typescript
client.messages.create({
  model: 'claude-sonnet-4-5',
  max_tokens: 16384,
  messages: [{ role: 'user', content: `Generate a professional project proposal from these notes:\n\n${notes}` }],
  system: [{
    type: 'text',
    text: buildDynamicSystemPrompt(promptContext),
    cache_control: { type: 'ephemeral' },  // Prompt caching
  }],
})
```

- **Model**: `claude-sonnet-4-5` (hardcoded in both handlers)
- **Max tokens**: 16,384 (hardcoded)
- **Prompt caching**: `ephemeral` cache control reduces cost on repeated prompts
- **No streaming**: Waits for full response

### JSON Response Parsing

**File**: `worker/src/utils/extract-json.ts` (65 lines)

3-stage repair pipeline for Claude's JSON output:

1. **Extract**: Strip markdown fences, find `{...}` pattern
2. **Repair trailing commas**: Remove `,` before `}` or `]`
3. **Close truncated output**: If Claude hit `max_tokens`, count unmatched brackets and append closers

If all 3 stages fail, throws `"Failed to extract valid JSON from AI response"`.

---

## 5. Frontend Generation Paths

### Proposal Generation (4 paths)

**Path 1: Meeting Notes** (ProposalEditor.tsx)
- User types/pastes notes → clicks "Generate Proposal"
- `POST /api/generate-proposal` with `{ notes, project_type }`
- Polls `pollJobUntilDone()` → merges result into editor

**Path 2: PDF/DOCX Upload** (ProposalEditor.tsx)
- User drops file → uploads to Supabase Storage (`documents` bucket)
- Creates `extract_text` job → polls for extracted text
- Auto-triggers `generate_proposal` job with extracted text as notes
- Two sequential jobs: extract → generate

**Path 3: README Paste** (ProposalEditor.tsx)
- User pastes README markdown → clicks "Parse & Generate"
- `POST /api/parse-readme` with `{ readme }`
- Creates `parse_readme` job → polls for structured proposal

**Path 4: ProposalWizard** (ProposalWizard.tsx)
- 5-step wizard: Project Type → Client → Description → Budget/Timeline → Review
- `compileNotes()` builds structured text from wizard answers
- Calls same `generate_proposal` path as Path 1

### Contract Generation (2 paths)

**Path 5: Scope Notes** (ContractEditor.tsx)
- User types scope description → clicks "Generate Contract"
- `POST /api/generate-contract` with `{ notes }`
- Creates `generate_contract` job → polls for result

**Path 6: File Upload** (ContractEditor.tsx)
- User drops PDF/DOCX → sent as FormData to API route
- **Server-side extraction** in Vercel route (not a separate job)
- Creates `generate_contract` job with extracted text
- Single job (extraction inline, not separate)

### Report Generation (NOT job-based)

**Path 7: Report Sections** (ReportEditor.tsx)
- Protocol parse, single section, and "generate all" are **synchronous inline Claude calls**
- Runs directly in Vercel API route `POST /api/reports/{id}/generate`
- No job created, no worker involved, no polling
- Risk: Can timeout on Vercel (10s Hobby, 60s Pro)

---

## 6. Database Schema

### Jobs Table (Migration 007)

```sql
CREATE TABLE jobs (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id         uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  created_by     uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  job_type       text NOT NULL,     -- CHECK constraint
  status         text NOT NULL DEFAULT 'queued',
  payload        jsonb NOT NULL,    -- Input data
  result         jsonb,             -- AI output (null until completed)
  error          text,              -- Sanitized error message
  estimated_tokens   integer,       -- Pre-calculation (not used)
  actual_tokens      integer,       -- From Claude response (writeResult accepts but handlers don't pass)
  estimated_cost_cents integer,     -- Pre-calculation (not used)
  actual_cost_cents   integer,      -- Not populated
  claimed_at     timestamptz,       -- Set when worker claims
  completed_at   timestamptz,       -- Set on completed/failed/cancelled
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now()
);
```

**Constraints:**
- `CHECK (job_type IN ('generate_proposal','parse_readme','extract_text','generate_contract'))`
- `CHECK (status IN ('queued','running','completed','failed','cancelled'))`

**Indexes:**
- `idx_jobs_status_created ON jobs (status, created_at ASC) WHERE status = 'queued'` — worker polling
- `idx_jobs_org_id ON jobs (org_id)` — org-scoped queries

**RLS Policies:**
- INSERT: authenticated users for their `active_org_id()`
- SELECT: authenticated users for their `active_org_id()`
- UPDATE: only `status = 'cancelled'` (job cancellation)
- Service role (worker) bypasses all RLS

### Cost Tracking Gap

`writeResult()` in `worker/src/jobs.ts` **does** accept a `tokens` parameter:

```typescript
export async function writeResult(
  jobId: string,
  result: Record<string, unknown>,
  tokens?: { input: number; output: number }  // ← exists but never called with tokens
)
```

However, no handler currently passes tokens. The data is available from `message.usage.input_tokens` and `message.usage.output_tokens` in every handler — it's logged but not passed to `writeResult()`.

**Fix estimate**: ~5 lines per handler to wire tokens through.

---

## 7. Error Handling Pipeline

### Worker Error Flow

```
Handler throws  →  index.ts catch block  →  Sentry.captureException()  →  writeError(jobId, err)
                                                                             ↓
                                                                    sanitizeErrorForUser(raw)
                                                                             ↓
                                                                    UPDATE jobs SET status='failed', error=sanitized
```

### Error Sanitization Rules (worker/src/jobs.ts)

| Raw Error Pattern | User-Facing Message |
|-------------------|---------------------|
| `"type":"error"` (API JSON) | "AI service temporarily unavailable" |
| `^\d{3}\s` (HTTP status prefix) | "Generation failed" |
| credit/billing/insufficient | "AI service temporarily unavailable" |
| rate_limit/too many requests | "Service is busy" |
| overloaded/capacity | "AI service is under heavy load" |
| authentication/api_key | "AI service configuration error" |
| timeout/timed out | "Request timed out" |
| connection/econnrefused | "Could not reach AI service" |
| Everything else | "Generation failed" |

### Frontend Error Display

- Polling detects `status === 'failed'` → reads `job.error` → shows toast notification
- 401 from polling endpoint → "Session expired. Please refresh and log in again." (BUG-007)
- Polling timeout (120s) → "Job timed out"

---

## 8. Worker Infrastructure

### Deployment

| Setting | Value |
|---------|-------|
| **Platform** | Fly.io |
| **App name** | `boots-proposal-worker` |
| **Region** | `ord` (Chicago) |
| **Memory** | 256MB shared CPU |
| **CPUs** | 1 shared |
| **Image** | Docker (Node.js) |

### Configuration (fly.toml + env)

| Variable | Default | Source |
|----------|---------|--------|
| `POLL_INTERVAL_MS` | 2000 | fly.toml `[env]` |
| `MAX_JOB_DURATION_MS` | 120000 | fly.toml `[env]` (not enforced) |
| `SUPABASE_URL` | — | `fly secrets set` |
| `SUPABASE_SERVICE_ROLE_KEY` | — | `fly secrets set` |
| `ANTHROPIC_API_KEY` | — | `fly secrets set` |

### Lifecycle

- **Startup**: `initSentry()` → config validation → enter poll loop
- **Poll loop**: `claimNextJob()` → if null, sleep 2s → if job, route to handler → write result/error
- **Shutdown**: SIGTERM/SIGINT → set `shuttingDown = true` → loop exits after current job completes
- **Crash**: `main().catch()` → Sentry flush → `process.exit(1)`

### Single-Threaded Design

The worker processes one job at a time. No parallel execution. This is intentional:
- Simplicity: no concurrency bugs
- Cost: 256MB RAM can't support multiple Claude calls
- Scale path: add more workers, not threads (each calls `SKIP LOCKED`)

---

## 9. Current Gaps & Known Issues

### Critical (Blocks Users)

| Issue | Impact | Reference |
|-------|--------|-----------|
| **No retry logic** | Failed jobs stay failed forever. User must manually retry. Transient Claude errors (rate limits, timeouts) waste user time. | — |
| **No cost tracking** | `actual_tokens` and `actual_cost_cents` fields exist but never populated. Cannot bill by usage, cannot show usage dashboard, cannot enforce cost-based limits. | — |
| **Session expiration** | Supabase auth session expires during 120s polling window. Frontend loses session, shows "Session Expired." All generation appears broken. | BUG-007 |
| **No timeout enforcement** | `MAX_JOB_DURATION_MS` is configured but never checked. Worker can hang indefinitely if Claude doesn't respond. | — |

### Incomplete (Degrades Experience)

| Issue | Impact |
|-------|--------|
| `parse_readme` ignores org branding | README-based proposals always use hardcoded Boots AI defaults |
| Pricing ranges inconsistent | generate-proposal: $3K-50K, parse-readme: $5K-40K for same project sizes |
| Hardcoded defaults in 2 handlers | Changing company defaults requires code changes in 2 files + redeploy |
| Colors not injected | `primaryColor`/`secondaryColor` exist in branding schema but never used in prompts |
| Report gen not job-based | Runs inline in Vercel route — can timeout on Hobby plan |

### Missing (Future Requirements)

| Feature | Complexity | Priority |
|---------|-----------|----------|
| Job retry with backoff | Medium — add `retry_count`, `max_retries`, exponential delay | High |
| Wire cost tracking | Low — ~5 lines per handler | High |
| Move worker to `iad` | Low — change `primary_region` in fly.toml | Medium |
| Streaming responses | High — requires WebSocket/SSE, new polling pattern | Low (post-PMF) |
| Job priority queue | Medium — add priority column, adjust `claim_next_job()` | Low |
| Usage dashboard | Medium — aggregate jobs table by org, display costs | Medium |
| Audit logging | Medium — log all AI operations with user/org context | Low (pre-enterprise) |

---

## 10. Key Metrics (Current State)

| Metric | Value |
|--------|-------|
| Total worker code | ~1,067 lines across all files |
| Largest handler | generate-proposal.ts (287 lines) |
| Job types | 4 |
| Frontend generation paths | 7 (4 proposal, 2 contract, 1 report inline) |
| Claude model | claude-sonnet-4-5 (hardcoded) |
| Max tokens per request | 16,384 (hardcoded) |
| Poll interval (worker) | 2,000ms |
| Poll interval (frontend) | 1,500ms |
| Job timeout (frontend) | 120,000ms (2 minutes) |
| Job timeout (worker) | Not enforced |
| Kill switch levels | 3 (global, org, job) |
| Retry logic | None |
| Cost tracking | Logged to stdout, not saved to DB |
| Prompt caching | Yes (ephemeral, per-request) |

---

## 11. File Inventory

### Worker (Execution Plane)

| File | Lines | Purpose |
|------|-------|---------|
| `worker/src/index.ts` | 92 | Poll loop, handler dispatch, graceful shutdown |
| `worker/src/config.ts` | 26 | Zod-validated environment config |
| `worker/src/jobs.ts` | 123 | DB operations: claim, read, writeResult, writeError, markCancelled |
| `worker/src/kill-switch.ts` | 54 | 3-level kill switch checks |
| `worker/src/db.ts` | ~15 | Supabase service-role client singleton |
| `worker/src/logger.ts` | ~30 | Structured logging with job context |
| `worker/src/sentry.ts` | ~20 | Sentry initialization |
| `worker/src/handlers/generate-proposal.ts` | 287 | Dynamic prompt engine + Claude API for proposals |
| `worker/src/handlers/generate-contract.ts` | 133 | Claude API for contracts with branding |
| `worker/src/handlers/extract-text.ts` | 60 | PDF/DOCX text extraction (unpdf, mammoth) |
| `worker/src/handlers/parse-readme.ts` | 167 | Claude API for README-to-proposal conversion |
| `worker/src/utils/extract-json.ts` | 65 | JSON extraction + 3-stage repair |
| `worker/fly.toml` | 14 | Fly.io deployment config |

### API Routes (Control Plane)

| File | Purpose |
|------|---------|
| `app/api/generate-proposal/route.ts` | Auth → limit check → kill switch → create job |
| `app/api/generate-contract/route.ts` | Auth → limit check → file extraction → create job |
| `app/api/jobs/route.ts` | Generic job creation endpoint |
| `app/api/jobs/[id]/route.ts` | Job status polling (GET) |
| `app/api/extract-text/route.ts` | Text extraction job creation |
| `app/api/parse-readme/route.ts` | README parse job creation |
| `app/api/reports/[id]/generate/route.ts` | Report generation (inline Claude, NOT job-based) |

### Frontend (UI)

| File | Purpose |
|------|---------|
| `lib/jobs.ts` | `pollJobUntilDone()` utility (25 lines) |
| `components/ProposalEditor.tsx` | 4 generation paths: notes, PDF, README, wizard |
| `components/ProposalWizard.tsx` | 5-step guided input → compiles notes |
| `components/ContractEditor.tsx` | 2 generation paths: notes, file upload |
| `components/ReportEditor.tsx` | Protocol parse, section gen, generate all (inline) |

### Database (Data Plane)

| Migration | Purpose |
|-----------|---------|
| `007_jobs_and_kill_switches.sql` | Jobs table, system_settings, claim_next_job(), RLS |
| `009_add_extract_text_job_type.sql` | Add extract_text to CHECK + RPC |
| `010_add_generate_contract_job_type.sql` | Add generate_contract to CHECK + RPC |

---

## 12. Phase 5 Roadmap

From user production testing and architecture review, these are the planned improvements:

1. **Job retry logic** — exponential backoff with `max_retries` column
2. **Wire cost tracking** — pass `message.usage` tokens to `writeResult()` in all handlers
3. **Move worker to `iad`** — reduce latency by matching Supabase/Vercel region
4. **Fix BUG-007** — session refresh/extend during polling window
5. **Migrate report generation to jobs** — prevent Vercel timeout on report sections
6. **Consolidate branding defaults** — single source, shared by all handlers
7. **Normalize pricing ranges** — consistent across all prompt templates

See `BUG_TRACKER.md` for full bug list and verification checklists.
