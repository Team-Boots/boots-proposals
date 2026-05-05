# PRD — Upload Docs Flow (Boots Portal)

**Status:** Ready for engineering
**Owner:** Damara
**Branch (suggested):** `feat/upload-docs-flow`
**Related architecture docs:** `proposal-flow-unified.md` §3, §4, §6 · `2026-04-29-operations-brain.md` "Killer UI flow"
**Visual reference:** `Upload Docs.html` (interactive prototype in this project)

---

## 1. Summary

Upload Docs is **one of four entry surfaces** on `/proposals/new` (alongside Paste Notes, Chat with Boots, Build Template). It lets a user drop client materials — meeting notes, transcripts, PDFs, DOCX, RFPs, SOWs — and walks them through a four-step guided flow that ends with a drafted proposal joined against `client_intelligence`.

The flow is the visible expression of the architectural promise:

> "Boots does not just generate a document. It learns your business, researches each client, drafts proposals from the truth, and tells you when one is not ready to send."

---

## 2. Goals & non-goals

**Goals**
- Replace the current static dropzone with a four-step guided experience: Upload → Extract → Review Deal Brief → Draft.
- Make the extractor's work **legible** — users should see Boots's agents narrating progress, not a generic spinner.
- Surface the **truth source** (Deal Brief) before drafting — every proposal starts from a structured brief the user has approved or amended.
- Convert "missing information" from an after-the-fact problem into a **pre-draft signal**: flagged in the brief, then surfaced again as risk flags on the draft.
- Honor the **two-engine, one-conversation** model: Upload Docs dispatches to the proposal worker (`extract_deal_brief`, `generate_proposal`); if a new client is mentioned, it also queues a `client_intel_run` against `boots-brain` and joins the result in.

**Non-goals**
- The proposal editor itself (`/proposals/[id]`) — out of scope.
- The Client Decision Page (`/c/[slug]`) — out of scope.
- Paste Notes, Chat with Boots, Build Template — separate PRs (they share the extractor but not this UI).
- Multi-tenant org switching, billing — already handled by portal shell.
- Mobile is a later pass; desktop is the primary target.

---

## 3. User story

> Michelle just got off a 40-minute discovery call with Acme Dental. She has a Zoom transcript, a 3-page RFP they emailed, and 8 minutes between meetings. She opens Boots Portal, clicks **Upload Docs**, drops both files, and watches Boots extract a Deal Brief in about 60 seconds. The brief shows what Boots found (client, goals, three pain points with citations, three deliverables) and three things it didn't find (timeline, pricing, approval terms). She types in a 6-week timeline, leaves the others blank, and clicks **Approve & draft proposal**. 30 seconds later she has a drafted proposal with two risk flags clearly called out. She sends the link to her co-founder for review.

---

## 4. The flow — four steps

### Step 1 — Upload client materials

**Inputs:** drag-and-drop or click-to-pick, multi-file, accepts `.pdf`, `.docx`, `.txt`, `.md`, `.rtf`, `.vtt` (Zoom transcripts), `.html`.

**UI elements:**
- Title: **Upload client materials**
- Sub: _"I'll extract the key details — client name, goals, pain points, deliverables, and anything missing."_
- Dropzone with hover + drag states (border tints gold)
- Accepted-types ribbon: `Meeting notes · Transcripts · PDFs · DOCX · RFPs · SOWs`
- File list (renders as files are added) — name, size, kind chip, remove button
- Primary CTA: **Extract with Boots →** (disabled until ≥1 file)
- Helper link: **Use sample files for demo ↑** — opens a small modal with 2–3 preloaded bundles for empty-state / demo / sales use

**Validation:**
- Reject files >25MB with inline error (configurable per-org).
- Reject unsupported MIME types with a list of accepted types.
- Show per-file upload progress when files are large.

**Backend:** files POST to `/api/proposals/uploads` → presigned S3 URLs → row in `proposal_uploads` (org-scoped). On **Extract with Boots** click: enqueue `extract_deal_brief` job in `jobs` table.

### Step 2 — Extracting (live agent narration)

A navy panel that shows the proposal worker's progress in **plain language**, attributed to the right agent.

**Sequence (mirrors prototype):**
1. **[Boots]** — _"Got it — N files received. Spinning up the extractor."_
2. **[Researcher]** — _"Parsing transcripts and PDFs. Pulling out names, dates, dollar amounts, and anything that looks like scope."_
3. **[Researcher]** — _"Cross-checking against your client list and org brain. New prospect — adding to clients now."_ ← This is the dispatch moment. If the extracted client name isn't in `clients`, queue a `client_intel_run` with `source_mode='upload'` and a `client_intel_sources` row containing the parsed text.
4. **[Strategist]** — _"Mapping pain points to your service catalog. Three of these are dead-on for your [Service] package."_
5. **[Reviewer]** — _"Looking for missing info before draft. Pricing, timeline, and approval terms aren't on paper yet — I'll flag them."_
6. **[Boots]** — _"Deal Brief is ready. Take a look before I draft."_

**Implementation notes:**
- Subscribe to job status via Supabase Realtime on `jobs` and `client_intel_runs`.
- Each row in the feed is a real worker checkpoint, not a faked timeline. The worker should emit progress events (already supported; see `boots-proposal-worker` `emit_progress`).
- Agent persona colors and Lucide icons are pinned in the design system (Researcher = `Search` / `#2563EB`; Strategist = `Target` / `#7C3AED`; Reviewer = `ScanSearch` / `#D97706`; Boots = `CheckCircle2` / `#F7B844`).
- Empty-state safety: if the extractor takes >120s, show "Still working — you can leave this tab" affordance. The page is resumable from `/proposals/new/upload?run={id}`.
- If the extractor errors, surface the error inline in the feed with a **Retry** button; do not advance to step 3.

### Step 3 — Deal Brief review

The **truth-source review screen** between intake and draft. This is the load-bearing step — every downstream proposal artifact is generated from the data the user approves here.

**Fields (renders as a 2-column grid; multi-line / list fields span full width):**

| Field | Status badges | Type | Notes |
|---|---|---|---|
| Client | FOUND / INFERRED / MISSING | text | Auto-creates a `clients` row if new |
| Primary contact | FOUND / MISSING | text | Name + role |
| Project goal | FOUND / MISSING | textarea | One-paragraph summary |
| Pain points | FOUND / MISSING | list | Each item carries an evidence citation (e.g. "Transcript 14:22") |
| Deliverables detected | FOUND / MISSING | list | Joined to service catalog when possible |
| Budget signal | FOUND / INFERRED / MISSING | text | INFERRED is the common case ("around $25k" on a call) |
| Timeline | FOUND / MISSING | text | Often missing — placeholder _"e.g. 6 weeks, kickoff in May"_ |
| Pricing model | FOUND / MISSING | text | Fixed / retainer / milestone |
| Approval terms | FOUND / MISSING | text | Signer, deposit %, NET terms |

**Visual treatment:**
- `FOUND` — teal pill
- `INFERRED` — gold pill (signals "Boots guessed — confirm")
- `MISSING` — coral pill, dashed coral border on the field, focus state turns solid coral
- Each populated field shows its **evidence citation** in muted italic below the input

**Missing-info callout:**
A coral left-bordered callout appears below the grid when ≥1 field is missing:
> "**N missing details — these aren't in your files.** Fill them in now for a tighter first draft, or approve as-is and I'll mark them as risk flags on the proposal so you can spot them before sending."

**Actions:**
- Primary: **Approve & draft proposal →** (always enabled — user can skip missing fields)
- Secondary: **← Re-upload files**
- Tertiary link: **Skip — draft anyway, I'll fix later**

**Backend:** on Approve, the brief is written to `proposal_context.answers` for the new (draft) proposal row. Extracted findings that match `client_intel_findings` categories (`company_profile`, `pain_signal`, `voice`, `buying_context`, `opportunity_fit`, `risk`) are written to `client_intel_findings` with `requires_approval=true`. The user's edits in this step are treated as implicit approval of the values they didn't change.

### Step 4 — Drafting → Done

**Drafting state (10–40s):**
- Navy panel, pulsing Boots avatar
- Progress bar with stage labels: _Loading client intel · Composing executive summary · Building scope & deliverables · Pricing options + assumptions · Final review by Boots · Done_
- Each stage corresponds to a real `generate_proposal` substep — emit progress events.

**Done state:**
- Title: **Draft created — {Client Name}**
- Sub: explains what was built and how many things need attention
- Three metric cards:
  - **Proposal Readiness** — % (formula: `100 - (missing_fields × 6) - (low_confidence_sections × 4)`, clamped 50–98)
  - **Risk Flags** — count of missing/low-confidence items
  - **Sections drafted** — typically 7
- Risk-flag checklist (mixes ✓ teal items and ! coral items):
  - ✓ Scope and deliverables clear (3 items detected)
  - ✓ Client pain points cited with evidence (3 pains, 3 sources)
  - ✓ Budget signal captured
  - ! Timeline missing (Not in source files)
  - ! Pricing model not confirmed (Add before sending)
  - ! Approval terms blank (Boots will use your default MSA)
- CTAs: **Open proposal →** (primary, navigates to `/proposals/[id]`) · **Ask Boots to improve** · **← Start a new upload**

---

## 5. Data model & API

### Tables touched

- `proposal_uploads` (new or existing) — file metadata + S3 keys, `org_id`, `proposal_id` (nullable until step 4), `created_by`
- `proposals` — created at step 4 with `status='draft'`, `created_via='upload'`
- `proposal_context.answers` — the approved Deal Brief
- `client_intel_runs` — created at step 2 if client is new (`source_mode='upload'`)
- `client_intel_sources` — one row per uploaded file with `source_type='uploaded_doc'`, `raw_text` populated by the parser
- `client_intel_findings` — extracted findings awaiting per-finding HITL review on `/clients/[id]`
- `clients` — auto-created row if client name doesn't match an existing one (`prospect=true`)

### New `jobs.job_type` values
Per the spine doc: `extract_deal_brief` (already planned), plus the four new client-intel job types if a client_intel_run is dispatched (`collect_sources`, `extract_intel`, `score_intel`, `await_human_review`, `write_memory`).

### API endpoints (Next.js routes)

| Method | Path | Purpose |
|---|---|---|
| `POST` | `/api/proposals/uploads/presign` | Request a presigned S3 PUT URL per file |
| `POST` | `/api/proposals/uploads` | Persist `proposal_uploads` row after S3 upload |
| `POST` | `/api/proposals/extract-deal-brief` | Enqueue `extract_deal_brief` job; returns `run_id` |
| `GET` | `/api/proposals/extract-deal-brief/{runId}` | Poll fallback for clients that can't use Realtime |
| `POST` | `/api/proposals/from-brief` | Create a `proposals` row + `proposal_context.answers` from approved brief; enqueue `generate_proposal` |
| `GET` | `/api/proposals/{id}/draft-status` | Poll fallback during step 4 |

All routes require `org_id = active_org_id()` (RLS).

---

## 6. Worker handlers

`boots-proposal-worker` (Node on Fly.io):

- **`extract_deal_brief`** (PR 6b) — already in the master plan. Inputs: list of `proposal_uploads`. Outputs: structured brief written to `proposal_context.answers` (draft). Side-effect: if client is new, enqueue `client_intel_run`.
- **`generate_proposal`** (existing) — repointed to read from `proposal_context.answers` joined with `client_intelligence` rather than free-form input.

Progress events emitted at each substep so the UI feed in steps 2 and 4 reflects real work.

---

## 7. Edge cases

- **Empty extraction** — no fields populated. Show a friendly "I couldn't pull anything useful from these — try Paste Notes or Chat with Boots, or upload different files." Allow re-upload without reset.
- **Existing client match** — if extracted client name fuzzy-matches a `clients` row (>0.85 similarity), show a confirmation: _"I think this is **Eola Tap House** — same client?"_ with **Yes / No, new client** options.
- **Multiple clients in one upload** — Reviewer flags it; user picks which one this proposal is for.
- **File parse failure** (corrupt PDF, scanned image without OCR) — flag the specific file, allow user to remove it and continue with the rest.
- **Very large transcript** (>50k tokens) — chunk and summarize before extraction; surface "Long transcript — summarizing first" status in the feed.
- **User leaves mid-flow** — the run persists. Returning to `/proposals/new/upload?run={id}` resumes at the right step.
- **Deal Brief edited after approval** — user can return to step 3 from the draft view (`Edit brief & redraft` action on `/proposals/[id]`); regenerates the draft.

---

## 8. Permissions & RLS

- All new tables: `org_id = active_org_id()` SELECT/INSERT/UPDATE policies.
- File access: presigned URLs scoped to `org_id`; raw text stored only in `client_intel_sources.raw_text` and never exposed cross-org.
- Approval of `client_intel_findings` requires `org.role IN ('owner','admin','approver')` — match existing HITL pattern from `/generate/run`.

---

## 9. Telemetry

Events to emit (already-defined event bus):

- `upload_docs_opened` — `{org_id, user_id}`
- `upload_docs_files_added` — `{file_count, total_bytes, file_kinds[]}`
- `upload_docs_extract_started` — `{run_id}`
- `upload_docs_extract_completed` — `{run_id, ms, fields_found, fields_missing, fields_inferred, new_client_created}`
- `upload_docs_brief_edited` — `{run_id, fields_edited[]}`
- `upload_docs_approved` — `{run_id, missing_count_at_approval}`
- `upload_docs_draft_completed` — `{proposal_id, ms, readiness_pct, risk_flag_count}`
- `upload_docs_open_proposal_clicked` — `{proposal_id}`

Two top-line metrics for the launch dashboard:
1. **Time-to-Brief** (median ms from Extract click → Step 3 visible). Target: <60s p50, <120s p95.
2. **Approve-as-is rate** (% of briefs approved without any field edits). Hypothesis: starts <30%, climbs as the org's brain gets better-trained.

---

## 10. Acceptance criteria

- [ ] User can drag-and-drop or click-to-pick ≥1 file (PDF, DOCX, TXT, VTT) and see it in the file list.
- [ ] **Extract with Boots** is disabled until ≥1 file is present.
- [ ] **Use sample files for demo** modal preloads the file list with at least 3 sample bundles.
- [ ] Extraction step shows real worker progress events attributed to the correct agent persona (Researcher / Strategist / Reviewer / Boots) with the correct icon and color.
- [ ] If the client name is new, a `clients` row is auto-created and a `client_intel_run` is queued; the new client is visible at `/clients/[id]` after Step 3.
- [ ] Deal Brief shows status badges (FOUND / INFERRED / MISSING) on every field with the correct visual treatment.
- [ ] Each FOUND field with a citation shows the evidence string in muted italics.
- [ ] Missing-info callout renders with the correct count and disappears when no fields are missing.
- [ ] Approving the brief writes `proposal_context.answers` and queues `generate_proposal`.
- [ ] Draft state shows progress with real `generate_proposal` substep labels.
- [ ] Done state correctly counts risk flags from missing brief fields and computes Proposal Readiness.
- [ ] User can navigate to the proposal from **Open proposal →**.
- [ ] All routes enforce RLS (`org_id`-scoped).
- [ ] User can leave mid-flow and resume at the correct step from `/proposals/new/upload?run={id}`.
- [ ] All copy matches the strings in the prototype (HTML file in this project).

---

## 11. Sequencing

This PR depends on:
- **PR 6b** (`extract_deal_brief` worker handler) — must land first
- **Spine-2** (`client_intel_runs` etc. tables) — Step 2's "new prospect" dispatch needs these
- **PR 5** (`/proposals/new` Command Center) — provides the Upload Docs entry tile

Deliverable phases:
1. **Phase A** — UI shell + dropzone + sample files (steps 1 only). Posts to existing endpoints; mock the rest.
2. **Phase B** — Wire step 2 to real `extract_deal_brief` worker. Realtime feed.
3. **Phase C** — Wire step 3 to `proposal_context.answers`. Add findings → `client_intel_findings`.
4. **Phase D** — Wire step 4 to real `generate_proposal`. Real risk-flag computation. Open-proposal navigation.

Phases A–B can ship as a hidden flag (`feature.upload_docs_v2`); flip on when C and D land.

---

## 12. Out-of-scope follow-ups

- Inline OCR for image-only PDFs (Tesseract via worker).
- Voice memo upload (Whisper transcription before extract).
- Client Decision Page integration — links arrive at the proposal page, which has its own send flow.
- Side-by-side compare when re-uploading additional materials to an existing draft.
- Slack / email ingestion ("forward this thread to brief@boots.ai").

---

## 13. Visual reference

The interactive prototype at `Upload Docs.html` in this project is the **single source of visual truth** for this PRD. Engineers should pull copy strings, color tokens, badge treatments, and motion timing directly from it. The prototype's `Tweaks` panel can jump to any step for screenshot review.

Tokens used (all from `colors_and_type.css`):
- Navy `#152134`, Gold `#F7B844`, Teal `#4ECDC4`, Coral `#FF6B6B`, Apple-gray `#ecedf0`
- Inter (400/500/600/700/800), JetBrains Mono for file metadata
- Card radius 16px, field radius 12px, pill radius 9999px
- Shadows: `--shadow-sm` rest, `--shadow-md` hover, `--ring-gold` focus
