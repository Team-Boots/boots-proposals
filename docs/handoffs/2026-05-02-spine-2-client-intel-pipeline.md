# Handoff — Spine-2: client_intel_runs Pipeline (architectural reframe)

**Date:** 2026-05-02
**Author:** Claude (handoff for fresh session)

---

## The reframe decision

The previous Spine-2 plan was to extend `agent_runs` with `client_id` (making `proposal_id` nullable).

**That plan is cancelled.** Damara's call, 2026-05-02:

> `agent_runs` was built for the proposal generation pipeline (Researcher → Strategist → Writer → Reviewer). Client intelligence has a fundamentally different flow — multi-source collection, per-finding HITL approval, structured memory writes — and should have its own tracking table.

**`agent_runs` is now frozen as proposal-only for the entire remaining spine sequence.** Do not add `client_id`. Do not make `proposal_id` nullable. Do not alter this table for client intel purposes.

---

## New Spine-2 scope

| Area | Work |
|---|---|
| **Migration** | 4 new tables: `client_intel_runs`, `client_intel_sources`, `client_intel_findings`, `client_memory` |
| **Worker** | New job handlers in Node.js `worker/src/handlers/` following `generate_proposal` pattern |
| **API** | 5 new endpoints under `/api/client-intel/` |
| **UI** | Re-enable "Create with Boots" in `ClientAddMenu`; add "Refresh research" to `ClientIntelSection`; HITL findings panel in `ClientDetailPanel` |

`proposal_context_snapshots` is **out of scope for Spine-2** — deferred to Spine-4/5.

---

## Existing tables — how they fit (critical context)

These tables already exist and must be accounted for in every data model decision:

### `prospect_intelligence`
Pre-client-row research cache. No `clients` FK. Matched by prospect name. `boots-brain` writes here when researching a URL before a client row is created. `ClientIntelSection` uses it as a fallback when no `client_intelligence` row exists.

**Role in new system:** Becomes an input source. When a `client_intel_run` starts for a client that already has a matching `prospect_intelligence` row, that row is ingested as a `client_intel_source` entry (source_type = `"prospect_research"`). It is not deleted or replaced — it continues to serve as a fallback read in `ClientIntelSection` until the new pipeline is fully wired.

### `client_intelligence`
Post-client-creation aggregated dossier. Has `client_id` FK. Stores `psychographics` (free-form JSONB key:value) and `deal_history` (JSONB array). `boots-brain` merges into this row after each proposal run.

**Role in new system — resolved 2026-05-02:** `client_memory` is the approved truth layer (Option A confirmed). Approved `client_intel_findings` write to `client_memory` (new structured table). `ClientIntelSection` data source changes from `client_intelligence.psychographics` → `client_memory` entries. `client_intelligence` keeps `deal_history` (boots-brain still writes this after proposal runs) but psychographics drift to `client_memory` over time. See `docs/architecture/boots-client-memory-prd.md` for the full `client_memory` schema and principles.

---

## New table schemas

Show Damara this SQL for approval BEFORE writing it to `supabase/migrations/`.

```sql
-- Tracks each intel-gathering process
create table client_intel_runs (
  id uuid primary key default uuid_generate_v4(),
  org_id uuid not null references organizations(id) on delete cascade,
  client_id uuid references clients(id) on delete cascade,
  proposal_id uuid references proposals(id) on delete set null,
  status text not null default 'pending',
  source_mode text not null,
  confidence numeric default 0,
  requires_approval boolean not null default true,
  approved_at timestamptz,
  approved_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Stores each raw source fed into a run
create table client_intel_sources (
  id uuid primary key default uuid_generate_v4(),
  intel_run_id uuid not null references client_intel_runs(id) on delete cascade,
  source_type text not null,
  source_url text,
  source_title text,
  raw_text text,
  trust_level text not null default 'medium',
  fetched_at timestamptz default now()
);

-- Stores extracted findings before approval (per-finding HITL)
create table client_intel_findings (
  id uuid primary key default uuid_generate_v4(),
  intel_run_id uuid not null references client_intel_runs(id) on delete cascade,
  category text not null,
  finding text not null,
  evidence text,
  confidence numeric default 0,
  is_inferred boolean not null default false,
  approved_at timestamptz,
  approved_by uuid references auth.users(id),
  rejected_at timestamptz,
  created_at timestamptz not null default now()
);

-- Approved persistent client memory (only approved findings land here)
create table client_memory (
  id uuid primary key default uuid_generate_v4(),
  org_id uuid not null references organizations(id) on delete cascade,
  client_id uuid not null references clients(id) on delete cascade,
  memory_type text not null,
  label text not null,
  value jsonb not null,
  source_intel_finding_id uuid references client_intel_findings(id) on delete set null,
  approved_at timestamptz not null,
  approved_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);
```

**RLS requirements (to be added in the same migration):**
- All four tables need `SELECT` policy: `org_id = active_org_id()`
- `client_intel_runs`: `INSERT` policy: `org_id = active_org_id()`
- `client_intel_findings`: `UPDATE` policy for approve/reject: `org_id = active_org_id()` (via join on intel_run)
- `client_memory`: `INSERT` only via server-side (no direct client insert)

**Migration filename format:** `YYYYMMDDHHMMSS_add_client_intel_tables.sql`
Check `supabase/migrations/` for the latest timestamp before naming yours.

### Source types TypeScript reference
```typescript
type ClientIntelSourceType =
  | "meeting_notes"
  | "uploaded_doc"
  | "website"
  | "linkedin"
  | "google_business"
  | "crm"
  | "manual_entry"
  | "past_proposal"
  | "prospect_research"; // ingested from existing prospect_intelligence row
```

### Finding categories TypeScript reference
```typescript
type ClientIntelCategory =
  | "company_profile"
  | "pain_signal"
  | "voice"
  | "buying_context"
  | "opportunity_fit"
  | "risk"
  | "missing_info";
```

---

## New worker job types (Node.js `worker/`)

Lives in `worker/src/handlers/` alongside `generate_proposal.ts`, `extract_text.ts`, etc. Follow the same handler pattern.

Pipeline order (per `docs/architecture/boots-confidence-and-industry-intel-prd.md`):

```typescript
type ClientIntelJob =
  | "collect_sources"       // gather tier-1 and tier-2 sources → client_intel_sources rows
  | "extract_intel"         // call boots-brain LLM extraction → client_intel_findings rows
  | "apply_industry_pack"   // apply industry-specific risk rules + required fields from lib/intel/industry-packs.ts
  | "score_intel"           // deterministic confidence scoring via lib/intel/confidence.ts; flags HITL triggers
  | "await_human_review"    // HITL gate — job pauses; UI surfaces findings for per-finding approval
  | "write_memory"          // approved findings → client_memory rows
  | "build_context_snapshot"; // DEFERRED to Spine-4/5
```

**Prerequisite:** `lib/intel/types.ts`, `lib/intel/confidence.ts`, `lib/intel/industry-packs.ts`, `lib/intel/apply-industry-pack.ts` must exist (shipped in the pre-Spine-2 lib PR) before the worker handlers import from them.

Add `"collect_sources" | "extract_intel" | "apply_industry_pack" | "score_intel" | "await_human_review" | "write_memory"` to the `job_type` CHECK constraint in `jobs` table (same migration PR).

---

## New API endpoints

```
POST /api/client-intel/start                 — create client_intel_run + queue collect_sources job
GET  /api/client-intel/runs/:id              — poll run status + findings
POST /api/client-intel/findings/:id/approve  — approve a single finding
POST /api/client-intel/findings/:id/reject   — reject a single finding
POST /api/client-intel/runs/:id/approve      — approve all pending findings in a run
```

`POST /api/client-intel/start` request body:
```typescript
{
  clientId: string;
  proposalId?: string;
  industryPackId?: string;      // if inferred by system, user confirmation required before use
  sourcesRequested: ClientIntelSourceType[];
  websiteScanApproved?: boolean; // required = true if "website" is in sourcesRequested
}
```

Rule: if `sourcesRequested` includes `"website"`, `websiteScanApproved` must be `true` — no silent scraping.

All routes are org-scoped. Use `active_org_id()` for RLS, consistent with all other API routes.

---

## UI work in Spine-2

Once migration lands:

1. **Re-enable "Create with Boots"** in `components/clients/ClientAddMenu.tsx`. Currently disabled with tooltip "Available once Spine-2 wires research runs to clients". Replace with click handler → `POST /api/client-intel/start` → redirect to `/clients/[id]?run=<run_id>`.

2. **Add "Refresh research" button** to `components/clients/ClientIntelSection.tsx` header. POSTs to `/api/client-intel/start` with existing `client_id`.

3. **HITL findings panel.** Lives in `ClientDetailPanel` when a run has findings in `await_human_review` status. Show each finding with approve/reject controls (per-finding granularity from `client_intel_findings`). Find the existing HITL approval component via `grep -rn "awaiting_approval" app/ components/` — reuse, don't rebuild.

4. **Run-state chip.** When a run is in-flight for the displayed client, show a status indicator in `ClientIntelSection` ("Boots is researching… ⏳" → "Review findings" → "Up to date").

---

## Revised sequencing

| # | Spine | Scope | Status |
|---|---|---|---|
| FU-B | Two-pane proposals list | `lib/proposal-status.ts`, `ProposalDetailPanel` | ✅ #254 |
| Spine-1 | Read-only client intel dossier | `ClientIntelSection`, `ClientAddMenu`, API route | ✅ #256 |
| lib/intel PR | `lib/intel/` TypeScript utilities | `types.ts`, `confidence.ts`, `industry-packs.ts`, `apply-industry-pack.ts` + tests | ✅ #258 |
| Spine-2 PR 1 | Migration — 4 new tables + jobs CHECK + claim_next_job RPC + RLS + playbook update | `supabase/migrations/20260502000000_add_client_intel_tables.sql` | ✅ #259 |
| Spine-2 PR 2 | Server — lib/intel SourceType reconciliation + 6 worker handlers + 5 API routes | `worker/src/handlers/`, `app/api/client-intel/` | ⏳ #260 (open) |
| **Spine-2 PR 3** | **UI — re-enable Create with Boots + Refresh research + new ClientIntelFindingsPanel + run-state chip + switch ClientIntelSection to client_memory** | `components/clients/*.tsx` | ⬜ **NEXT** after #260 merges |
| Spine-3 | Conversational client creation | Chat tool-call → queues `client_intel_run`, redirects to `/clients/[id]` | ⬜ |
| Spine-4 | Deal Brief review screen + Confidence % | `/proposals/[id]/brief` | ⬜ |
| Spine-5 | Risk Flags pre-send checklist | `/proposals/[id]` pre-send surface | ⬜ |
| Spine-6 | Client Decision Page | `/c/[slug]` buyer CTAs (×2 PRs) | ⬜ |
| PR 6b | `extract_deal_brief` worker handler | Flips Upload Docs feature flag live | ⬜ |
| PR 8 | Wire Upload/Notes/Chat to extractor + `client_intelligence` join | | ⬜ |

**`agent_runs` is frozen.** No changes to this table in any spine above.

---

## Pre-flight checks for Spine-2 coding session

```bash
# Sync
git checkout main && git pull origin main

# Verify Spine-1 merged
gh pr view 256 --json state

# Verify schema reality via Supabase MCP before writing migration SQL:
# SELECT column_name, data_type, is_nullable
#   FROM information_schema.columns
#   WHERE table_name IN ('agent_runs', 'client_intelligence', 'prospect_intelligence', 'clients', 'jobs')
#   ORDER BY table_name, ordinal_position;
#
# SELECT constraint_name, check_clause
#   FROM information_schema.check_constraints
#   WHERE constraint_name LIKE 'jobs_%';  -- confirm job_type CHECK values

# Find latest migration timestamp for filename
ls supabase/migrations/ | tail -5

# Find existing HITL approval component to reuse
grep -rn "awaiting_approval" app/ components/

# Find boots-brain agent_runs insert site (to understand, not to change)
grep -rn "agent_runs\|insert.*agent_run" boots-brain/

# Check existing worker handler pattern
ls worker/src/handlers/
```

---

## What NOT to bundle into Spine-2

- `lib/intel/` TypeScript utilities — **ships in its own PR before Spine-2**
- `agent_runs` schema changes — **permanently off the table**
- `proposal_context_snapshots` — deferred to Spine-4/5
- Conversational client creation in chat — Spine-3
- Deal Brief review screen — Spine-4
- Confidence % column or chip — Spine-4

---

## Source-of-truth docs to re-read at session start

**For the lib/intel PR:**
- `docs/architecture/boots-confidence-and-industry-intel-prd.md` — full TypeScript for `types.ts`, `confidence.ts`, `industry-packs.ts`, `apply-industry-pack.ts` + worker integration order + LLM prompt contract
- `docs/architecture/boots-client-memory-prd.md` — `client_memory` schema + principles + three-tier model

**For Spine-2:**
- `docs/architecture/supabase-schema-playbook.md` — canonical schema reference; read before writing migration; update in same PR
- `docs/architecture/proposal-flow-unified.md` — §5 "Today vs the architecture" table; §6 has the `client_intel_*` CREATE TABLE SQL; §8 has revised sequencing
- `docs/handoffs/2026-05-02-client-intel-PRD.md` — full PRD with all intel category TypeScript types
- `docs/architecture/boots-confidence-and-industry-intel-prd.md` — confidence scoring + industry packs (lib/intel already shipped)
- `/Users/agentboots/boots-proposals/CLAUDE.md` — protected files, forbidden patterns, migration approval rule

---

## Settled decisions (don't re-litigate)

- `agent_runs` is proposal-only. Forever. No `client_id`.
- Client intelligence tracking lives in `client_intel_runs` (new).
- Per-finding HITL approval (not per-run).
- Node.js worker handles client intel jobs (`collect_sources`, `extract_intel`, `apply_industry_pack`, `score_intel`, `await_human_review`, `write_memory`) — same infrastructure as `generate_proposal`.
- `client_memory` is the approved truth layer (Option A). `ClientIntelSection` reads from `client_memory`, not `client_intelligence.psychographics`. `client_intelligence` keeps `deal_history` only.
- Confidence scoring is deterministic (`lib/intel/confidence.ts`) — not LLM-generated. LLM assigns initial estimate; worker re-scores deterministically.
- Industry packs ship as pure TypeScript in `lib/intel/industry-packs.ts` in the pre-Spine-2 lib PR.
- `proposal_context_snapshots` is Spine-4/5 scope, not Spine-2.
- Two-pane sidebar + detail is canonical for `/clients`. Spine-2 UI work stays in the detail pane.
- Schema changes need Damara approval before SQL is written to `supabase/migrations/`.
- Website scanning requires explicit user consent (`websiteScanApproved: true`). No silent scraping.
