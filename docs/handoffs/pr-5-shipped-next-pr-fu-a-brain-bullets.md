# Handoff — PR 5 shipped, next is PR FU-A (Brain page bullet simplification)

**Date:** 2026-05-01
**Author:** Claude (handoff for fresh session — token budget recycle)

## What just shipped

- **0B.3** — `fix/clarify-chat-notes-flow-copy` — copy honesty pass on `/proposals/new/chat` and `/proposals/new/notes` Guide tabs. Replaced the agent-pipeline lie (Researcher/Strategist/Writer/Reviewer) with honest-future copy that names the **Deal Brief** explicitly. **Merged as PR #249.**
- **PR 5** — `feat/proposals-new-command-center` — converted `/proposals/new` from client to server component with two-column command-center layout (4 action cards + readiness rail). Server-fetches profile, brain readiness, last 3 proposals via `Promise.allSettled`. Drops the Full-Service Draft card; Upload Docs ships gated behind `NEXT_PUBLIC_BOOTS_UPLOAD_DOCS_ENABLED` until PR 6b lands. Added 23 unit tests across `<ProposalCommandCenter>` + `<ProposalReadinessRail>`. **Open as PR #250 — merge before branching FU-A.**

## What's next — PR FU-A (Brain page bullet simplification)

**Branch:** `fix/brain-page-bullet-cards` (off fresh `main` after PR #250 merges)

**Target design:** `~/.claude/image-cache/.../design-brain-page-simplified*.png` — bullet-only cards.

**Today's state to fix:** `~/.claude/image-cache/.../prod-brain-page-overwhelmed*.png` — content-heavy. PR #248 shipped an inline-edit + governance-banner redesign where each card expands to full prose. Target design wants compact bullet-only summaries on the card list, with full prose moved behind an explicit "expanded edit" affordance (modal or detail route).

### Scope

- **Modify:** `app/brain/page.tsx`, `components/BrainSurface.tsx` (whatever PR #248 introduced).
- **Decide between:**
  - **(a)** New "expanded edit" detail route (e.g. `/brain/[content_type]`) — preserves URL-shareability, biggest blast radius.
  - **(b)** Modal overlay opened from the card — smallest surface change, no new route.
  - **(c)** Inline expansion still allowed but with bullets-by-default + "Expand to edit" toggle that swaps the card body. Closest to today's wiring; least churn.

  Recommend **(c)** unless the user's design pin shows a modal — minimal change, keeps inline-edit goodness PR #248 just shipped, just hides the wall of prose by default.

- **Constraints carried from PR 1/3/5:**
  - Readiness formula stays `/6` (six content_types). Don't reintroduce `/5`.
  - Header MUST NOT fetch readiness; pass `brainPct` as a prop from the server page.
  - `Cache-Control: private, max-age=60` if any new readiness-shaped endpoint is added (none planned).
  - `proxy.ts` is protected — don't touch.
  - `company_profile` card stays "Auto-managed" with no edit link — brain pipeline owns it.

### Critical files to read at start

- `app/brain/page.tsx` — current Brain page server component.
- `components/BrainSurface.tsx` (or wherever PR #248 landed the inline-edit redesign) — owns the card list + expansion state.
- `lib/brain-readiness.ts` — `/6` scoring source of truth. Don't drift.
- Any `__tests__/unit/components/BrainSurface*.test.tsx` — update assertions if the card body shape changes.
- The two design images named above for visual targets.

### Verification

```bash
git checkout main && git pull origin main
git checkout -b fix/brain-page-bullet-cards
# ...edits...
npm run lint && npm run typecheck && npm test && npm run build  # all four must pass
npm run dev
```

Manual: visit `/brain`, confirm cards render bullets only by default; expand-to-edit reveals the prose editor; readiness pct still matches `<PortalHeader>` Brain badge; `company_profile` card unchanged.

## Sequencing reminder

Per `~/.claude/plans/0b-proposal-flow-unified-DRAFT.md` §9, the order from here:

1. **PR FU-A** — Brain page bullet simplification ← this plan
2. **PR FU-B** — Proposals list intelligence redesign (`/proposals` page: Viewed × N, Confidence %, status pills) per `design-proposal-intel-screen.png`. Branch: `feat/proposals-list-intelligence`.
3. **Spine-1** — `/clients/[id]` middle-panel client intel UI. Branch: `feat/client-intel-panel`.
4. **Spine-2** — Migration: `agent_runs.client_id` + nullable `proposal_id` + CHECK constraint. Repoint `boots-brain` writes from `proposals` to `client_intelligence`/`prospect_intelligence`. Branch: `feat/agent-runs-on-clients`.
5. **Spine-3** — Conversational client creation in `/proposals/new/chat`. Depends on Spine-2 schema. Branch: `feat/conversational-client-dispatch`.
6. **Spine-4** — Deal Brief review screen at `/proposals/[id]/brief`.
7. **Spine-5** — Risk Flags pre-send checklist on `/proposals/[id]`.
8. **Spine-6** — Client Decision Page on `/c/[slug]` (likely 2 PRs).
9. **PR 6b** — `extract_deal_brief` worker handler (flips Upload Docs card live on `/proposals/new`).
10. **PR 8** — Wire Upload/Notes/Chat to extractor + `client_intelligence` join.

## Source-of-truth docs to re-read at session start

- `~/.claude/plans/0b-proposal-flow-unified-DRAFT.md` — the v3 architecture doc. §3 has card microcopy, §8 has 0B.3 / PR 5 scope, §9 has full sequencing, §10 has open questions, §11 has the killer line measuring every PR.
- `~/.claude/plans/read-claude-plans-0b-proposal-flow-unif-rippling-stardust.md` — 0B.3 plan that just shipped (good worked example of the cadence Damara expects).
- `/Users/agentboots/boots-proposals/CLAUDE.md` — protected files list, forbidden patterns, branch + commit conventions.
- Memory: `project_phase1_operations_brain_ui.md` (will be updated alongside this handoff to mark PR 5 done).

## What NOT to bundle into PR FU-A

- `/proposals` list redesign — that's **PR FU-B**.
- `/clients/[id]` panel — that's **Spine-1**.
- Any `agent_runs` schema work — that's **Spine-2**.
- Upload Docs flag flip — waits on PR 6b.

Per CLAUDE.md: one logical change per PR. If you notice an unrelated issue while editing the Brain page, finish FU-A first, merge, then start a new branch.

## Open governance questions (stayed open through PR 5 — don't re-litigate)

- 0B.1 architecture decision is **settled**: tiered intent + future Spine-3 conversational dispatch. Architecture doc v3 is the source of truth.
- Build Template card on `/proposals/new` — **kept** in the 4-card grid with "Manual — not auto-generated" microcopy.
- Welcome-tour banner + first-time brain banner + floating widget can coexist on first load. PR 5 placed them in this order: welcome tour banner → first-time brain banner (only when `hasBrainData=false`) → cards. Floating widget continues to render via `app/layout.tsx`.
