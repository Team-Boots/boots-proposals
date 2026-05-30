# Upload Docs — Engineering Implementation Plan

**Status:** Approved 2026-05-05 — ready for execution
**Owner:** Damara
**Companion docs:**
- `docs/architecture/PRD - Upload Docs.md` — product PRD (design source of truth)
- `docs/design/upload-docs-design/Upload Docs.html` — interactive visual prototype
- `docs/architecture/proposal-flow-unified.md` §3, §4, §6, §7 — two-engine architecture
- `docs/architecture/supabase-schema-playbook.md` — schema canonical reference

This document is the **engineering counterpart to the product PRD**. It locks the architectural decisions, sequences the work into shippable PRs, and identifies what is mocked at each step. Read alongside the product PRD.

---

## 1. Context

The Upload Docs card on `/proposals/new` ships today as a "Coming soon" stub gated by `NEXT_PUBLIC_BOOTS_UPLOAD_DOCS_ENABLED` (`components/ProposalCommandCenter.tsx:92`). The job is to wire it to a real four-step flow — **Upload → Extract Deal Brief → Review Brief → Draft Proposal** — ending at a real `/edit/[id]` page.

**Why this is the load-bearing surface.** The sibling cards (Paste Notes, Chat with Boots) advertise "Boots extracts a Deal Brief" today but actually just stuff text into `sessionStorage` and bounce to `/new` (see `app/proposals/new/notes/page.tsx:14-19`). Upload Docs is the first surface that delivers the real Deal Brief flow — extracting structured content from real client materials, surfacing FOUND/INFERRED/MISSING per field, and gating the draft on user approval. **Upload Docs ships the real flow first; Notes and Chat migrate to it later.** Mirroring their current `sessionStorage` shortcut would mean writing a second aspirational lie.

**What's already in place (do not re-build):**
- Spine-2 schema landed: `client_intel_runs`, `client_intel_sources`, `client_intel_findings`, `client_memory` tables
- `proposal_context.answers` JSONB column exists
- Worker handlers `collect_sources`, `extract_intel`, `score_intel`, `await_human_review`, `write_memory` shipped
- Worker file parsing for PDF (`unpdf`) / DOCX (`mammoth`) / TXT (UTF-8) at `worker/src/handlers/extract-text.ts`
- Storage bucket `client-assets` is org-scoped and RLS-policed (migration `20260428000001`)
- `AgentConversationFeed` component (`components/AgentConversationFeed.tsx`) renders navy panel + persona-colored rows
- Color tokens (Navy `#152134`, Gold `#F7B844`, Teal `#4ECDC4`, Coral `#FF6B6B`) at `app/globals.css:4-35`
- Card flag wired to `NEXT_PUBLIC_BOOTS_UPLOAD_DOCS_ENABLED`; route `/proposals/new/upload` is reserved but does not exist yet

**What does NOT exist (must be built — do not assume otherwise):**
- `extract_deal_brief` worker handler
- `extract_deal_brief` value in `jobs.job_type` CHECK constraint (current values at `supabase/migrations/20260502000000_add_client_intel_tables.sql:180-193`)
- `proposal_uploads` table
- `clients.prospect` boolean column
- Progress-event infrastructure (worker emits only job-level status; no `job_events` table, no Realtime channel)
- boots-brain endpoint for "ingest uploaded docs → Deal Brief" (boots-brain only has `/onboard_company`, `/internal/embed`, `/health`)
- `app/proposals/new/upload` route or `app/api/proposals/uploads*` endpoints
- Dropzone component / no `react-dropzone` dependency

---

## 2. Locked decisions

| Decision | Choice | Reason |
|---|---|---|
| **First-PR ambition** | Full PRD across 5 sequential PRs (this session) | User direction. Each PR ships independently; per-environment flag flip gates user-facing exposure. |
| **Step 4 destination** | Real `proposals` row + `proposal_context.answers` + navigate to `/edit/[id]` | User direction. Notes/Chat migrate to this pattern later. No `sessionStorage` shortcut. |
| **Step 2 narration** | Hybrid — scripted in PR2 timed to job lifecycle, replaced with real Realtime events in PR4 | User direction. Ships extraction value in PR2 without ~400 LOC infra debt; honest upgrade path. |
| **Extractor engine** | `extract_deal_brief` worker handler on `boots-proposal-worker` | Vercel route timeout (10s/60s) breaks on 50k-token transcripts. Worker already imports `@anthropic-ai/sdk` (see `worker/src/handlers/generate-proposal.ts`) and has `mammoth`/`unpdf`/UTF-8 parsing in `extract-text.ts`. boots-brain is the *client research* engine — extraction belongs on the proposal worker per two-engine architecture (`proposal-flow-unified.md` §7). |
| **Storage bucket** | Reuse `client-assets` at path `proposals/{org_id}/{upload_session_id}/{filename}` | Already org-scoped + RLS'd. No new bucket needed. |
| **`proposal_uploads` table** | Yes, separate from `client_intel_sources` | Different lifecycles. `proposal_uploads` = file metadata recorded *before* extraction identifies a client. `client_intel_sources` = parsed text written *only after* PR5 detects a new prospect. No dual-write — the PRD's implied dual-write was a smell. |
| **Drag-and-drop library** | None — native HTML5 | Prototype uses no library; codebase has no `react-dropzone`. Don't add a dep. |
| **Card flag flip strategy** | Per-environment, gated on shipped capability | Vercel **Preview** at PR1 merge · **Staging** at PR2 merge · **Production** at PR3 merge. Env var only — no role gating. Damara controls flip in Vercel UI. |
| **Reuse `AgentConversationFeed`** | Yes, with persona-map extension in PR2 | Existing component already implements navy panel + persona rows. PR2 adds personas `'boots'` / `'researcher_extract'` / `'strategist_extract'` / `'reviewer_extract'` to match prototype copy. |

---

## 3. PR sequence

### PR 1 — `feat/upload-docs-shell`

**Scope.** Step 1 UI (dropzone, file list, sample-files modal) + presign + persist. Steps 2-4 are placeholders that auto-advance with mocked data so the route is demoable end-to-end.

**New files**
- `app/proposals/new/upload/page.tsx` — server component; reads session, renders shell
- `app/proposals/new/upload/UploadClient.tsx` — client state machine for the 4 steps
- `components/upload/Dropzone.tsx` — native HTML5 drag-and-drop, multi-file, kind chips
- `components/upload/FileList.tsx` — staged-files list with remove buttons
- `components/upload/SampleFilesModal.tsx` — preloaded demo bundles (3 bundles)
- `components/upload/StepIndicator.tsx` — 4-step progress dots
- `app/api/proposals/uploads/presign/route.ts` — POST: returns presigned PUT URL per file (org-scoped)
- `app/api/proposals/uploads/route.ts` — POST: persist `proposal_uploads` row after Storage upload completes
- `lib/upload-docs/types.ts` — shared types (Brief shape, FieldStatus, etc.)
- `public/upload-samples/{acme-dental,eola-tap,glow-med-spa}/...` — sample files for demo modal
- `__tests__/upload-docs/api.test.ts` — presign + persist route tests
- `supabase/migrations/{ts}_add_proposal_uploads.sql`:

```sql
CREATE TABLE public.proposal_uploads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  proposal_id UUID NULL REFERENCES proposals(id) ON DELETE SET NULL,
  upload_session_id UUID NOT NULL,
  storage_key TEXT NOT NULL,
  filename TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  byte_size BIGINT NOT NULL,
  created_by UUID NOT NULL REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ON proposal_uploads(org_id, upload_session_id);
ALTER TABLE proposal_uploads ENABLE ROW LEVEL SECURITY;
-- SELECT/INSERT/UPDATE/DELETE policies all gated on active_org_id()
```

**Modified files**
- `components/ProposalCommandCenter.tsx:92` — no copy change; flag stays. (Card already routes to `/proposals/new/upload` when flag is on.)
- `docs/architecture/supabase-schema-playbook.md` — add `proposal_uploads` section (CLAUDE.md "Schema Source of Truth" co-edit rule).

**Validation rules**
- File-size cap 25 MB
- MIME-type allowlist: `pdf`, `docx`, `txt`, `md`, `rtf`, `vtt`, `html`
- Accept/reject errors render inline in the file list

**Mocked / deferred.** Step 2 advances on a 4-second scripted timer. Step 3 shows a hardcoded brief. Step 4 shows a "(coming next)" placeholder. No worker job is enqueued.

**Local verification**
1. Set `NEXT_PUBLIC_BOOTS_UPLOAD_DOCS_ENABLED=true` in `.env.local`
2. `npm run dev` → click Upload Docs card → drop a PDF
3. Verify file appears in Supabase Storage at `client-assets/proposals/{org_id}/{session}/...`
4. Verify row in `proposal_uploads` with correct `org_id`, `storage_key`, `byte_size`
5. Click "Extract with Boots" → mocked Step 2 timer → mocked Step 3 brief → mocked Step 4 placeholder

---

### PR 2 — `feat/extract-deal-brief-worker`

**Scope.** Real extraction. New worker handler parses uploaded files, makes one Anthropic call against a structured Deal Brief schema, writes result to `proposal_context.answers`. Step 2 narration is simulated (Hybrid choice) — scripted rows timed to real job lifecycle (queued → running → completed). Step 3 renders the real brief with editable fields and FOUND/INFERRED/MISSING badges.

**New files**
- `worker/src/handlers/extract-deal-brief.ts` — main handler
- `worker/src/lib/parse-document.ts` — multiplexes mammoth (DOCX) / unpdf (PDF) / UTF-8 (TXT, MD, VTT, RTF, HTML); extends logic from `extract-text.ts`
- `worker/src/lib/deal-brief-prompt.ts` — Anthropic prompt + tool schema for structured brief output (uses prompt caching per CLAUDE.md / api skill)
- `lib/upload-docs/deal-brief-schema.ts` — shared zod schema (web + worker import this); defines field-level `status` enum and `evidence` string
- `app/api/proposals/extract-deal-brief/route.ts` — POST: enqueue `extract_deal_brief` job, return `runId`
- `app/api/proposals/extract-deal-brief/[runId]/route.ts` — GET: poll fallback for clients without Realtime
- `components/upload/StepExtracting.tsx` — agent narration feed (extends `AgentConversationFeed` personas)
- `components/upload/StepBrief.tsx` — 2-column grid of editable fields with status pills + missing-info callout
- `components/upload/StatusPill.tsx` — `.status-found` (teal) / `.status-inferred` (gold) / `.status-missing` (coral) — extends existing badge classes in `globals.css`
- `supabase/migrations/{ts}_add_extract_deal_brief_job_type.sql`:

```sql
ALTER TABLE jobs DROP CONSTRAINT jobs_job_type_check;
ALTER TABLE jobs ADD CONSTRAINT jobs_job_type_check CHECK (
  job_type IN (
    'generate_proposal','parse_readme','extract_text','generate_contract',
    'collect_sources','extract_intel','apply_industry_pack','score_intel',
    'await_human_review','write_memory','extract_deal_brief'
  )
);
-- also update claim_next_job() default array to include extract_deal_brief
```

**Modified files**
- `worker/src/index.ts` — register `extract_deal_brief` handler in dispatcher
- `app/proposals/new/upload/UploadClient.tsx` — wire to real route + poll fallback
- `components/AgentConversationFeed.tsx` — extend `AGENT_PERSONAS` map with `boots`, `researcher_extract`, `strategist_extract`, `reviewer_extract` (icon + color per product PRD §4 Step 2)
- `docs/architecture/supabase-schema-playbook.md` — note `extract_deal_brief` job type added

**Mocked / deferred.** Narration rows are scripted text on real job-status transitions. Real per-step progress events ship in PR4. New-prospect dispatch ships in PR5. Step 4 still mocked.

**Local verification**
1. Run worker locally (`cd worker && npm run dev` or Fly tunnel — confirm with Damara)
2. Upload a real meeting transcript (3+ pages of text)
3. Step 2 narration cycles through scripted rows over 30-60s while job runs
4. Step 3 displays a populated Deal Brief grid with badges; edit fields persist in component state
5. Verify `proposal_context` row has `answers` populated with the structured brief shape

---

### PR 3 — `feat/upload-docs-from-brief` (as shipped, v3)

**Scope.** Approve → editor handoff. Creates a real `proposals` row (`status='draft'`, `created_via='upload'`), writes the approved brief to `proposal_context.answers`, links uploads, returns `proposalId`. The client navigates straight to `/edit/[id]` where the editor's existing per-section prepopulate flow (`ProposalEditor.tsx` → `/api/proposals/draft-section`) reads `proposal_context.answers` and fills empty sections.

**Why this shape (vs. the original plan).** The first cut of PR 3 enqueued a `generate_proposal` worker job and added a Step 4 polling UI to wait for it. Dev-server QA exposed three problems: (1) the editor at `/edit/[id]` already had its own prepopulate flow that did the same job better, making the worker enqueue dead code that burned Anthropic credits per upload; (2) the synthetic stage labels in Step 4 were 2026-anti-pattern progress theater; (3) the Step 4 navigation pointed at a route that didn't exist. The fix was to strip Step 4 + the worker enqueue + the reconcile route entirely and rely on the editor's existing flow.

**New files**
- `app/api/proposals/from-brief/route.ts` — POST: accept brief JSON, insert `proposals` + `proposal_context.answers`, link `proposal_uploads.proposal_id`, return `{ proposalId }`. No worker enqueue.

**Modified files**
- `app/proposals/new/upload/UploadClient.tsx` — wire Step 3 Approve to `/api/proposals/from-brief`; on success, `router.push('/edit/[id]')`. No Step 4.
- `components/upload/StepIndicator.tsx` — 3 dots (was 4).
- `lib/upload-docs/types.ts` — adds `FromBriefResponse = { proposalId }`.
- `components/ProposalCommandCenter.tsx` — confirm card href goes live (no code change; flag flip handles it).

**Files NOT created (originally planned, dropped)**
- `app/api/proposals/[id]/draft-status/route.ts` — would have been the reconcile seam; redundant once worker enqueue was stripped.
- `components/upload/StepDraft.tsx` — Step 4 panel; gone with Step 4.
- `lib/upload-docs/risk-flags.ts` — derived risk flags + readiness % for the Done panel; gone with Step 4. (PRD §4 Step 4 polish is deferred to a future PR if desired; the editor itself shows section completeness.)

**Migrations.** None.

**Card flag flip cadence** — unchanged
- After PR1 merges → flip Vercel **Preview** env to `NEXT_PUBLIC_BOOTS_UPLOAD_DOCS_ENABLED=true`
- After PR2 merges → flip **Staging**
- After PR3 merges → flip **Production**

**Known follow-ups.** DOCX corpus quality (mammoth strips structure unpdf preserves; thin DOCX briefs lead to all-MISSING extractions and empty editor prefills) — file as separate issue with the actual DOCX as repro. Possible fix: swap to `mammoth.convertToHtml` + tag-strip.

**Local verification**
1. Upload → extract → edit a few brief fields → click Approve & draft
2. Lands on `/edit/[id]`; the editor's "Loading proposal…" briefly, then its prepopulate flow per-section fills in available content
3. Verify `proposals` row exists, `proposal_context.answers` matches the approved brief, `proposal_uploads.proposal_id` is now set

---

### PR 4 — `feat/job-events-realtime`

**Scope.** Replace scripted narration with real worker-emitted progress events. Reusable infrastructure for any long-running job.

**New files**
- `supabase/migrations/{ts}_add_job_events.sql` — `job_events` table (id, job_id, agent, message, evidence, created_at) + Supabase Realtime publication on the table + `org_id` denormalized for RLS
- `lib/jobs/emit-progress.ts` — worker-side helper to insert a `job_events` row
- `lib/jobs/useJobEvents.ts` — web-side React hook subscribing via Supabase Realtime channel
- `worker/src/lib/emit-progress.ts` — worker mirror

**Modified files**
- `worker/src/handlers/extract-deal-brief.ts` — emit progress at each substep (boots greeting → researcher parse → researcher cross-check → strategist map → reviewer scan → boots done)
- `worker/src/handlers/generate-proposal.ts` — emit progress at each substep (loading intel → exec summary → scope → pricing → review → done) for Step 4
- `components/upload/StepExtracting.tsx` — swap scripted feed for `useJobEvents` hook
- `components/upload/StepDraft.tsx` — swap scripted progress bar for `useJobEvents` hook
- `docs/architecture/supabase-schema-playbook.md` — add `job_events` section, document Realtime publication

**Mocked / deferred.** None for Upload Docs. (The same infra unlocks live narration for `agent_runs` and `client_intel_runs` flows; those repoints are out of scope.)

**Local verification**
1. Run worker → trigger an extraction
2. Open browser devtools → Network → confirm Realtime WebSocket subscribes to the `job_events` channel scoped to current `org_id`
3. Step 2 rows arrive in real time as worker logs them; killing the worker mid-run shows the last real row + an error state instead of a fake completion

---

### PR 5 — `feat/upload-docs-prospect-dispatch`

**Scope.** Side effect from product PRD §4 Step 2: when extraction names a client that doesn't exist, auto-create a `clients` row (`prospect=true`) and dispatch a `client_intel_run`.

**New files**
- `worker/src/lib/match-client.ts` — fuzzy-match extracted client name against `clients` table (>0.85 similarity returns hit; anything else creates new)
- `worker/src/lib/dispatch-intel-run.ts` — inserts `client_intel_runs` row with `source_mode='upload'` + `client_intel_sources` row carrying parsed `raw_text`, enqueues `collect_sources`
- `supabase/migrations/{ts}_add_clients_prospect_column.sql`:

```sql
ALTER TABLE clients ADD COLUMN prospect BOOLEAN NOT NULL DEFAULT false;
CREATE INDEX ON clients(org_id, prospect) WHERE prospect = true;
```

**Modified files**
- `worker/src/handlers/extract-deal-brief.ts` — after extraction, call `match-client` then conditionally `dispatch-intel-run`
- `components/upload/StepExtracting.tsx` — add a "New prospect — adding to clients now" narration row that fires when the dispatch happens (driven off real `job_events` from PR4)
- `docs/architecture/supabase-schema-playbook.md` — add `clients.prospect` column

**Mocked / deferred.** None.

**Local verification**
1. Upload a transcript naming a brand-new client
2. Verify `clients` row created with `prospect=true`
3. Verify `client_intel_runs` row created, `client_intel_sources` row contains the raw transcript text
4. Verify `/clients/[id]` for the new prospect is reachable and shows pending intel-run banner

---

## 4. Critical files (read these before each PR)

- `docs/architecture/PRD - Upload Docs.md` — product PRD source of truth
- `docs/design/upload-docs-design/Upload Docs.html` + `Step{Upload,Extracting,Brief,Draft}.jsx` — interactive prototype, single source of visual truth
- `docs/architecture/supabase-schema-playbook.md` — schema canonical reference (CLAUDE.md "Schema Source of Truth" rule)
- `docs/architecture/proposal-flow-unified.md` — two-engine architecture
- `components/ProposalCommandCenter.tsx:67-106` — card config + flag wiring
- `app/proposals/new/notes/page.tsx` — sibling pattern (do NOT mirror its `sessionStorage` shortcut — Upload Docs ships the real flow)
- `components/AgentConversationFeed.tsx:21-28` — persona map to extend in PR2
- `worker/src/handlers/generate-proposal.ts` — confirm `proposal_context.answers` consumption in PR3
- `worker/src/handlers/extract-text.ts` — file-parsing logic to factor out in PR2
- `supabase/migrations/20260502000000_add_client_intel_tables.sql:180-193` — `jobs.job_type` CHECK to extend in PR2
- `app/globals.css:4-35,148-183` — color tokens + badge classes to extend in PR2

---

## 5. Open follow-ups (post-session)

- **Notes/Chat migration to real Deal Brief flow.** Once Upload Docs proves the pipeline, refactor `notes/page.tsx` and `chat/page.tsx` to enqueue `extract_deal_brief` against pasted text / chat transcript. Removes the aspirational microcopy mismatch.
- **Telemetry events.** Product PRD §9 lists 8 events (`upload_docs_opened`, `upload_docs_files_added`, etc.). Either extend `page_views` schema or add separate `events` table — recommend separate `events` table to avoid coupling. Defer until after PR3 ships.
- **Mobile pass.** Product PRD §2 marks mobile as later.
- **OCR for image-only PDFs.** Product PRD §12 out-of-scope.
- **`.vtt` and `.html` parsers.** PR2 builds these out (existing `extract-text.ts` only handles PDF/DOCX/TXT).

---

## 6. End-to-end verification (after PR3 lands)

1. Local: `npm run dev` + worker tunnel running
2. `/proposals/new` → click Upload Docs (flag on)
3. Use sample-files demo bundle "Acme Dental — discovery call" → click Extract
4. Step 2: agent narration cycles for ~30-60s
5. Step 3: brief renders with correct status badges; edit Timeline field; click Approve & draft
6. Step 4: drafting bar cycles → Done with Proposal Readiness % + risk flags
7. Click "Open proposal →" → lands on `/edit/[id]` with proposal generated from approved brief
8. Confirm in Supabase: `proposal_uploads` rows linked to proposals row; `proposal_context.answers` matches edits; storage objects in `client-assets/proposals/...`
9. After PR4 ships: re-run extraction and verify Step 2 rows arrive via Realtime, not a fixed timer
10. After PR5 ships: re-run with a brand-new client name and verify `clients.prospect=true` row + `client_intel_runs` row are created

---

## 7. Risks & mitigations

| Risk | Mitigation |
|---|---|
| Migration to `jobs.job_type` CHECK in PR2 may conflict with active jobs | Run migration during low-traffic window; CHECK alteration is metadata-only and instant on Postgres for small tables |
| Anthropic call latency on long transcripts (>30k tokens) | Worker handler chunks parsed text > N tokens before extraction; product PRD §7 calls this out as an edge case ("Long transcript — summarizing first" status) |
| Realtime publication in PR4 requires Supabase project config | Verify Realtime is enabled on each environment before PR4 deploys; document config requirement in playbook |
| `proposal_context.answers` shape may not match what `generate_proposal` consumes | Verify in PR3 — if mismatch, write a small adapter rather than rewriting `generate_proposal` |
| New prospect creation in PR5 may race with Spine-3 conversational client dispatch | Spine-3 not in scope this session; document as open risk and re-evaluate before Spine-3 PR |
