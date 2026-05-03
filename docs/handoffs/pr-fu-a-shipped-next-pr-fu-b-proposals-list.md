# Handoff — PR FU-A shipped, next is PR FU-B (proposals list intelligence redesign)

**Date:** 2026-05-01
**Author:** Claude (handoff for fresh session — token budget recycle)

## What just shipped

- **PR FU-A** — `fix/brain-page-bullet-cards` (PR #251). `/brain` simplified to summary altitude:
  - Items render `line-clamp-1` with full text on hover (`title=`).
  - **Mark reviewed** (emerald) and **Forget** (red) at the section header — mutually exclusive on state.
  - **Edit details in Settings →** link deep-links to `/settings/brain#${content_type}`.
  - The heavy editor (textareas, in-place edit, per-item delete) stays at `/settings/brain` — that's the deep altitude. Anchor IDs (`id={type}`) added so deep-links land.
  - Server-backed review state via new table `org_brain_section_reviews` (PK `org_id+content_type`, RLS on `active_org_id()`) and new `POST/DELETE /api/brain/section-review` (auth-gated, content_type validated, audit-logged on POST). Optimistic UI with rollback on failure.
  - Visual polish: bullet text `gray-700→gray-900`, meta `gray-400→gray-600`, navy section titles, gold-tinted icon containers, brighter banner body, inline length hint under the textarea when 1≤len<10.
  - Tests: 17 BrainSurface + 8 API route + 4 page tests = 29 brain-suite tests, 847/847 total.

  **Status:** PR #251 open at https://github.com/Team-Boots/boots-proposals/pull/251. **Merge before branching FU-B.**

## What's next — PR FU-B (proposals list intelligence redesign)

**Branch:** `feat/proposals-list-intelligence` (off fresh `main` after PR #251 merges)

**Design pin:** `design-proposal-intel-screen.png` — Damara should re-share at session start; not currently in `~/.claude/image-cache`.

**Goal:** `/proposals` list page should be glance-altitude — Viewed × N, Confidence %, status pills per row — so Damara can scan a long list and instantly see which proposals are warm/cold and which need follow-up. The proposal detail page (`/proposals/[id]`) stays the deep altitude.

### Scope

- **Modify:** `app/proposals/page.tsx` (currently 461-line **client** component — consider whether server-component conversion fits the redesign, mirroring PR 5's `/proposals/new` move).
- **Add per-row chips/columns:**
  - **Status pill** — already there; keep but unify visual language with FU-A (gold/emerald/amber/gray scheme).
  - **Viewed × N** — count of times the client decision page was opened. Pulls from a `view_count` column or an event log.
  - **Confidence %** — pulled from the proposal generation pipeline's confidence score.
- **Empty/zero states** — design probably handles "no views yet" and "confidence pending" copy.

### Schema reality (confirmed by Damara 2026-05-01)

The pre-flight DB inspection happened at FU-A handoff time. Key facts:

- **`proposal_versions.version_number`** exists as a column. Use `MAX(version_number)` per `proposal_id` to render a version badge on each row.
- **`proposal_versions.data`** is a fat JSONB carrying the full per-version proposal payload — `version`, `status`, `client_id`, `client_name`, `brain_status`, `deal_outcome`, `prepared_for`, plus all sections/pricing/features/timeline. Anything proposal-content-shaped that's missing from row columns probably lives here.
- **`proposal_context.answers`** holds the chat-wizard inputs.
- **`public.page_views`** is the view-event log, **already populated (~61 rows as of 2026-05-01)**. Columns: `id`, `document_type` (`'proposal'` or `'contract'`), `document_id`, `slug`, `viewer_ip`, `user_agent`, `referrer`, `viewed_at timestamptz`, `org_id`, `duration_seconds int4`, `sections_viewed jsonb`, `device_type`, `country`. Org-scoped with 2 RLS policies. **This is the source for the Viewed chip on FU-B — no migration needed, no Spine-6 dependency.**
- **NO `confidence_score`** column anywhere — `proposals`, `proposal_versions`, `proposal_context` all checked. New column or compute-on-read needed.

### What this means for FU-B scoping

The Viewed chip is **real today** — `page_views` is already populated by the existing public proposal/contract pages. This was the "scaffolding" surprise of the schema audit; what looked like Spine-6 dependency is actually working infrastructure. Three of the four intelligence chips can ship live data:

| Chip | Data source today | Real or stub? |
|---|---|---|
| **Status pill** | `proposals.status` (existing) | ✅ Real — keep, unify visual language with FU-A (gold/emerald/amber/gray) |
| **Version badge** | `MAX(proposal_versions.version_number)` per proposal | ✅ Real — adds `v3` chip on rows that have multiple versions |
| **Viewed × N / Last viewed** | `COUNT(*)` and `MAX(viewed_at)` from `page_views WHERE document_type='proposal' AND document_id=$id` | ✅ Real — already populated, ~61 events live in prod |
| **Confidence %** | No column today | ⚠️ Decide at FU-B start — see below |

### Bonus signals available from `page_views` (don't necessarily ship in FU-B)

`page_views` carries richer context than just count:
- **`duration_seconds`** — total time on page. Could surface "viewed 13m" instead of just "viewed × 2."
- **`sections_viewed jsonb`** — array of which sections (`["Cover","Summary","Problem","Features"]`) were scrolled to. Powers a future "engagement depth" signal.
- **`device_type`** — `'desktop'`/`'mobile'` distribution per proposal.
- **`country`** — geo signal (mostly EMPTY today; ignore for now).
- **`referrer`** — where the click came from.

**Recommendation:** FU-B uses count + `MAX(viewed_at)` only ("Viewed × N · last 2d ago"). Ship the rest as a follow-up when there's a clear UX hook (e.g., section-engagement on the proposal detail page in Spine-5).

### Aggregation pattern

For the list query, prefer a single round-trip with a LEFT JOIN to an aggregated subquery rather than N+1:

```sql
SELECT p.*,
       v.max_version,
       pv.view_count,
       pv.last_viewed_at
FROM proposals p
LEFT JOIN (
  SELECT proposal_id, MAX(version_number) AS max_version
  FROM proposal_versions
  GROUP BY proposal_id
) v ON v.proposal_id = p.id
LEFT JOIN (
  SELECT document_id,
         COUNT(*)::int AS view_count,
         MAX(viewed_at) AS last_viewed_at
  FROM page_views
  WHERE document_type = 'proposal'
  GROUP BY document_id
) pv ON pv.document_id = p.id
WHERE p.org_id = active_org_id()
ORDER BY p.created_at DESC;
```

Supabase's PostgREST won't express that aggregate join cleanly — either run it as a `supabase.rpc()` against a SQL function, or do two parallel queries (proposals + aggregates) and join in JS. The two-query path is simpler and fits the `Promise.allSettled` pattern PR 5 established.

### Confidence % — open decision

Three options. Damara to choose at FU-B start:

1. **(a) New column** — `ALTER TABLE proposals ADD COLUMN confidence_score numeric(5,2);` Additive migration, populated by the brain pipeline when it generates the proposal. Simplest, but currently no producer writes to it.
2. **(b) Compute on read** — derive from `proposal_versions.data` JSONB or `agent_runs` metadata if there's any AI-confidence signal already there. Need to inspect both. No migration; risk of stale signals.
3. **(c) Defer to a follow-up PR** — ship FU-B with status + version + viewed chips only, leave confidence chip as a deliberate gap until Spine-4 (Deal Brief review screen) lands and gives us a natural place to compute it.

My recommendation: **(c)**. Option (a) is honest infrastructure but ships a column with no writer. Option (b) is hand-wavy. Spine-4 introduces explicit confidence semantics anyway; FU-B doesn't have to.

### Other open scoping calls

- **Server-component conversion?** `/proposals/page.tsx` is currently a 461-line **client** component (with inline search/filter state). PR 5 set the precedent of converting `/proposals/new` to server. Same move probably right here — server-fetch the rows + version aggregates, hand off to a thin client component for search/filter UI. Ask Damara before bundling.

- **Empty/zero states.** Especially "no proposals yet" (new org), "no views yet" (proposal not sent), "no version aggregates" (only v1 exists — no badge needed). Design pin should cover these; if it doesn't, ask.

### Constraints carried from PRs 1/3/5/FU-A

- Per CLAUDE.md: branch off fresh `main`; one logical change per PR; do NOT bundle FU-B with Spine-1.
- DB migrations require explicit Damara approval and ship via the PR/CI/CD path — never apply directly to prod via the Supabase MCP (the permission system blocks this; that's by design).
- `proxy.ts` is protected — don't touch.
- Tailwind class language: stick with the FU-A polish tokens (`text-gray-900` for primary text, `text-gray-600` for meta, navy for titles, gold for accents, emerald/amber/red for status).
- Run all four gates before push: `npm run lint && npm run typecheck && npm test && npm run build`.

### Verification

```bash
git checkout main && git pull origin main
git checkout -b feat/proposals-list-intelligence
# pre-flight checks above
# ...edits...
npm run lint && npm run typecheck && npm test && npm run build
npm run dev   # visit /proposals, confirm chips render with stub or real data
```

Manual: visit `/proposals`, confirm each row shows status pill + Viewed × N + Confidence %; long lists scan-able; empty/zero states render gracefully; existing search/filter still works; PortalHeader brain badge unchanged.

## Sequencing reminder

Per `~/.claude/plans/0b-proposal-flow-unified-DRAFT.md` §9, the order from here:

1. **PR FU-B** — Proposals list intelligence redesign ← this plan
2. **Spine-1** — `/clients/[id]` middle-panel client intel UI. Branch: `feat/client-intel-panel`. Reuses `BrainSurface` pattern.
3. **Spine-2** — Migration: `agent_runs.client_id` + nullable `proposal_id` + CHECK. Repoint `boots-brain` writes from `proposals` to `client_intelligence`/`prospect_intelligence`. Branch: `feat/agent-runs-on-clients`.
4. **Spine-3** — Conversational client creation in `/proposals/new/chat`. Depends on Spine-2 schema. Branch: `feat/conversational-client-dispatch`.
5. **Spine-4** — Deal Brief review screen at `/proposals/[id]/brief`.
6. **Spine-5** — Risk Flags pre-send checklist on `/proposals/[id]`.
7. **Spine-6** — Client Decision Page on `/c/[slug]` (likely 2 PRs). Adds the buyer CTAs (approve / ask / select package / pay deposit / schedule kickoff). NOTE: the view-tracker is already live — `page_views` is populated by today's public pages — so Spine-6 is action surface only, not analytics infrastructure.
8. **PR 6b** — `extract_deal_brief` worker handler.
9. **PR 8** — Wire Upload/Notes/Chat to extractor + `client_intelligence` join.

## Source-of-truth docs to re-read at session start

- `~/.claude/plans/0b-proposal-flow-unified-DRAFT.md` — v3 architecture doc. §3 has card microcopy, §9 sequencing, §10 open questions, §11 the killer line measuring every PR.
- `/Users/agentboots/boots-proposals/CLAUDE.md` — protected files list, forbidden patterns, branch + commit conventions.
- Memory: `project_phase1_operations_brain_ui.md` (updated alongside this handoff to mark FU-A done).

## What NOT to bundle into PR FU-B

- `/clients/[id]` panel — that's **Spine-1**.
- Any `agent_runs` schema work — that's **Spine-2**.
- Client Decision Page wiring — that's **Spine-6**. View-count chips on FU-B are forward-compatible scaffolding; they don't make views real.
- Brain page changes — FU-A already shipped that.

Per CLAUDE.md: one logical change per PR. If you notice an unrelated issue while editing the list, finish FU-B first, merge, then start a new branch.

## Settled decisions (don't re-litigate)

- 0B.1 architecture decision is settled: tiered intent + Spine-3 conversational dispatch as future state. v3 doc is canonical.
- `/brain` vs `/settings/brain` altitude split (FU-A): summary vs deep editor. Same pattern likely applies to `/proposals` (list = glance) vs `/proposals/[id]` (detail = deep).
- Section status formula (`count===0 → missing; reviewed && count≥1 → ready; else → review`) is server-backed via `org_brain_section_reviews`. Don't reintroduce localStorage.
- DB schema changes need explicit Damara approval and ship via the PR/CI/CD path — but they're not forbidden. The earlier "no DB schema change" instinct was overly conservative; she explicitly noted she wants server-side over localStorage and will tighten her CLAUDE.md on her own time.
