# Handoff — PR FU-B shipped, next is Spine-1 (`/clients/[id]` middle-panel client intel UI)

**Date:** 2026-05-01
**Author:** Claude (handoff for fresh session — token budget recycle)

## What just shipped (this session)

- **#252** — `chore(docs): supabase-schema-playbook.md as schema source of truth` (merged earlier today)
- **#253** — `chore(docs): prune stale docs superseded by docs/architecture reorg` (open) — removes 7 outdated docs from before the `docs/{architecture,handoffs,design}/` reorg
- **#254** — `feat(proposals): two-pane intelligence list mirroring clients pattern (FU-B)` (open) — Damara reframed FU-B mid-session: instead of the original single-column `design-proposal-intel-screen.png`, mirror the new `/clients` two-pane behavior for cross-page consistency.

### FU-B (#254) actually shipped:

- `app/proposals/page.tsx` — restructured from a 461-line client-side card grid + grid/list view toggle to a two-pane layout: 380px sidebar (compact rows) + detail pane (right). Per-row actions removed; row click selects, detail panel holds all actions.
- `components/proposals/ProposalDetailPanel.tsx` — new component mirroring `ClientDetailPanel`. Info card (title, client, subtitle, status pill, Viewed × N badge, last-viewed timestamp, date), action row (Edit, Preview, Duplicate, Convert to Contract, View, Share, Delete), brain-only Deal outcome card (won/lost/pending with optimistic update + rollback).
- `lib/proposal-status.ts` — single source of truth for display pills. Six labels backed by real schema: Draft, Sent — awaiting view, Awaiting approval, Signed ✓, Lost ✗, Archived. Computed from `(status, deal_outcome, view_count)`.
- 19 new tests (`__tests__/unit/lib/proposal-status.test.ts` + `__tests__/unit/components/ProposalDetailPanel.test.tsx`); 866-test suite green; lint + typecheck + build all pass.

### Decisions baked into FU-B (don't re-litigate)

- **Confidence %** chip — deferred to Spine-4 per scope decision (no writer for the column today; Spine-4 introduces real confidence semantics). Don't add a placeholder column.
- **"Needs reply" / "Draft — missing pricing"** pills from the design mock — deferred to Spine-5 risk flags (no signal source today).
- **Two-pane is the canonical pattern** for any glance-altitude list (`/clients`, `/proposals`, future Spine-1 `/clients/[id]`). The original `design-proposal-intel-screen.png` single-column mock is now obsolete; behavior consistency with `/clients` won.
- **Search kept; status filter + grid/list view toggle dropped.** Search is high-value at scale; the toggle was dead weight under the new design.
- **Per-row actions live in the detail panel only.** Row click selects; detail panel holds Edit / Preview / Duplicate / Convert / View / Share / Delete.

## Repo structure changes that landed (now canonical)

- `docs/architecture/` — canonical architecture docs (`supabase-schema-playbook.md`, `proposal-flow-unified.md`, `0b-proposal-flow-unified-DRAFT.md`)
- `docs/handoffs/` — PR-to-PR handoffs (this file lives here). **Use this folder going forward for handoffs**, not `~/.claude/plans/`. Survives `git clone`; visible to reviewers.
- `docs/design/` — design pins committed in-repo (e.g., `production-client-screen-home.png`, `production-client-home-with-quote-added.png`, `design-proposal-intel-screen.png`). No longer rely on `~/.claude/image-cache`.

## What's next — Spine-1 (`/clients/[id]` middle-panel client intel UI)

**Branch:** `feat/client-intel-panel` (off fresh `main` after #253 + #254 merge)

**Goal:** `/clients/[id]` becomes the heart of the product. The middle panel renders a structured client intel dossier (company bio, pain points, deal history, past proposals, sources, run state) sourced from `client_intelligence` / `prospect_intelligence`. Reuses the `BrainSurface` pattern from `/brain` and `/settings/brain`.

### Scope

- **Modify:** `app/clients/[id]/page.tsx` (or wherever the standalone client detail route lives — verify before touching).
- **Reuse:** the `BrainSurface` pattern from `app/brain/*` and `app/settings/brain/*`. Same altitude split: glance vs deep editor.
- **Source data:** `client_intelligence` and/or `prospect_intelligence` tables. **Read the schema playbook before designing the query** — `docs/architecture/supabase-schema-playbook.md` is the source of truth.
- **HITL strategy approval surface** — should live here (today on `/generate/run`). Re-home the existing component, don't rebuild.
- **"Refresh research" button** — queues a new `agent_run` against the client. Note that **Spine-2 hasn't shipped yet**, so `agent_runs.client_id` doesn't exist. Either:
  - (a) Wait for Spine-2 before wiring this button, OR
  - (b) Bundle Spine-1 + Spine-2 + Spine-3 together since they're tightly coupled (per `0b-proposal-flow-unified-DRAFT.md` §9 — "Spine-2 and Spine-3 are tightly coupled — could ship together if blast radius allows").

  **Recommendation:** ship Spine-1 read-only first (just dossier + HITL approval surface for runs that already have `proposal_id`). Then Spine-2 migration as its own PR. Then Spine-3 conversational dispatch. Three PRs, clean diffs. Don't bundle unless reviewer load forces it.

### Pre-flight checks at session start

```bash
# Sync
git checkout main && git pull origin main

# Verify the canonical source of truth for client_intelligence schema
# Read docs/architecture/supabase-schema-playbook.md FIRST. If it's stale,
# inspect via Supabase MCP and update the playbook in the same PR.

# Check current /clients/[id] route
ls app/clients/\[id\]/
cat app/clients/\[id\]/page.tsx

# Check what client_intelligence rows look like (live)
# Use Supabase MCP execute_sql

# Check existing BrainSurface to understand the pattern
ls components/brain/
```

### Constraints carried from PRs FU-A / FU-B

- One logical change per PR. Don't bundle Spine-1 with FU-B fixes or with Spine-2 unless absolutely necessary.
- DB schema changes need explicit Damara approval and ship via the PR/CI/CD path. The Supabase MCP is for inspection, not migrations.
- `proxy.ts` is protected — don't touch.
- Tailwind tokens: `text-gray-900` primary, `text-gray-600` meta, navy titles, gold accents, emerald/amber/red status pills.
- Run all four gates before push: `npm run lint && npm run typecheck && npm test && npm run build`.

## Sequencing reminder

Per `docs/architecture/0b-proposal-flow-unified-DRAFT.md` §9, the order from here:

1. ~~PR FU-B~~ ✅ — shipped this session as #254
2. **Spine-1** — `/clients/[id]` middle-panel client intel UI ← NEXT
3. **Spine-2** — Migration: `agent_runs.client_id` + nullable `proposal_id` + CHECK. Repoint `boots-brain` writes from `proposals` to `client_intelligence`/`prospect_intelligence`. Branch: `feat/agent-runs-on-clients`.
4. **Spine-3** — Conversational client creation in `/proposals/new/chat`. Depends on Spine-2 schema.
5. **Spine-4** — Deal Brief review screen at `/proposals/[id]/brief` — also where Confidence % becomes real.
6. **Spine-5** — Risk Flags pre-send checklist on `/proposals/[id]` — also where "Needs reply" / "Draft — missing pricing" pills get their signal source.
7. **Spine-6** — Client Decision Page on `/c/[slug]` (×2 PRs).
8. **PR 6b** — `extract_deal_brief` worker handler.
9. **PR 8** — Wire Upload/Notes/Chat to extractor + `client_intelligence` join.

## Source-of-truth docs to re-read at session start

- `docs/architecture/0b-proposal-flow-unified-DRAFT.md` — v3 architecture doc. §3 card microcopy, §9 sequencing, §10 open questions, §11 the killer line.
- `docs/architecture/supabase-schema-playbook.md` — canonical schema reference. **Read before any migration, schema claim, or join query.**
- `/Users/agentboots/boots-proposals/CLAUDE.md` — protected files, forbidden patterns, branch + commit conventions, schema source-of-truth rule.
- This file (`docs/handoffs/pr-fu-b-shipped-next-spine-1-client-intel.md`)

## What NOT to bundle into Spine-1

- `agent_runs` schema migration — that's **Spine-2**.
- Conversational client creation in chat — that's **Spine-3**.
- Deal Brief review screen — that's **Spine-4**.
- Confidence % column or chip — deferred to Spine-4.

## Outstanding open PRs at end of this session

- **#253** — chore: prune stale docs (small, docs-only)
- **#254** — feat: FU-B two-pane proposals list (this session's main work)

Both should merge cleanly. Spine-1 branches off `main` once they land.

## Settled decisions (don't re-litigate)

- Two-pane (sidebar + detail) is the canonical glance-altitude pattern across `/clients` and `/proposals`. Spine-1 will likely follow it too on `/clients/[id]` once we decide between full-page vs in-panel for the dossier.
- Handoff docs live in `docs/handoffs/` in repo, not `~/.claude/plans/`.
- Design pins live in `docs/design/` in repo, not `~/.claude/image-cache`.
- Schema source of truth is `docs/architecture/supabase-schema-playbook.md`; live DB beats playbook on conflict, and any drift gets fixed in the same PR.
- `lib/proposal-status.ts` is the single source for proposal display labels — don't rewire status logic outside it.
