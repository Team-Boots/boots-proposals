# Phase 1 — Operations Brain UI — Session Handoff

> **Pick-up note for the next session:** PR 1 is open and awaiting Damara review. Do NOT start PR 3 until PR 1 is merged to `main`. Read this file top-to-bottom before any work.

---

## Where we are (as of 2026-04-30)

**Phase 0 (DB hardening, issue #237):** ✅ COMPLETE — see memory `project_phase0_db_hardening.md`.

**Phase 1 (Operations Brain UI):** 🟡 IN FLIGHT.

| PR | Status | Branch / # | What |
|----|--------|------------|------|
| PR 1 | 🟡 Open, awaiting review | `feat/brain-readiness-widget` / **#246** | `/api/brain/readiness` + `FloatingReadinessWidget` mounted in layout |
| PR 3 | ⬜ Next | — | `/brain` route + PortalHeader Brain nav button with `brainPct` prop |
| PR 5 | ⬜ | — | `/proposals/new` two-column layout (server-component conversion + readiness rail) |
| PR 4 | ⬜ | — | Public client portal decision page (anonymous approve endpoint, rate-limited) |
| PR 2a | ⬜ | — | Analytics: stat cards + automation suggestions |
| PR 2b | ⬜ | — | Analytics: deal intelligence table + section engagement |

**Recommended order:** PR 1 → PR 3 → PR 5 → PR 4 → PR 2a → PR 2b. Each is its own branch off `main`. Do not bundle.

---

## Next action: PR 3 — `/brain` route + PortalHeader Brain nav

Start this only after PR #246 merges. Branch: `feat/brain-page-and-nav` off `main`.

### Scope (PR 3)

**Create:**
- `app/brain/page.tsx` — server component, `dynamic = 'force-dynamic'`. Fetches readiness server-side via the same shape as `/api/brain/readiness` (factor the calculation into a shared util if duplication starts). Renders 6 content-type cards with breakdown booleans.
- `app/brain/loading.tsx` — skeleton.
- `__tests__/unit/pages/brain-page.test.tsx`

**Modify:**
- `components/PortalHeader.tsx` — extend the `ActiveTab` union (currently `'dashboard' | 'proposals' | 'clients' | 'services' | 'contracts' | 'reports' | 'templates'` per `components/PortalHeader.tsx:11`) with `'brain'`. Insert Brain button between Home (Dashboard) and Proposals. Rename "Template Library" label to "Templates". Add optional `brainPct?: number` prop with badge. **Do NOT change `goToDashboard`** — the `/dashboard` redirect is load-bearing.
- `__tests__/unit/components/PortalHeader.test.tsx` — extend the filter list at `:88` (currently `['Services', 'Clients', 'Proposals']` for non-enterprise) to include `'Home'`, `'Brain'`, `'Templates'`. Update both order assertions. Add tests for the `brainPct` badge.

### Critical: header MUST NOT fetch readiness itself

PortalHeader accepts `brainPct` as a prop from each page's server fetch. A client fetch from the header would N+1 across every authenticated page. The pattern: every page that renders PortalHeader does a parallel `Promise.allSettled` server-fetch and passes the value down.

### Drop from scope

`source_attribution` "pending approvals" banner — table exists but `agent_role` marks USAGE not approval state. Defer to a properly designed memory-approval workflow.

### Open question to settle at kickoff

**Build Template card on `/proposals/new` (PR 5 — relevant later):** keep or drop? Depends on whether hardening playbook 3.5 ("templates feature broken in portal UI") is fixed before PR 5 ships. Verify state when planning PR 5.

---

## What PR 1 already established (decisions baked in)

These are settled — do not re-litigate:

1. **Readiness formula is `/6`** — matches DB `CHECK` constraint on `org_brain.content_type` (`service, pricing, voice, case_study, proposal_pattern, company_profile`). PRD's `/5` is stale.
2. **`Cache-Control: private, max-age=60`** on `/api/brain/readiness` — `private` is a tenancy guard. Tested explicitly. Any future readiness endpoint must follow the same pattern.
3. **`PUBLIC_PATHS` / `PUBLIC_PREFIXES` are duplicated inline** in `FloatingReadinessWidget` rather than imported from `proxy.ts` (protected file). If a 2nd consumer needs the same gating in PR 3+, **extract to `lib/public-paths.ts` at that point** rather than copying again. Don't touch `proxy.ts`.
4. **Widget links to `/brain` directly** — that route 404s until PR 3 ships, accepted as transient state.
5. **Layout-level client components** are imported directly (not via `next/dynamic({ ssr: false })`) because `app/layout.tsx` is a Server Component and Next.js 16 disallows that pattern in server components.
6. **`app/api/settings/brain/route.ts:7-13` only exposes 5 manual content_types** (no `company_profile` — auto-set by the brain pipeline). Manual entry alone caps readiness at 83%; this is the correct UX signal, not a bug.

---

## Project rules (binding)

From `~/.claude/CLAUDE.md` and `boots-proposals/CLAUDE.md`. Violations are bugs.

- **One logical change per PR.** Don't bundle.
- **Always read a file before writing to it.** No batched writes ahead of reads.
- **No `any`, no `@ts-ignore`, no `ignoreBuildErrors`, no `eslint-disable` for security code.**
- **Stage specific files.** Never `git add .` or `git add -A`.
- **All four checks must pass before push:** `npm run lint && npm run typecheck && npm test && npm run build`.
- **Branch naming:** `feat/`, `fix/`, `chore/`, `refactor/`. Imperative commit messages.
- **Never push to main. Never force-push. Never `--no-verify`.**
- **Protected files** (need explicit Damara approval to touch): `CLAUDE.md`, `.claude/agents/*`, `.claude/settings.local.json`, `.env*`, `next.config.ts`, `proxy.ts` (the auth middleware), `.github/workflows/*`, `vercel.json`, `supabase/migrations/*`, `package.json`.

---

## Critical files to re-read at start of next session

Before writing PR 3, read these:

- `~/.claude/plans/claude-read-the-boots-templates-concurrent-lampson.md` — **master Phase 1 plan** (sections "PR 3" and "PR 5"). Source of truth for PRs 3–8.
- `~/.claude/projects/-Users-agentboots-boots-proposals/memory/project_phase1_operations_brain_ui.md` — Phase 1 progress tracker.
- `~/.claude/projects/-Users-agentboots-boots-proposals/memory/MEMORY.md` — auto-loaded; scan for relevant feedback memories.
- `components/PortalHeader.tsx` — the header you'll extend.
- `__tests__/unit/components/PortalHeader.test.tsx` — the test fixture filter list at `:88` to extend.
- `app/dashboard/page.tsx` (or whatever first page renders PortalHeader) — see how `brainPct` prop should be plumbed from server-fetch.
- `app/api/brain/readiness/route.ts` (just shipped) — re-use shape if you decide to factor a shared util.

---

## Verification commands (use every PR)

```bash
git checkout main && git pull origin main
git checkout -b feat/<short-name>
# ...do work, one logical change...
npm run lint && npm run typecheck && npm test && npm run build
# all four green
git add <specific-files>
git commit -m "feat: ..."
git push -u origin <branch>
gh pr create --title "..." --body "..."
```

---

## Phase 2 (post Phase 1) — heads-up only, do not start

After all 6 Phase 1 PRs merge, Phase 2 is 4 more PRs (PR 6a, 6b, 7, 8 — schema + worker for `extract_deal_brief` + ProposalEditor pre-fill). Master plan has the full spec.

**0B.1 architecture decision is still open** (full convergence vs tiered intent vs two-mode for chat/notes/upload/full-service flow unification). It drives PR 5 action card destinations and PR 8's generate-proposal payload. Damara needs to settle this with Claude Design before PR 5 ships.

---

## How to pick up next session — exact prompt to use

> "Read `~/.claude/plans/we-are-ready-to-lexical-lightning.md`. Confirm PR #246 has merged to main (`gh pr view 246 --json state`). If merged, pull main and plan PR 3 (`/brain` route + PortalHeader nav). If not merged, wait for review feedback or address it."
