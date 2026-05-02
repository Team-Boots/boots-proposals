# Spine-2 Session Start — client_intel_runs Pipeline

**Date written:** 2026-05-02  
**Status:** Ready to start. lib/intel PR (#258) shipped.

---

## What just shipped

| PR | What |
|---|---|
| #256 | Spine-1 — read-only client intel dossier (`ClientIntelSection`, `ClientAddMenu`, API) |
| #258 | `lib/intel/` utilities — `types.ts`, `confidence.ts`, `industry-packs.ts`, `apply-industry-pack.ts` + 37 tests |

**`lib/intel/` is done.** The "What NOT to bundle" note in the Spine-2 handoff is now resolved.

---

## Full Spine-2 scope (read first)

`docs/handoffs/2026-05-02-spine-2-client-intel-pipeline.md` — authoritative. Contains:
- New table schemas (show Damara for approval before writing to migrations)
- Worker job types
- API endpoint specs
- UI work list
- Settled decisions (don't re-litigate)

---

## Tools to connect before this session

### Supabase MCP (required)

You need live schema access before writing any migration SQL. Add to `~/.claude/settings.json`:

```json
{
  "mcpServers": {
    "supabase": {
      "command": "npx",
      "args": [
        "-y",
        "@supabase/mcp-server-supabase@latest",
        "--access-token", "<your-supabase-personal-access-token>"
      ]
    }
  }
}
```

Get the personal access token from: Supabase Dashboard → Account → Access Tokens.

Verify it works by running a query in Claude after connecting:
```sql
SELECT table_name FROM information_schema.tables
WHERE table_schema = 'public' ORDER BY table_name;
```

### Why it's required for Spine-2

Before writing the migration you must confirm:
- The `jobs` table `job_type` CHECK constraint — exact current values, so you add the new ones correctly
- Column names on `clients`, `organizations`, `proposals` — FKs in the 4 new tables reference these
- Existing RLS policy pattern to copy for the 4 new tables
- Latest migration timestamp for the filename (`ls supabase/migrations/ | tail -3`)

---

## Session pre-flight (run in order)

```bash
# 1. Confirm PR #258 merged
gh pr view 258 --json state,mergedAt

# 2. Sync main
git checkout main && git pull origin main

# 3. Create Spine-2 branch
git checkout -b feat/spine-2-client-intel-pipeline

# 4. Check latest migration timestamp for filename
ls supabase/migrations/ | tail -5

# 5. Find existing HITL approval component to reuse (don't rebuild)
grep -rn "awaiting_approval" app/ components/

# 6. Check existing worker handler pattern
ls worker/src/handlers/
cat worker/src/handlers/generate_proposal.ts | head -60
```

---

## Spine-2 work order

The four areas must be done in this dependency order:

```
1. Migration SQL (show Damara for approval — do not write to supabase/migrations/ until approved)
   → 4 new tables: client_intel_runs, client_intel_sources, client_intel_findings, client_memory
   → new job_type values added to jobs CHECK constraint
   → RLS policies for all 4 tables
   → Update supabase-schema-playbook.md in same PR

2. Worker handlers (worker/src/handlers/)
   → collect_sources.ts
   → extract_intel.ts
   → apply_industry_pack.ts  (imports from lib/intel/ — now available)
   → score_intel.ts          (imports from lib/intel/confidence.ts)
   → await_human_review.ts
   → write_memory.ts

3. API endpoints (app/api/client-intel/)
   → POST /start
   → GET /runs/[id]
   → POST /findings/[id]/approve
   → POST /findings/[id]/reject
   → POST /runs/[id]/approve

4. UI
   → Re-enable "Create with Boots" in ClientAddMenu.tsx
   → "Refresh research" button in ClientIntelSection.tsx
   → HITL findings panel in ClientDetailPanel (reuse existing awaiting_approval component)
   → Run-state chip in ClientIntelSection
```

---

## Type note for the worker session

`lib/intel/types.ts` exports `SourceType` with 8 values including `"inferred"`.  
The DB-layer `ClientIntelSourceType` in the handoff adds `"google_business"` and `"prospect_research"`, drops `"inferred"`.

Reconcile when writing worker handlers: update `SourceType` in `lib/intel/types.ts` to include `"google_business"` and `"prospect_research"`, add their trust scores to `SOURCE_TRUST` in `confidence.ts`. Bundle this into the Spine-2 PR (same logical change).

---

## Docs to re-read at session start

In this order:
1. `docs/architecture/supabase-schema-playbook.md` — canonical schema, read before any migration claim
2. `docs/handoffs/2026-05-02-spine-2-client-intel-pipeline.md` — full scope + settled decisions
3. `docs/architecture/boots-client-memory-prd.md` — `client_memory` schema principles
4. `docs/architecture/boots-confidence-and-industry-intel-prd.md` — worker integration order, LLM prompt contract
