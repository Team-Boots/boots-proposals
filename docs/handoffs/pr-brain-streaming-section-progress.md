# PR: Brain Streaming — Section-Level Progress

## What shipped

Eliminated the 60-120s blank-wait UX problem during proposal generation.

**Before:** Writer called `messages.create()` (blocking). Nothing written to DB until all 9 sections were fully generated. Frontend polled every 3s but saw nothing for 1-2 minutes.

**After:** Writer uses `messages.stream()`. As each section is detected in the token stream, the orchestrator logs a progress entry to `agent_runs.internal_log`. The frontend's existing Realtime subscription picks it up in <1s and renders section pills transitioning gray → green.

## Files changed (5)

| File | Change |
|---|---|
| `boots-brain/agents/writer.py` | `messages.create` → `messages.stream`; section detection via regex on accumulating text; `on_section_progress` optional callback |
| `boots-brain/agents/orchestrator.py` | Wires `_on_section_progress` callback into writer call; logs `section_key` + `sections_started` to `agent_runs.internal_log` per section |
| `app/api/brain/status/[id]/route.ts` | Counts `section_key` entries in `internal_log`; adds `sections_started` to fallback polling response |
| `app/generate/run/page.tsx` | Replaces static "Writing your proposal now..." with live pill tracker (9 sections, gray → green as each starts) |
| `components/AgentConversationFeed.tsx` | Adds optional `section_key` + `sections_started` to `InternalLogEntry` type |

## Design decision: no new schema

The plan assumed a separate `proposal_sections` table (Phase 4 dual-write). That table doesn't exist — Phase 4 uses a `sections` JSONB column on `proposals`. Adapted to use `agent_runs.internal_log` instead, which the frontend Realtime subscription already watches. No migration needed.

## Deploy targets

- **Fly.io (`boots-brain`)**: `cd boots-brain && fly deploy` — Python streaming changes
- **Vercel**: auto-deploys on merge — frontend + API route changes

## Smoke test

1. Start proposal generation with any client + notes
2. During "Writing" phase, verify section pills appear one-by-one (gray → green)
3. Verify narration shows "Writing Executive Summary... (1 of 9 sections started)"
4. Verify proposal completes normally and editor opens

## What this doesn't change

- Strategy approval pause/resume flow — unchanged
- Final `commit_node` bulk write — unchanged
- Reviewer → commit → memory pipeline — unchanged
- Polling fallback — unchanged (still works if Realtime drops)
