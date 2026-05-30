# Spine-2 PR 3 (UI) — Session Start

**Date written:** 2026-05-02
**Status:** Ready to start once PR #260 merges. PR 1 (#259) merged. PR 2 (#260) open and green.

---

## What just shipped (Spine-2)

| PR | What | Status |
|---|---|---|
| #259 | **PR 1 — Migration.** 4 new tables (`client_intel_runs`, `client_intel_sources`, `client_intel_findings`, `client_memory`), `jobs.job_type` CHECK + `claim_next_job` RPC default updated for the 6 new job types, RLS via `active_org_id()` on all 4, schema playbook updated. | ✅ Merged |
| #260 | **PR 2 — Server.** lib/intel SourceType reconciliation, 6 worker handlers chained via jobs queue, 5 API routes under `/api/client-intel/`. | ⏳ Open, all checks green |

After #260 merges, this PR 3 starts on a fresh `feat/spine-2-ui` branch off main.

---

## What PR 3 ships (UI)

Final piece of Spine-2 — exposes the pipeline to the user.

1. **Re-enable "Create with Boots"** in `components/clients/ClientAddMenu.tsx:66-87`. Currently `disabled` with tooltip "Available once Spine-2 wires research runs to clients". Replace with a click handler that:
   - Opens a small modal (name + optional website + website-scan consent checkbox)
   - POSTs `/api/clients` to create the client
   - POSTs `/api/client-intel/start` with `{ clientId, sourcesRequested, websiteScanApproved }`
   - Redirects to `/clients/[id]?run=<runId>`

2. **"Refresh research" button** in `components/clients/ClientIntelSection.tsx` header. POSTs `/api/client-intel/start` with the existing `clientId` (default `sourcesRequested: ["meeting_notes","website","prospect_research"]`; prompt for `websiteScanApproved` if website is selected and the client has `website_url`).

3. **New `components/clients/ClientIntelFindingsPanel.tsx`** — build new, no reusable component exists.
   - Props: `{ runId: string; onComplete?: () => void }`
   - Polls `GET /api/client-intel/runs/[runId]` every 2s while `status` is not `complete`/`failed`
   - Renders findings grouped by `ClientIntelCategory` (company_profile, pain_signal, voice, buying_context, opportunity_fit, risk, missing_info)
   - Per-finding card: finding text, evidence, confidence label (color-coded — see `lib/intel/confidence.ts` thresholds 0.5/0.75), inferred badge if `is_inferred`, approve/reject buttons
   - Approve → `POST /findings/[id]/approve`. Reject → `POST /findings/[id]/reject`. Optimistic UI; revert on error
   - Footer "Approve all remaining" → `POST /runs/[id]/approve`

4. **Run-state chip** in `ClientIntelSection` header. Look up most-recent run by `client_id`; render pill: `"Researching…"` (run in flight) → `"Review findings"` (`status='awaiting_review'`) → `"Up to date"` (`status='complete'`).

5. **Data source switch** — `ClientIntelSection.IntelBody` currently reads `client_intelligence.psychographics`. Switch to read `client_memory` rows grouped by `memory_type`. Keep `client_intelligence.deal_history` unchanged (still written by boots-brain post-proposal). For existing clients with psychographics but no `client_memory` rows, render `client_intelligence.psychographics` as a fallback — no backfill, drift over time per Spine-2 design.

6. **Mount the panel** — `ClientDetailPanel.tsx:198` after `ClientIntelSection`. Conditionally render `ClientIntelFindingsPanel` when an active run exists and `run.status === 'awaiting_review'`.

---

## Pre-flight (run in order)

```bash
# 1. Confirm PR #260 merged
gh pr view 260 --json state,mergedAt

# 2. Sync main
git checkout main && git pull origin main

# 3. Branch
git checkout -b feat/spine-2-ui

# 4. Verify the API routes are live in the build
ls app/api/client-intel/
# expect: findings/  runs/  start/

# 5. Verify lib/intel exports for confidence labels (for the UI)
grep -n "ConfidenceLabel\|APPROVAL_REQUIRED\|BLOCKING" lib/intel/confidence.ts lib/intel/types.ts
```

---

## Critical context for PR 3

### Source collectors (v1 reality)
PR 2 only implements 3 of 9 collectors:
- ✅ `meeting_notes` (from `clients.notes`)
- ✅ `prospect_research` (from `prospect_intelligence` by name match)
- ✅ `website` (with consent, fetches up to 32KB HTML)
- ⬜ `linkedin`, `google_business`, `crm`, `uploaded_doc`, `past_proposal`, `manual_entry` — log "not implemented" and skip

The UI should default `sourcesRequested` to the 3 implemented types. Other types can be exposed in the UI but expect them to be no-ops.

### API response shape — `GET /api/client-intel/runs/[id]`
```ts
{
  run: {
    id, org_id, client_id, proposal_id,
    status: 'pending' | 'collecting' | 'extracting' | 'applying_pack' | 'scoring' | 'awaiting_review' | 'writing_memory' | 'complete' | 'failed',
    source_mode, confidence, requires_approval,
    approved_at, approved_by, created_at, updated_at,
  },
  sources: [{ id, source_type, source_url, source_title, trust_level, fetched_at }],
  findings: [{
    id, category, finding, evidence, confidence,
    is_inferred, approved_at, approved_by, rejected_at, created_at,
  }],
}
```

### Confidence labels for the UI
From `lib/intel/confidence.ts`:
- `score < 0.5` → `"low"` (blocked)
- `0.5 <= score < 0.75` → `"medium"` (needs approval)
- `score >= 0.75` → `"high"` (auto-approve eligible)

Color suggestion: low = red/amber, medium = amber, high = emerald.

### `apply_industry_pack` is a pass-through marker
Risk-pattern matching + confidence math runs in `score_intel` in-memory. The UI doesn't need to handle a `risk_severity` field on findings — that flows through the deterministic `confidence` value only.

### `await_human_review` pipeline pause
When `run.status === 'awaiting_review'`, the worker has stopped. The pipeline only resumes when the API endpoint `POST /runs/[id]/approve` queues `write_memory`. Until that POST happens, the UI is in control — per-finding approves/rejects don't advance the pipeline by themselves.

### Memory type mapping (for the UI's data-switch step)
`client_memory.memory_type` is one of:
- `company_profile` (from `category=company_profile`)
- `pain_point` (from `pain_signal`)
- `tone_preference` (from `voice`)
- `buyer_preference` (from `buying_context`)
- `service_interest` (from `opportunity_fit`)
- `compliance_note` (from `risk`)

`missing_info` findings are excluded from memory writes.

---

## Files PR 3 will touch

| File | Change |
|---|---|
| `components/clients/ClientAddMenu.tsx` | Remove disabled state from "Create with Boots"; add modal + click handler |
| `components/clients/ClientIntelSection.tsx` | Add Refresh research button, run-state chip, switch data source to client_memory |
| `components/clients/ClientIntelFindingsPanel.tsx` | **New** — per-finding approve/reject UI |
| `components/clients/ClientDetailPanel.tsx` | Mount ClientIntelFindingsPanel below ClientIntelSection when run is awaiting_review |
| `app/api/clients/[id]/intelligence/route.ts` | Extend response with `client_memory` rows (or new sibling route) |

No schema changes. No worker changes.

---

## Settled decisions (don't re-litigate)

- `agent_runs` is proposal-only forever. Don't touch.
- Per-finding HITL approval (not per-run only).
- `client_memory` is the approved truth layer; reads from it. `client_intelligence.psychographics` is fallback only — no backfill.
- Confidence is deterministic; UI displays the persisted value, doesn't recompute.
- Industry packs ship as TS in `lib/intel/industry-packs.ts` — the UI can call `getIndustryPack(id)` if it needs to display pack metadata.
- Website scanning requires explicit `websiteScanApproved: true`. Modal must show consent checkbox with the URL visible.

---

## Docs to re-read at session start

In this order:
1. `docs/handoffs/2026-05-02-spine-2-client-intel-pipeline.md` — full Spine-2 scope
2. `docs/handoffs/spine-2-pr3-ui-session-start.md` — this doc
3. `docs/architecture/supabase-schema-playbook.md` — confirm 4 new tables present (search for `client_intel_findings`)
4. `docs/architecture/boots-client-memory-prd.md` — `client_memory` schema + memory types
5. `lib/intel/confidence.ts` — UI label thresholds
6. `app/api/client-intel/runs/[id]/route.ts` — exact API response shape

---

## Follow-ups not in PR 3 (separate issues)

- Remaining source collectors (linkedin, google_business, etc.) — each needs its own integration
- Workspace setup so `lib/intel/` is shared between Next.js app and worker (currently duplicated in `worker/src/lib/intel/`)
- `extract_text` and `generate_contract` excluded from `claim_next_job` default array (preexisting, surfaced during PR 1) — confirm they're claimed via another path or fix the default
- Consider adding `risk_severity` / `requires_human_review` columns to `client_intel_findings` only if PR 3's UI needs them surfaced (current confidence-only contract should be enough)
