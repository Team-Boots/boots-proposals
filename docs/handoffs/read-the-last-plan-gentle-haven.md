# Pick up Phase 1 — clean up duplicates, ship PR 5, queue follow-ups

## Context

Phase 1 (Operations Brain UI) is mid-flight. PR 1 (#246) and PR 3 (#247) merged 2026-05-01, plus an unplanned trust-surface refinement (#248). The handoff plan
(`~/.claude/plans/we-are-ready-to-lexical-lightning.md`) calls for **PR 5 next**: convert `/proposals/new` to a server component with a two-column command-center
layout (action cards + readiness rail + recent proposals).

Damara also flagged two **separate** concerns alongside PR 5:

1. **Home target design (`boots-home-page.png`).** The original Operations Brain plan called for the home screen to look like a command center with a right rail
   (Proposal Readiness, Train Boots Brain, Recent Proposals). Today `/` → middleware → `/dashboard` → `redirect('/proposals/new')`, and `/proposals/new` is a client
   component with four cards but **no rail and no recent proposals**. → **PR 5 IS the work that delivers `boots-home-page.png`.** Master-plan PR 5 scope and the
   home-page redesign are the same task; not two tasks.
2. **Brain page is too dense (`prod-brain-page-overwhelmed*.png` vs `design-brain-page-simplified*.png`).** PR #248 shipped an inline-edit + governance-banner
   redesign that is content-heavy (full prose entries inside expandable cards). The target design shows compact bullet-only cards. → **Separate follow-up PR**, not
   bundled with PR 5.
3. **Proposals list (`design-proposal-intel-screen.png` — Image #3).** This is the `/proposals` listing page (Proposal Intelligence: Viewed, Confidence, status
   pills), not `/proposals/new`. → **Separate follow-up PR**, queued after PR 5.

## ⚠️ Blocker — 0B was deferred, not done. Resolve before PR 5.

The master plan (`claude-read-the-boots-templates-concurrent-lampson.md` line 29) gates Phase 1 on **Phase 0A + 0B + 0C complete**. 0A and 0C shipped. **0B did not.**
We shipped PR 1 (#246) and PR 3 (#247) anyway because they only touch the brain-readiness surface — orthogonal to 0B. PR 5 is the first PR that depends on 0B.

**Today's mismatch (the reason 0B exists):**
- `/generate` (Full-Service Draft) → runs the agent pipeline (Researcher → Strategist → Writer → Reviewer)
- `/proposals/new/chat` → writes `sessionStorage` → dumps into static blank editor. **No agent.** Guide tab *advertises* the agent pipeline but the chat surface bypasses it.
- `/proposals/new/notes` → same pattern. Static editor, no agent.

If PR 5 ships without 0B settled, the Command Center promotes four cards that advertise "Boots is online with memory and judgment" while two of them actually skip
Boots entirely. That's a trust violation right where we're building the trust UI.

**0B sub-tasks** (from master plan §0B):
1. **0B.1 — Architecture call** (Damara + Claude Design, not a coding PR). Pick one:
   - **(A) Full convergence** — all 4 surfaces write `proposal_context.answers` and queue a `generate_proposal` job. Every proposal gets the agent pipeline regardless
     of entry point. Biggest refactor, cleanest UX promise.
   - **(B) Tiered intent** — chat = quick stub (static), notes = mid-fidelity (extract → editor), upload + full-service = agent pipeline. Card naming signals
     fidelity. Smallest code change; requires honest copy on chat/notes.
   - **(C) Two-mode** — every surface offers a "Draft" (static) vs "Full-Service" (agent) toggle. Surfaces are inputs; mode is the lever.
2. **0B.2 — Doc-only PR** (`docs/proposal-flow-architecture` branch): write `docs/architecture/proposal-flow-unified.md`.
3. **0B.3 — Align chat-to-proposals and notes-to-proposals with the chosen flow.** Scope varies by option:
   - (A) → `refactor/unify-chat-notes-with-agent-pipeline` — substantial; may overlap with PR 8.
   - (B) → `fix/clarify-chat-notes-flow-copy` — minimal; honest Guide-tab copy + "switch to Full-Service" button on notes.
   - (C) → `feat/chat-notes-mode-toggle` — add toggle, route per selection.

**Recommended sequencing now:**
1. **Branch hygiene** (5 min — see below).
2. **0B.1 architecture session** with Claude Design. Pick A/B/C.
3. **0B.2 doc-only PR** (`docs/architecture/proposal-flow-unified.md`).
4. **0B.3 alignment PR** matching the chosen option.
5. **Then PR 5** — `/proposals/new` two-column command center, with action card destinations now derivable from the architecture doc instead of guessed.

**Recommended choice for 0B.1:** **Option (B) Tiered intent.** Reasons:
- Smallest blast radius. PR 5 ships within the week instead of after a multi-PR refactor.
- Aligns naming with reality: "Chat with Boots" stays light; "Full-Service Draft" stays the agent path. Damara can re-message later without code change.
- Option (A) collapses into PR 8 territory and conflates Phase 1 + Phase 2.
- Option (C) adds a UI dimension (mode toggle) that doesn't exist in the `boots-home-page.png` design — would require redesign.

If Damara prefers (A), PR 5 is on hold until the chat/notes refactor lands. If (C), the home-page mockup needs a design pass to add mode toggles to each card.

---

## Branch hygiene — delete before starting any 0B work

Two stale branches exist that look like PR 5 candidates but are not:

| Branch | State | Verdict |
|---|---|---|
| `feat/boots-command-center` | local-only, never pushed; contains files already shipped via #246/#247 (`app/api/brain/readiness/route.ts`, `app/brain/loading.tsx`, etc.) plus unrelated work | **Delete local.** Master plan §0C explicitly says "retire `feat/boots-command-center`" after 0C cleanup PRs ship. 0C shipped. |
| `feat/unify-home-with-proposals-entry` | local + remote; single commit `3bc0801` already shipped as PR **#106** (`0444a1a feat(home): unify dashboard with proposals entry, hide Contracts`) | **Delete local + remote.** Superseded — content already in `main`. |

Both branches confirm via diff that their contents are either already on `main` or unrelated to PR 5's scope. No lost work.

```bash
git branch -D feat/boots-command-center
git branch -D feat/unify-home-with-proposals-entry
git push origin --delete feat/unify-home-with-proposals-entry
```

(Confirm with Damara before pushing the remote delete.)

## PR 5 — `/proposals/new` two-column command center

Branch off fresh `main`: `feat/proposals-new-command-center`.

### Scope (from master plan §"PR 5", and matches `boots-home-page.png`)

**Modify**
- `app/proposals/new/page.tsx` — convert from `'use client'` to **server component**. Move all `useEffect`/`useState`/`localStorage`/`createBrowserClient` logic
  out into a child `'use client'` component. Server-fetch in parallel via `Promise.allSettled`:
  - profile (`full_name`, `active_org_id`, `completed_welcome_tour`) from `profiles` — `firstName` derived from `profiles.full_name`, **not** `user.user_metadata`
    (per master-plan hydration note)
  - `org_brain` rows for `hasBrainData` + readiness pct (reuse the formula from `/api/brain/readiness`; if duplication starts, factor `lib/brain-readiness.ts` —
    the master plan flagged this as the inflection point)
  - last 3 proposals joined with `page_views` for the "Recent Proposals" right-rail card

**Create**
- `components/ProposalCommandCenter.tsx` (`'use client'`) — owns the four action cards, catch-all input, welcome-banner localStorage, dismissal
- `components/ProposalReadinessRail.tsx` (server component) — Proposal Readiness card + Train Boots Brain card + Recent Proposals card. Right rail on desktop;
  collapses below the hero on mobile (mobile spec from `2026-04-29-operations-brain.md` §5).
- `__tests__/unit/pages/proposals-new-command-center.test.tsx`

**Action card destinations** (per master plan; current routes already exist for chat/notes — `app/proposals/new/chat`, `app/proposals/new/notes`):
- Chat with Boots (renamed from "Chat to Proposal") → `/proposals/new/chat`
- Paste Notes (renamed from "Notes to Proposal") → `/proposals/new/notes`
- Full-Service Draft (renamed from "Agent to Proposal") → `/generate`
- Build Template → `/templates/new` — **drop if hardening playbook §3.5 (templates feature) is still broken**; verify state at kickoff
- Upload Docs (new card) — **gate behind feature flag** until PR 6b (worker `extract_deal_brief` not built yet)

### Critical constraints (carry from PR 1/3)

- **Readiness formula is `/6`** — six content_types (`service, pricing, voice, case_study, proposal_pattern, company_profile`). PRD's `/5` is stale.
- **Header MUST NOT fetch readiness itself.** Server-fetch on page, pass `brainPct` to `<PortalHeader>` as a prop. (Already pattern from PR 3.)
- **`Cache-Control: private, max-age=60`** if any new readiness-shaped endpoint is added (none planned for PR 5).
- **No `proxy.ts` edits** (protected file). The widget's `PUBLIC_PATHS` duplication note from PR 1 only matters if a 2nd consumer needs gating — PR 5 doesn't.
- **`goToDashboard` redirect chain stays intact** (`/dashboard` → `/proposals/new`). Don't touch.

### Open questions to settle at PR 5 kickoff

1. **0B architecture decision** (chat/notes/upload/full-service flow unification — full convergence vs tiered intent vs two-mode). Drives whether action cards
   route to four distinct pages or one unified intake. Master-plan §"Phase 2" flagged this as still-open. **Need Damara's call before writing the cards.**
2. **Welcome-tour banner + first-time brain banner + floating widget reconciliation.** Three trust-ladder surfaces could collide on first load. Decide the priority
   ordering in the rail.
3. **Build Template card** — keep or drop per playbook §3.5 status.

## Critical files to re-read at PR 5 start

- `~/.claude/plans/claude-read-the-boots-templates-concurrent-lampson.md` §"PR 5" — source of truth
- `app/proposals/new/page.tsx` — current client implementation to split
- `app/proposals/new/chat/page.tsx`, `app/proposals/new/notes/page.tsx` — destination pages, confirm no breakage
- `app/api/brain/readiness/route.ts` — readiness shape to mirror server-side
- `components/PortalHeader.tsx` — `brainPct` prop plumbing (shipped PR 3)
- `components/FloatingReadinessWidget.tsx` — coexistence with rail
- `app/dashboard/page.tsx` — redirect target; do not modify the redirect

## Verification (end-to-end)

```bash
git checkout main && git pull origin main
git checkout -b feat/proposals-new-command-center
# ...implement...
npm run lint && npm run typecheck && npm test && npm run build   # all 4 must pass
```

Manual:
1. `npm run dev`, sign in, land on `/` → confirm redirect chain → `/proposals/new` renders server-side with rail.
2. View source: rail data must be in initial HTML (no client fetch waterfall).
3. Confirm `<PortalHeader>` shows correct `brainPct` (matches widget value).
4. Mobile viewport: rail collapses below hero per `boots-home-page.png` mobile spec.
5. Welcome banner respects `localStorage` dismissal across reloads.
6. Click each action card → routes correctly; **localStorage reads stay client-only** (don't break SSR).

## Follow-ups (DO NOT bundle into PR 5)

These are real but separate. Track as their own PRs after PR 5 merges:

1. **PR FU-A — Brain page simplification** (`fix/brain-page-simplify` or `feat/brain-page-bullet-cards`)
   - Target: `design-brain-page-simplified*.png` — bullet-only cards, no full-prose blocks
   - Modify: `app/brain/page.tsx`, `components/BrainSurface.tsx` (or whatever PR #248 introduced)
   - Probably means a new "expanded edit" view route or modal, instead of inline expanded prose on the card list
   - One PR, one logical change
2. **PR FU-B — Proposals list intelligence redesign** (`feat/proposals-list-intelligence`)
   - Target: `design-proposal-intel-screen.png` (Image #3) — Viewed count, Confidence %, status pills (Awaiting approval / Needs reply / Draft — missing pricing /
     Signed)
   - Surface: `app/proposals/page.tsx`
   - Requires: confidence column on proposals (verify schema), `page_views` aggregation, status derivation logic
4. **0B architecture decision** — needs Damara + Claude Design before PR 5 ships, or PR 5 ships with provisional routes and PR 8 retro-fits

## Recommended sequencing (revised)

1. (5 min) Delete the two stale branches.
2. (Damara + Claude Design) **0B.1 architecture call.** Recommendation: Option (B) Tiered intent.
3. (small PR) **0B.2** — `docs/architecture/proposal-flow-unified.md`.
4. (PR matching chosen option) **0B.3** — align chat/notes surfaces with the agreed flow.
5. (PR 5) `feat/proposals-new-command-center` — server-component conversion + rail.
6. (PR FU-A) Brain page simplification (`design-brain-page-simplified*.png`).
7. (PR FU-B) Proposals list intelligence (`design-proposal-intel-screen.png`).
8. PR 4, PR 2a, PR 2b per master plan order.

If Damara picks Option (B), steps 2–4 collapse to roughly one design session + one small PR — PR 5 can start within a day.
