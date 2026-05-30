# Handoff — PR #294 (lifecycle mapper) shipped, next is the Pipeline page rebuild

**Date:** 2026-05-06
**Author:** Claude (handoff for fresh session — token budget recycle)
**Redesign track:** `docs/architecture/ui-redesign.md` (6-PR seller/buyer/admin redesign). Foundation done, surfaces still to come.

## Where we are in the 6-PR redesign

- **PR 1 — `LifecycleStepper` + `StagePill` + tokens audit** → merged as **#293** (commit `1a9f106`).
- **PR 2 step a — Lifecycle stage mapper (this session)** → merged as **#294** (commit `ca9ed89`, 2026-05-06T21:54:41Z). Pure logic only, no UI.
- **PR 2 step b — Pipeline page rebuild** ← **NEXT**
- PR 3 — Proposal detail redesign (stepper at top, 3-col layout, inline risk flags)
- PR 4 — Buyer public view + sign/pay/done
- PR 5 — RFP compliance matrix
- PR 6 — Admin onboarding + pricing/payments settings

## What just shipped this session (PR #294)

- **`lib/proposal-lifecycle.ts`** — pure mapper `resolveLifecycleStage(input)` translating `(status, deal_outcome, view_count)` → discriminated union:
  ```ts
  type ResolvedLifecycle =
    | { kind: 'active'; stage: LifecycleStage }
    | { kind: 'lost'; lastStage: LifecycleStage }
    | { kind: 'archived' };
  ```
- **`__tests__/unit/lib/proposal-lifecycle.test.ts`** — 8 cases covering every branch + precedence boundaries.
- **Total diff:** 118 insertions, 0 deletions, 0 touched files. No consumers wired yet (sanity-grep verified).

### Decisions baked into PR #294 (don't re-litigate)

- **Mapper lives parallel to `lib/proposal-status.ts`, not inside it.** Display labels and stage computation are different concerns; the existing module is read-only for this redesign track.
- **`won` is checked before `archived`.** Archive-after-close must not undo a win. Locked in by test case `archived + won → active/signed`.
- **Three stages have no schema signal yet — `reviewed`, `deposit`, `onboarding`.** The mapper deliberately never emits them. They remain rendered in the stepper from PR 1; later PRs add the columns and grow the mapper.
- **`pending` outcome treated identically to `null`.** No buyer decision yet either way.
- **Lost deals carry `lastStage`** (not just a flat `'lost'`). Pipeline can show *where* the deal fell out — a learning surface, not just a dead-letter bucket.
- **Discriminated union over flat string union.** TS narrows on `kind` without runtime string sniffing; `lastStage` is a real field, not encoded into the string.

## What's next — Pipeline page rebuild (PR 2 step b)

**Branch:** `feat/pipeline-page-rebuild` (off fresh `main` after PR #294 merge)

**Goal:** Replace `app/proposals/page.tsx` (currently a two-pane intelligence list from FU-B / #254) with the lifecycle-grouped pipeline per `docs/architecture/ui-redesign.md` §6.2.

### Scope (from PRD §6.2)

> "Replace the proposals list with the lifecycle-grouped pipeline. KPI strip, stage groups, RFP/live filters."

Required surfaces:

1. **KPI strip** at the top — counts/aggregates across the org's proposals. Exact KPIs not yet specified in the PRD; check the design preview live URL (PRD §2 line 4) or ask Damara before inventing metrics.
2. **Stage groups** — proposals grouped by `LifecycleStage`, in the order from `LIFECYCLE_STAGES`. Active proposals only.
3. **Lost bucket** — collapsed side group below the active stages, showing `lastStage` per proposal (per PR #294 mapper design).
4. **Archived** — hidden by default, behind a filter toggle.
5. **RFP / live filters** — UI to filter by RFP-vs-live (signal source TBD; check schema and ask Damara if no obvious column).

### How to use the mapper

```ts
import { resolveLifecycleStage } from '@/lib/proposal-lifecycle';
import { LIFECYCLE_STAGES, type LifecycleStage } from '@/components/lifecycle/types';

const groups: Record<LifecycleStage, Proposal[]> = Object.fromEntries(
  LIFECYCLE_STAGES.map((s) => [s, []]),
) as Record<LifecycleStage, Proposal[]>;
const lost: Array<{ p: Proposal; lastStage: LifecycleStage }> = [];

for (const p of proposals) {
  const r = resolveLifecycleStage({
    status: p.status,
    deal_outcome: p.deal_outcome,
    view_count: viewCounts[p.document_id] ?? 0,
  });
  if (r.kind === 'active') groups[r.stage].push(p);
  else if (r.kind === 'lost') lost.push({ p, lastStage: r.lastStage });
  // r.kind === 'archived' → skip (filter-toggle reveals)
}
```

### Constraints (from PRD §5 + §7)

- **No API, schema, server-action, or auth changes.** Existing data fetches in `app/proposals/page.tsx` (`/api/proposals`, `/api/views?type=proposal`) provide everything the mapper needs.
- **No new component library, animation library, CSS-in-JS.** Tailwind + CSS variables in `app/globals.css`.
- **No new color or spacing tokens.** Pull from existing `app/globals.css` / brand config (PRD §3 enumerates the available ones).
- **Reuse `LifecycleStepper`, `StagePill`, `STAGE_META`** from `components/lifecycle/`. Don't reimplement stage rendering.
- **Don't touch `lib/proposal-status.ts`** display labels. The detail panel still uses `computeProposalStatus` for the existing pills.
- **Stages `reviewed` / `deposit` / `onboarding` will appear empty in the pipeline.** That's intended. Render the empty groups (so the seller sees the full lifecycle) or hide them with a comment pointing at this handoff — Damara's call.

### What to check before designing the page

1. Read `docs/architecture/ui-redesign.md` §6.2 + §4 (new shared components) + §5 (redesign vs leave alone) + §8 (acceptance criteria).
2. Read the current `app/proposals/page.tsx` end-to-end — it's the FU-B two-pane layout (PR #254). Understand the current props/state before redesigning.
3. Look at the design preview live URL referenced in `ui-redesign.md` line 4 (URL is a placeholder in the PRD — ask Damara for the current preview if you need it).
4. Confirm RFP-vs-live signal: search `lib/types.ts` and `lib/database.types.ts` for any `is_rfp` / `rfp_*` / `proposal_type` column. If there's no signal, ask Damara before inventing the filter.

### Pre-flight checks at session start

```bash
git checkout main && git pull origin main
git checkout -b feat/pipeline-page-rebuild

# Verify mapper is on main
grep -l "resolveLifecycleStage" lib/proposal-lifecycle.ts && echo "mapper present"

# Confirm no one's already wired it
grep -rn "resolveLifecycleStage\|ResolvedLifecycle" --include="*.ts" --include="*.tsx" app/ components/
# expected: zero matches outside lib/ and __tests__/
```

### Verification protocol for this slice

This slice has UI surface — the gate-check + dev-server walkthrough split applies:

- **Agent runs:** `npm run lint && npm run typecheck && npm test && npm run build` — all four green before commit.
- **Damara runs:** `npm run dev`, walks the Pipeline page in browser. Hold the PR open until she validates. (Per memory `feedback_test_before_pr.md`: UI changes wait for her dev-server validation before PR opens.)

### What this slice does NOT cover

- Schema additions for `reviewed` / `deposit` / `onboarding` signals. Those are downstream; the empty stages are intentional.
- Proposal detail page redesign — that's PR 3.
- Public buyer view — that's PR 4.
- Any change to `/api/proposals`, `/api/views`, or any worker code.

## Repo state

- `main` is at `ca9ed89` (PR #294 merge commit).
- Local branch `feat/proposal-lifecycle-mapper` is merged; safe to delete.
- No other open PRs from this session.

## Quick reference — files load-bearing for the next slice

| File | Role | Action next slice |
|---|---|---|
| `lib/proposal-lifecycle.ts` | Mapper | **READ-ONLY** — import `resolveLifecycleStage` |
| `lib/proposal-status.ts` | Display labels for the existing pills | **READ-ONLY** — still used by `ProposalDetailPanel` |
| `components/lifecycle/types.ts` | `LifecycleStage`, `LIFECYCLE_STAGES`, `STAGE_META` | **READ-ONLY** — import |
| `components/lifecycle/LifecycleStepper.tsx` | Stepper renderer | **READ-ONLY** — render in detail panel (PR 3, not this slice) |
| `components/lifecycle/StagePill.tsx` | Stage pill | **READ-ONLY** — use for stage group headers |
| `app/proposals/page.tsx` | Current two-pane intel list | **REPLACE** with lifecycle-grouped Pipeline |
| `components/proposals/ProposalDetailPanel.tsx` | FU-B detail panel | **PROBABLY UNTOUCHED** in this slice (its redesign is PR 3) |
| `docs/architecture/ui-redesign.md` | PRD | Read §6.2, §4, §5, §8 first |
