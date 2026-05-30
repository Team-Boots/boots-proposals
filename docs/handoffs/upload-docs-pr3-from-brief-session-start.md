# Upload Docs PR 3 (`feat/upload-docs-from-brief`) — Session Start

**Date written:** 2026-05-05
**Status:** Ready to start once PR #288 (PR 2) merges. PR 1 (#286) merged. PR 2 (#288) open with all checks running.

> **⚠ HISTORICAL — read this with `docs/architecture/upload-docs-implementation-plan.md` § PR 3 (as shipped, v3) alongside.**
> What actually shipped diverged from this plan after dev-server QA. The `generate_proposal` worker enqueue, the `draft-status` reconcile route, the entire `StepDraft` Step 4 component, and `lib/upload-docs/risk-flags.ts` were all stripped because the editor at `/edit/[id]` already has its own per-section prepopulate flow that does the same job. PR 3's `from-brief` route just creates the proposal + context and returns `{ proposalId }`; the client navigates straight to the editor. See the impl plan for the as-shipped shape and the rationale.

---

## What just shipped (Upload Docs PR 1 + PR 2)

| PR | What | Status |
|---|---|---|
| #286 | **PR 1 — Shell.** Step 1 dropzone + sample-files modal + presign + persist; `proposal_uploads` table with org-scoped RLS; Steps 2–4 placeholders auto-advance with mocked data. | ✅ Merged 2026-05-05 |
| #288 | **PR 2 — Worker + Brief.** `extract_deal_brief` worker handler (PDF/DOCX/TXT/MD/RTF/VTT/HTML), Sonnet 4.5 structured-tool extraction, Step 2 live narration on navy panel, Step 3 editable Brief grid with FOUND/INFERRED/MISSING pills. Migration `20260506000000` adds the new `job_type`. | ⏳ Open, CI running |

After #288 merges, this PR 3 starts on a fresh `feat/upload-docs-from-brief` branch off main.

---

## What PR 3 ships

The end-to-end flow goes live. PR 3 takes the approved Deal Brief from Step 3, creates a real `proposals` row, copies the brief into `proposal_context.answers`, enqueues `generate_proposal`, and lands the user on `/edit/[id]` with a generated draft.

1. **`app/api/proposals/from-brief/route.ts`** — `POST` accepts brief JSON + uploadSessionId, inserts:
   - `proposals` row (`status='draft'`, `created_via='upload'`, `org_id` from `requireSession()`)
   - `proposal_context` row (`proposal_id` set; `answers` JSONB = approved brief)
   - Updates `proposal_uploads.proposal_id` for every row matching the upload session
   - Enqueues `generate_proposal` job referencing the new proposal
   - Returns `{ proposalId, jobId }`

2. **`app/api/proposals/[id]/draft-status/route.ts`** — `GET` poll fallback for Step 4 progress until PR4 swaps in real Realtime. Returns `{ status, stage, percentComplete }` derived from the `generate_proposal` job state.

3. **`components/upload/StepDraft.tsx`** — two states:
   - **Drafting state**: navy panel with timed stage labels ("Loading client intel..." → "Drafting executive summary..." → "Building scope..." → "Pricing..." → "Reviewing...")
   - **Done state**: Proposal Readiness % + Risk Flags checklist + "Open proposal →" CTA. Per product PRD §4 Step 4.

4. **`lib/upload-docs/risk-flags.ts`** — derives risk flags from missing brief fields; readiness formula per product PRD §4 Step 4.

5. **Wire `UploadClient.tsx`** Step 3 "Approve & draft" button → `POST /api/proposals/from-brief`, advance to Step 4, poll `draft-status`, navigate to `/edit/[id]` on completion.

6. **Verify `worker/src/handlers/generate-proposal.ts`** reads `proposal_context.answers` correctly (the implementation plan suspects it does — confirm without rewriting).

---

## Pre-flight (run in order)

```bash
# 1. Confirm PR #288 merged
gh pr view 288 --json state,mergedAt

# 2. Sync main
git checkout main && git pull origin main

# 3. Branch
git checkout -b feat/upload-docs-from-brief

# 4. Verify PR2 artifacts are live
ls app/api/proposals/extract-deal-brief/ worker/src/handlers/extract-deal-brief.ts lib/upload-docs/deal-brief-schema.ts
# expect: route.ts + [runId]/, the handler, and the shared zod schema

# 5. Confirm proposal_context shape — proposal_id is NOT NULL after PR2's playbook update
grep -A 3 "Table .proposal_context." docs/architecture/supabase-schema-playbook.md

# 6. Inspect generate_proposal handler — does it read proposal_context.answers?
grep -n "proposal_context" worker/src/handlers/generate-proposal.ts
```

---

## Critical context for PR 3

### Where the Brief lives between PR 2 and PR 3

After PR 2, the extracted brief is written to **`jobs.result.brief`** by the worker (see `worker/src/handlers/extract-deal-brief.ts:138-151`). Step 3 reads it via `GET /api/proposals/extract-deal-brief/[runId]` and renders editable fields. PR 3's `/api/proposals/from-brief` accepts the **edited** brief from the client, not the raw `jobs.result.brief` — the user may have changed anything before clicking Approve.

### `proposal_context.proposal_id` is NOT NULL

The schema-playbook update in PR 2 documents this: every `proposal_context` row must point at an existing `proposals` row. So the order in `/api/proposals/from-brief` is:

1. INSERT `proposals` (get the new id)
2. INSERT `proposal_context` (with `proposal_id` from step 1, `answers` = brief JSON)
3. UPDATE `proposal_uploads SET proposal_id = $newId WHERE upload_session_id = $sessionId AND org_id = $orgId`
4. Enqueue `generate_proposal` (payload includes `proposal_id`)

Any other order will violate the FK constraint or leave orphaned rows.

### The DealBrief Zod schema

`lib/upload-docs/deal-brief-schema.ts` exports `dealBriefSchema` and `DealBrief`. Both web and worker import this. PR 3's `from-brief` route MUST `dealBriefSchema.safeParse(body.brief)` before writing to the DB — same pattern as PR 2's worker validation. Don't trust the client.

### `proposal_context.answers` shape

The implementation plan's risk row says: "if mismatch, write a small adapter rather than rewriting `generate_proposal`." First step in PR 3 is to read `generate-proposal.ts` and confirm what shape it expects in `answers`. If it's already a flat object that matches `DealBrief`, no adapter needed. If it's keyed differently, write a `briefToAnswers()` mapper in `lib/upload-docs/` and document the contract.

### Card flag flips after PR 3 merges

Per the implementation plan §3:
- PR 1 merged → flip Vercel **Preview** env to `NEXT_PUBLIC_BOOTS_UPLOAD_DOCS_ENABLED=true`
- PR 2 merged → flip **Staging**
- PR 3 merged → flip **Production**

Damara owns the flip in Vercel UI. Don't auto-flip from the PR.

### What's mocked / deferred in PR 3

- **Step 4 narration** is scripted (timed stage labels) — real per-substep `job_events` ship in PR 4.
- **New-prospect dispatch** (auto-create `clients.prospect=true`, kick `client_intel_run`) ships in PR 5.

---

## Settled decisions (don't re-litigate)

- **No new migrations in PR 3.** Uses existing `proposals`, `proposal_context`, `proposal_uploads`. If you find yourself writing one, stop and ask Damara.
- **Step 4 navigation** lands on `/edit/[id]` (the existing proposal editor), not a new route.
- **Risk flags + readiness %** are derived client-side from the brief — no DB column. Algorithm in `lib/upload-docs/risk-flags.ts` per product PRD §4 Step 4.
- **`upload_session_id` → `proposals` linking** happens via `UPDATE proposal_uploads SET proposal_id = ...`. Don't add a new join table.
- **No `sessionStorage` shortcut.** PR 3 ships the real flow; Notes/Chat will migrate to it later (see implementation plan §5 follow-ups).

---

## Risks & mitigations carried from this session

| Risk | Mitigation |
|---|---|
| **Production worker polling dev DB.** During PR 2 QA the Fly `boots-proposal-worker` (running on production code without the new `extract_deal_brief` handler) was racing the local worker and claiming dev jobs, then failing them with `"Unknown job type"` → `error_code='unknown'`. PR 3 doesn't introduce a new job_type so this won't recur in the same form, **but the architectural smell remains**: Fly is pointed at the dev Supabase DB. | If Fly is the wrong target for prod, fix it as a separate follow-up issue (point at a dedicated prod DB, or add `environment` filter to `claim_next_job()`). For PR 3 dev work, you do NOT need to scale Fly to 0 — `generate_proposal` is an existing handler the production worker already supports. |
| **`generate_proposal` consumes `proposal_context.answers`** in a shape that may not match `DealBrief` | Read the handler at the start of PR 3 implementation; if shape diverges, write `briefToAnswers()` adapter in `lib/upload-docs/` rather than rewriting the handler. |
| **Race between `generate_proposal` enqueue and the user clicking "Open proposal →"** | Acceptable: the proposal editor renders even if the job is still running (existing pattern in `/edit/[id]`). Step 4 polls `draft-status` and only enables the CTA when status='completed'. |

---

## Files PR 3 will touch

| File | Change |
|---|---|
| `app/api/proposals/from-brief/route.ts` | **New** — POST handler, validates with `dealBriefSchema`, inserts proposals + proposal_context, links uploads, enqueues generate_proposal |
| `app/api/proposals/[id]/draft-status/route.ts` | **New** — GET poll fallback for Step 4 |
| `components/upload/StepDraft.tsx` | **New** — drafting + done panels |
| `lib/upload-docs/risk-flags.ts` | **New** — risk flag derivation + readiness formula |
| `app/proposals/new/upload/UploadClient.tsx` | Wire Step 3 Approve → from-brief; wire Step 4 → draft-status poll; navigate to /edit/[id] |
| `worker/src/handlers/generate-proposal.ts` | Likely no change — verify it reads `proposal_context.answers` correctly |
| `lib/upload-docs/types.ts` (existing from PR 1) | May extend with `FromBriefRequest`/`Response`, `DraftStatusResponse` types |
| `__tests__/upload-docs/from-brief.test.ts` | **New** — route tests (auth, validation, FK ordering, idempotency) |
| `__tests__/upload-docs/risk-flags.test.ts` | **New** — unit tests for the readiness formula |

No schema changes. No migrations.

---

## Lessons from PR 2 worth keeping

1. **When QA reports intermittent failures, query the `jobs` table BEFORE writing fixes.** Sub-second completion times + `error_code='unknown'` = something failing before the LLM call (almost always routing/auth/RLS, not handler logic). The DB is faster ground truth than re-running and watching logs.
2. **`AgentConversationFeed` accepts `surface?: 'light' | 'dark'`.** Step 4's drafting panel will use the navy `surface="dark"` if it embeds the feed. Default `'light'` works for any white-card context.
3. **Schema-playbook co-edit is enforced.** Even if PR 3 has no migration, if you discover a shape detail (e.g., `proposal_context.answers` JSONB structure) worth documenting, update the playbook in the same PR.
4. **Stage files explicitly, never `git add -A`.** `.claude/settings.local.json` carries unrelated diffs that should stay unstaged.

---

## Docs to re-read at session start

In this order:
1. `docs/handoffs/upload-docs-pr3-from-brief-session-start.md` — this doc
2. `docs/architecture/upload-docs-implementation-plan.md` §3 PR 3 — the canonical scope
3. `docs/architecture/PRD - Upload Docs.md` §4 Step 4 — readiness % formula + risk-flag spec
4. `docs/architecture/supabase-schema-playbook.md` — confirm `proposal_context.proposal_id NOT NULL` is documented (PR 2 added it)
5. `lib/upload-docs/deal-brief-schema.ts` — the Zod schema PR 3 imports for validation
6. `worker/src/handlers/extract-deal-brief.ts` — see how PR 2 wrote the brief to `jobs.result.brief`
7. `worker/src/handlers/generate-proposal.ts` — confirm `proposal_context.answers` consumption shape

---

## Follow-ups not in PR 3 (separate issues)

- **Fly worker pointing at dev DB** — architectural fix; either dedicated prod DB or env-filter on `claim_next_job()`.
- **Cancel button on Step 2** doesn't POST to `/api/jobs/[id]/cancel` — carry into PR 3 only if trivial; otherwise file separately.
- **Double-click on Extract creates two jobs** — disable button on first click (UI only); separate small PR.
- **Corpus-quality warning** when LLM returns all-MISSING on a non-empty corpus.
- **Notes/Chat migration to real Deal Brief flow** — replace `sessionStorage` shortcut with `extract_deal_brief` enqueue (post-PR 5).
- **Telemetry events** — product PRD §9 lists 8 events; recommend a separate `events` table; defer to after PR 3 ships.
- **Mobile pass** — product PRD §2 marks mobile as later.
- **OCR for image-only PDFs** — product PRD §12 out-of-scope.
