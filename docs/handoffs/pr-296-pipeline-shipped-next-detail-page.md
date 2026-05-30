# Handoff — PR #296 (pipeline page) shipped, next is the Proposal Detail redesign

**Date:** 2026-05-06
**Author:** Claude (handoff for fresh session — token budget recycle)
**Redesign track:** `docs/architecture/ui-redesign.md` (6-PR seller/buyer/admin redesign).

## Where we are in the 6-PR redesign

- **PR 1 — `LifecycleStepper` + `StagePill` + tokens audit** → merged as **#293** (commit `1a9f106`).
- **PR 2 step a — Lifecycle stage mapper** → merged as **#294** (commit `ca9ed89`).
- **PR 2 step b — Pipeline page rebuild** → opened as **#296** on 2026-05-06 (branch `feat/pipeline-page-rebuild`, commit `9a0c04d`). **Open, awaiting Damara merge.**
- **PR 3 — Proposal detail redesign** ← **NEXT**
- PR 4 — Buyer public view + sign/pay/done
- PR 5 — RFP compliance matrix
- PR 6 — Admin onboarding + pricing/payments settings

## What just shipped this session (PR #296)

- **`app/proposals/page.tsx`** — 195-line FU-B two-pane intelligence list replaced with a 496-line full-width lifecycle pipeline:
  - KPI strip (Active / Engaged / Signed / Lost) — pastel tints (`emerald-50` / `amber-50` / `purple-50` / `rose-50`), counts derived from mapper output.
  - 7 stage sections in `LIFECYCLE_STAGES` order, each headed by `STAGE_META[stage]` icon + label + meta-text.
  - Lost section, collapsed by default, each card pilled with `Lost from {lastStage}`.
  - Archived section behind a toggle button (`Show archived` / `Hide archived`).
  - Selecting a card opens the existing `ProposalDetailPanel` as a 480px right pane with an X close button.
- **No API, schema, server-action, or auth changes.** Existing `/api/proposals` and `/api/views?type=proposal` cover everything.
- **No new routes.** `app/proposals/[id]/page.tsx` still does not exist; the panel-on-right pattern is preserved end-to-end.

### Decisions baked into PR #296 (don't re-litigate)

- **Detail panel is untouched.** PR 3 redesigns `ProposalDetailPanel` (or replaces it with a route page). The pipeline's selection wiring (`selectedId` → renders panel in right `<aside>`) doesn't lock that direction either way.
- **Empty stages render visibly.** `reviewed` / `deposit` / `onboarding` are intentionally blank in the pipeline today; the mapper never emits them. This is a forcing function — when later PRs add the underlying signals, the pipeline picks them up free.
- **No RFP/live filter.** PRD §6.2 lists it; no signal exists on `proposals.*`. The only RFP marker lives in `rfp_compliance_reviews`, populated by PR 5. Adding the filter now would always render zero matches. Documented as deferred in #296.
- **No revenue forecast in the KPI strip.** `pricing` is a JSONB blob with no enforced shape. Counts only.
- **Pastels are Tailwind utilities, not new tokens.** `bg-emerald-50` / `bg-amber-50` / `bg-rose-50` are already used in `lib/proposal-status.ts`. `bg-purple-50` is the only new shade in this file but is still a Tailwind default. PRD §7's "no new colors" applies to invented hex codes, not Tailwind utilities.
- **Cards inside their stage group don't render a stage pill.** The section header already names the stage; redundancy is noise. Lost and archived cards keep their pill because they live in mixed-stage buckets.
- **`emptyStageGroups()` uses an explicit object literal.** The handoff for #294 suggested `Object.fromEntries(LIFECYCLE_STAGES.map(...))` but that fails strict-mode TS narrowing (`{[k: string]: never[]}` doesn't satisfy `Record<LifecycleStage, T[]>` without `unknown` casts). The literal also forces a compile error if a new stage is added to `LifecycleStage` — feature, not bug.

## What's next — Proposal Detail redesign (PR 3)

**Branch:** `feat/proposal-detail-redesign` (off fresh `main` after #296 merges)

**Scope (PRD §6 line 3):**

> "Proposal detail redesign. Lifecycle stepper at top, three-column layout (sections left, document center, activity+AI right), risk flags inline."

This is meaningfully bigger than PR 2b. It touches three new shared components from PRD §4:

1. **`components/lifecycle/LifecycleStepper`** — already exists from #293, just needs to be rendered at the top of the detail page in `linear` variant.
2. **`components/proposals/RiskFlag.tsx`** — does NOT exist. Inline "Boots Brain flagged" callout with action buttons.
3. **`components/proposals/ActivityFeed.tsx`** — does NOT exist. Right-rail timeline used in proposal detail and (later) client detail.

### Scope decision the next session must make first

PR 3 may need to split, the way PR 2 did. Two reasonable cuts:

- **3a (shared components only): `RiskFlag` + `ActivityFeed` as standalone files with previews/tests, no consumer wiring.** Mirrors PR 2's split — pure surface area first, then a small page-rebuild PR. Best if either component balloons past ~150 LOC.
- **3b (the page itself): three-column layout in `ProposalDetailPanel` or a new `app/proposals/[id]/page.tsx` route, consuming the shared components.**

OR the simpler path if both shared components stay under ~80 LOC each: ship as one PR `feat/proposal-detail-redesign` (~400-600 LOC).

**Decide before designing.** If the next session opens with both new components AND the detail rewrite in one branch, that's ~800+ LOC and a hard CI-cycle. Cost-aware bundling memory says bundle when blast radius matches; here, the components are reusable beyond detail, so a 3a/3b split de-risks and gives Damara two smaller diffs to review.

### Detail-page architecture choice

PR 3 has to pick:

**Option A — Redesign in place.** Rewrite `components/proposals/ProposalDetailPanel.tsx` to render the new three-column layout. Pipeline page (`app/proposals/page.tsx`) keeps its panel-on-right wiring; only the panel internals change.

**Option B — Move detail to its own route.** Create `app/proposals/[id]/page.tsx` per PRD §2 mapping. Pipeline page changes one line: clicking a card calls `router.push(\`/proposals/${id}\`)` instead of `setSelectedId(id)`. The 480px right-pane wiring goes away entirely.

PRD §2 implies Option B (the route is listed in the canvas-section table). Option A is faster but less aligned with the PRD's intended IA. Pick Option B unless there's a concrete blocker — the pipeline page was specifically built so this swap is one-liner-clean.

### Constraints (from PRD §5 + §7)

- **No API, schema, server-action, or auth changes.** Existing `/api/proposals/[id]`, `/api/proposal-versions`, etc. provide everything.
- **No new component library, animation library, CSS-in-JS.** Tailwind + CSS variables in `app/globals.css`.
- **No new color or spacing tokens.** Pull from existing tokens (PRD §3 enumerates).
- **Reuse `LifecycleStepper`, `StagePill`, `STAGE_META`** — don't reimplement.
- **`lib/proposal-status.ts` and `lib/proposal-lifecycle.ts` are READ-ONLY.** Display labels and stage computation are upstream concerns.
- **Risk-flag data signals.** `proposals.needs_human_review` and `agent_runs` exist; check what's actually wired before designing risk-flag content. If no signal exists for a flag the design wants, treat it the same way RFP filter was treated in PR 2b: defer with a note, don't invent.

### What to check before designing the page

1. Read `docs/architecture/ui-redesign.md` §6 line 3 + §4 (new shared components) + §5 (redesign vs leave alone) + §7 (forbidden) + §8 (acceptance criteria).
2. Read `components/proposals/ProposalDetailPanel.tsx` end-to-end — understand the current props, data shape, mutations, and error states.
3. Look at the design preview live URL (PRD §2 line 4 — placeholder; ask Damara for the current preview).
4. Confirm risk-flag signals: search for `needs_human_review`, `agent_runs.metadata`, and any `risk_flags` table or column. Document what's available before writing JSX.
5. Confirm activity-feed signals: search for `audit_logs`, `proposal_versions`, `page_views`, and `agent_runs` shape. The feed is a chronological merge of these sources.

### Pre-flight checks at session start

```bash
git checkout main && git pull origin main

# Confirm #296 merged into main
git log -1 --oneline | grep -i "pipeline\|296" || echo "WARNING: #296 not yet on main — coordinate with Damara"

git checkout -b feat/proposal-detail-redesign

# Confirm shared components from #293 are present
grep -l "LifecycleStepper" components/lifecycle/LifecycleStepper.tsx && echo "stepper present"

# Confirm risk-flag and activity-feed components are NOT yet built
ls components/proposals/RiskFlag.tsx 2>/dev/null && echo "RiskFlag already exists — investigate" || echo "RiskFlag absent (expected)"
ls components/proposals/ActivityFeed.tsx 2>/dev/null && echo "ActivityFeed already exists — investigate" || echo "ActivityFeed absent (expected)"
```

### Verification protocol

This slice has UI surface — apply the gate-check + dev-server walkthrough split:

- **Agent runs:** `npm run lint && npm run typecheck && npm test && npm run build` — all four green before commit.
- **Damara runs:** `npm run dev`, walks the proposal detail page in browser. Hold the PR open until she validates. (Per memory `feedback_test_before_pr.md`.)

### What this slice does NOT cover

- **Buyer public view** — that's PR 4 (separate visual treatment, public route, no portal chrome).
- **RFP compliance matrix** — PR 5 (`app/proposals/[id]/compliance/page.tsx` per PRD §2 mapping).
- **Admin onboarding / settings** — PR 6.
- **Schema additions** for any signal that doesn't exist yet. Defer with a note.

## Repo state at handoff write time

- `main` is at `ca9ed89` (PR #294 merge). PR #296 is OPEN on branch `feat/pipeline-page-rebuild`, awaiting merge.
- Local branch `feat/pipeline-page-rebuild` will be safe to delete after merge.
- This handoff doc lives on `docs/pr-296-handoff` branch — push and merge through PR per the previous handoff convention.

## Quick reference — files load-bearing for the next slice

| File | Role | Action next slice |
|---|---|---|
| `lib/proposal-lifecycle.ts` | Mapper | **READ-ONLY** — `resolveLifecycleStage` for stepper currentStage |
| `lib/proposal-status.ts` | Display labels for status pills | **READ-ONLY** — still used wherever the existing pill renders |
| `components/lifecycle/LifecycleStepper.tsx` | Stepper renderer | **CONSUME** — render at top of detail in `linear` variant |
| `components/lifecycle/StagePill.tsx` | Stage pill | **CONSUME** — possibly used in header |
| `components/lifecycle/types.ts` | `LifecycleStage`, `LIFECYCLE_STAGES`, `STAGE_META` | **READ-ONLY** |
| `components/proposals/ProposalDetailPanel.tsx` | Current FU-B detail panel | **REPLACE** (Option A) or **DEPRECATE** (Option B) |
| `app/proposals/page.tsx` | Pipeline page (PR #296) | **READ-ONLY** in 3a; **ONE-LINE CHANGE** in 3b if Option B (router.push instead of setSelectedId) |
| `app/proposals/[id]/page.tsx` | Detail route | **CREATE** if Option B chosen |
| `components/proposals/RiskFlag.tsx` | New shared callout | **CREATE** |
| `components/proposals/ActivityFeed.tsx` | New shared timeline | **CREATE** |
| `docs/architecture/ui-redesign.md` | PRD | Read §6 line 3, §4, §5, §7, §8 first |
