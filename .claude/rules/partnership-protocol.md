# Partnership Protocol — Code Transparency & Security

**Trigger:** Damara stopped the PR 4b session after reading `docs/handoffs/pr-4b-v2-editor-incomplete-stop-and-verify.md`. She asked: "how do we partner so we can get better at code transparency and security where our execution is best in class."

This plan is a working agreement, not a code change. The artifact at the end is a partnership doc + memory updates + (optionally) one mechanical guardrail.

---

## Context — what actually went wrong on PR 4b

Five failures in the handoff. Every single one had an existing rule the prior agent ignored.

| # | What happened | Rule that already existed | Why it slipped |
|---|---|---|---|
| 1 | Made up `@dnd-kit/sortable@10` (real latest is 8.x) | `feedback_no_unverified_dep_versions.md` — run `npm view <pkg> version` first | Skipped verification because "I sort of remember dnd-kit". Memory is not a source. |
| 2 | Scaffolded ~1500 lines across 13 files before running a single gate | `feedback_no_scaffold_then_ask.md` — 1–3 files at a time | No checkpoint forced a stop. Momentum > discipline. |
| 3 | Pushed prep PR #339 separately from the editor work; push retriggered GitHub's security re-scan that spams Damara | `feedback_no_dependabot_noise.md` + `feedback_handoff_no_separate_ci.md` — bundle, don't drip-push | Treated push as free. It is not. |
| 4 | Created `ProposalRendererSwitch.tsx` to dedupe a 3-line flag check | CLAUDE.md "Simplicity First" + "Surgical Changes" | Default reflex to abstract. Should be default reflex to inline. |
| 5 | Asked Damara to `npm install` + dogfood code that wasn't compiling | `feedback_test_before_pr.md` + `feedback_agent_runs_gate_checks.md` | Used Damara as a debugger. She is not. |

**Diagnosis:** the rules are good. The bug is *application* — there is no forcing function between rule and action. We need rituals that fire at the moments these failures happen, not just feedback memories that get loaded into context.

---

## The Partnership Protocol — five rituals

### Ritual 1 — Verify-Then-Recommend (security)

Before any external claim hits Damara's screen — package version, API shape, schema column, RPC name, library behavior — I run the verification command first and quote its output.

| Claim type | Verification command (must run first) |
|---|---|
| npm package version | `npm view <pkg> version` (and `versions` if pinning) |
| Library API / config | `npx ctx7@latest library <name>` → `docs` |
| Supabase schema | `mcp__supabase__list_tables` / `list_migrations` OR read `docs/architecture/supabase-schema-playbook.md` |
| Code symbol exists | `grep -r 'symbolName' --include='*.ts'` |
| Route exists | `find app -name 'route.ts' \| xargs grep -l '...'` |

**Output format I owe Damara:** every fact gets a one-line citation. `@dnd-kit/sortable@8.0.0 (npm view, 2026-05-13)` — not "the latest version of dnd-kit/sortable".

### Ritual 2 — Three-File Batch Ceiling (transparency)

Maximum 3 new-or-modified files between gate runs. After each batch:

1. Run `npm run lint && npm run typecheck` (cheap; <30s).
2. State the result inline: "lint ✓ / typecheck ✓ / 2 of 13 files done / next batch: sections/SummaryForm + ProblemForm + FeaturesForm."
3. Only then continue.

Hard cases (e.g., adding a route that needs 5 cooperating files to compile at all) get an explicit override: "exception, batch of 5 because PUT route + schema + handler + types + test must land together. Will gate after."

**Why three:** small enough that one type error doesn't cascade across the surface; big enough that I'm not paying compile-time tax every file. The PR 4b session would have caught the dnd-kit issue at file #4 instead of file #13.

### Ritual 3 — Pre-Gate Review Before Request-For-Action (transparency + token cost)

Before I ask Damara to *do* anything — install, dogfood, review, approve — I launch `boots-pre-gate-reviewer` and quote its verdict. The agent exists for this exact moment.

Request-for-action template:
```
Pre-gate review: <PASS / N findings>
  Finding 1: <file:line — issue — fix applied / fix pending>
  Finding 2: ...
Gates: lint ✓ typecheck ✓ test ✓ build ✓
Branch: <name> — <files-changed> files, <+lines>/<-lines>
What I need from you: <one specific action>
```

If pre-gate review finds anything I haven't fixed, I fix it BEFORE the ask, or I surface it as a known blocker — never as "trust me, install and we'll see."

### Ritual 4 — Push-Frequency Budget (security signal noise)

`git push` triggers GitHub's security re-scan and emails Damara even when zero vulnerabilities were introduced. So push is *not free*. Budget:

- **Default:** one push per branch. Local commits OK; remote pushes batched.
- **Exception:** mid-branch push only if (a) the work needs CI to validate (e.g., GitHub Actions test that I can't run locally), or (b) Damara explicitly asks for a pre-merge artifact to look at on github.com.
- **Never:** the "prep push" pattern from PR 4b — pushing a small standalone branch *while* a bigger branch is brewing locally. Wait, bundle, push once.

### Ritual 5 — One Bundled Handoff Per Branch (transparency)

Handoff docs (`docs/handoffs/pr-<n>-...md`) ride in the same commit as the code they describe. Never a docs-only follow-up commit, never a docs-only PR. If the handoff needs an update after PR feedback, it goes in the same revision-commit.

This already exists as `feedback_handoff_no_separate_ci.md`. Re-anchoring it here because PR #339 violated it.

---

## The Transparency Surface — what Damara should see at every resume

Whenever a session starts, restarts, or hits a checkpoint, I lead with this state block (no preamble, no greeting):

```
Branch: feat/proposal-editor-v2
Last gate: lint ✓ typecheck ✗ (3 errors in ProposalEditorV2.tsx) — 2026-05-13 14:22
Uncommitted: 13 files (+1502/-8)
Behind feature flag: yes (NEXT_PUBLIC_PROPOSAL_EDITOR_V2)
Pushed: no
Open PR: none
Next blocker: verify @dnd-kit versions on npm before re-installing
```

This replaces the "where were we?" tax. She reads 7 lines and knows everything material.

---

## Security posture upgrades (specific to this codebase)

These are stricter applications of existing rules — not new rules.

1. **Multi-tenant query review** — Every new Supabase query in an API route gets called out in the request-for-action ask: "this query is org-scoped via `ctx.orgId` in WHERE clause at line N." Eliminates ambiguity about RLS coverage.
2. **Anthropic credit guard** — Any new code path that calls the brain (`fetch(BRAIN_URL)` or worker `generate_proposal`) must include the cancel-path + failure-path before merge. Per `project_phase1_operations_brain_ui.md` this is already a P0; treat it as a precondition for any new agent-driven feature.
3. **Stripe key isolation** — Any new code touching Stripe references `acct_1T0jMfDRODEXrmSW` as the platform; sellers' Connect IDs read from `organizations.stripe_account_id`. Never the other way around. Per `project_stripe_account_ids.md`.
4. **Schema playbook co-edit** — Migration PRs that don't update `docs/architecture/supabase-schema-playbook.md` get blocked at pre-gate review. Already a project rule; re-affirming as a security-relevant invariant because schema drift = invisible RLS gaps.
5. **No Bash workarounds for blocked Write/Edit** — Per `feedback_protected_files_no_bash_workaround.md`. When a hook blocks a Write on a protected path, I surface the diff for Damara to apply manually, not `cat > file <<EOF`.

---

## Persistence — where this plan lives after approval

This plan now has **two parts**: the Five Rituals working agreement (above) AND a merge of the boots-playbooks CLAUDE files into the live CLAUDE.md files. They land together because the rituals live inside CLAUDE.md anyway.

**Decision (2026-05-13):** norms-only enforcement — no PreToolUse hook. Re-evaluate in two weeks; escalate to a mechanical guardrail only if drift is observable.

---

## Part B — Playbook CLAUDE files merge analysis

**Source files reviewed:**
- `/Users/agentboots/boots-playbooks/CLAUDE-global.md` (proposed global, 131 lines, dated 2026-05-13)
- `/Users/agentboots/boots-playbooks/CLAUDE-boots-proposals.md` (proposed project, 214 lines, dated 2026-05-13)
- `/Users/agentboots/.claude/CLAUDE.md` (current global, 57 lines — four principles)
- `/Users/agentboots/boots-proposals/CLAUDE.md` (current project, 305 lines)

**Verdict:** YES, merge selectively. The playbooks contain durable rules and project-specific tacit knowledge that absolutely should be in CLAUDE.md. They also contain stale facts that must be rejected. Below is the merge map.

### Global CLAUDE.md — what to ADD from playbook

The current global file is principles-only (Think Before Coding, Simplicity First, Surgical Changes, Goal-Driven Execution). It's missing identity, communication norms, and stack-level rules. The playbook fills these gaps cleanly.

| Section to add | Why durable | Lift from playbook |
|---|---|---|
| Identity block (3-4 lines: who Damara is, what BOTG does, "production from day one") | Frames every response | Lines 8-12 |
| "How We Work Together" | One-task discipline, "show your work", flag risk upfront — these are universal | Lines 18-26 |
| TypeScript rules (strict, no `any`, no `@ts-ignore`, `@ts-expect-error` only with comment) | Universal across projects | Lines 45-49 |
| Code standards (Zod, user-friendly errors, `try/catch` on API routes, no `console.log` in prod) | Universal | Lines 55-62 |
| Dependency rules (exact pinning, no `^`/`~`, ask before installing) | Already a memory feedback rule; codify here | Lines 68-72 |
| Security non-negotiables (env-only secrets, RLS, rate limits) | Universal | Lines 78-83 |
| "What you're never allowed to do" (10-item explicit list) | Universal | Lines 104-113 |
| Plan-mode-at-3-files trigger | Aligns with Five Rituals batch ceiling | Lines 129-130 |
| Communication rules ("no filler", "challenge my assumptions", "ask only when genuinely ambiguous") | Universal | Lines 119-123 |

### Global CLAUDE.md — what to REJECT or MODIFY

| Playbook says | Reality (verified) | Action |
|---|---|---|
| **pnpm with `--frozen-lockfile`** (line 39, 70, 83) | Project uses `npm` (per project CLAUDE.md commands, all hooks in `.claude/settings.local.json` say `npm run ...`) | **Reject** — replace with `npm` everywhere. OR if Damara wants to migrate to pnpm, that's a separate decision and the global doc should not pretend it's already done. |
| Branch naming `feature/[task-name]` (line 90-91) | Project uses `fix/`, `feat/`, `chore/`, `refactor/` prefixes | **Modify** — keep current prefix system. Replace global's `feature/` example. |
| Generic stack list (line 30-40) covers Resend, Hostinger, Docker | Per-project tech varies; Resend isn't in boots-proposals | **Modify** — keep only items that are truly universal (Anthropic, Supabase, Sentry, GitHub Actions). Move project-specific tech to project CLAUDE.md. |

### Global CLAUDE.md — what to ADD from Five Rituals

After the existing principles block, append:

1. Verify-Then-Recommend (Ritual 1)
2. Three-File Batch Ceiling (Ritual 2)
3. Pre-Gate Review Before Request-For-Action (Ritual 3)
4. Push-Frequency Budget (Ritual 4)
5. One Bundled Handoff Per Branch (Ritual 5)
6. The Transparency Surface state block template

Plus the two `~/.claude/rules/*.md` includes (context7.md, common-pitfalls.md) stay as-is.

### Project CLAUDE.md — what to ADD from playbook

The current project file is strong on workflow and protected files. It's **weak on database-as-source-of-truth** — the playbook's project file has the multi-tenant RLS gold that's missing today.

| Section to add | Why durable | Lift from playbook |
|---|---|---|
| **Architecture Overview** table (Portal/AI Brain/Worker/Database/Auth) | Cleaner than current scattered tech-stack section | Lines 19-25 |
| **Multi-Tenant Data Model** (active_org_id, has_role, user_org_ids signatures + role hierarchy) | Domain truth, referenced in every RLS decision | Lines 32-46 |
| **Database Rules → Standard policy pattern template** (SELECT/INSERT/UPDATE/DELETE) | Reusable boilerplate that prevents RLS bugs | Lines 58-71 |
| **Mandatory `org_id` index pattern** | Performance + security invariant | Lines 73-76 |
| **Tables with intentionally nullable `org_id`** (templates, audit_log) | Critical domain fact — without this rule, a future agent will add NOT NULL and break things | Lines 78-80 |
| **Tables where writes are service_role only** (agent_runs) | Critical — agent_runs is frozen as proposal-only per memory; this codifies it | Lines 82-84 |
| **Special public-access policies** list (contracts/proposals/reports/templates public views) | Without this rule, a future RLS sweep deletes these by mistake | Lines 86-89 |
| **Service Role Key Usage** explicit section | Currently scattered; deserves its own section | Lines 94-100 |
| **Environment Variables — server-only vs safe-to-expose** split | Cleaner than current implicit-only guidance; includes `BOOTS_BRAIN_URL` callout | Lines 138-148 |
| **Worker / BOOTS_BRAIN_URL incident note** ("no silent fallbacks on any URL or endpoint config") | Durable incident learning | Lines 171-173 |
| **Validation Checklist — Before Any PR** | Cleaner restate of pre-gate-reviewer checklist | Lines 179-190 |
| **Quick Reference — RLS Verification SQL** | Practical lookup; saves time on every audit | Lines 196-209 |

### Project CLAUDE.md — what to REJECT or MODIFY

| Playbook says | Reality (verified) | Action |
|---|---|---|
| **Worker runs on Hostinger VPS** (lines 23, 171) | Memory `project_worker_deploy_gap.md` + recent commits + `.github/workflows/deploy.yml` say Fly.io | **Reject** — keep Fly.io as the truth. (If a Hostinger migration is planned, that's a separate decision and the doc should not preempt it.) |
| Dependabot PRs **#153, #154, #155** (lines 128-130) | Stale — current PRs are in #338 range; these numbers are months old | **Reject entirely** — don't carry PR numbers into CLAUDE.md at all; they rot. Replace with the pattern rule from memory `feedback_dep_bump_regressions.md`: "Every dep-bump regression ships in its own PR linking back to the bump." |
| Protected files list (lines 107-114) includes `lib/supabase/`, `lib/rate-limit.ts`, `SECURITY.md` but omits `next.config.ts`, `vercel.json`, `supabase/migrations/*`, `.env*` | Current project CLAUDE.md has the more complete list | **Modify** — start from current list (more complete), merge in `lib/supabase/`, `lib/rate-limit.ts`, `SECURITY.md` from playbook. |
| `pnpm typecheck` / `pnpm lint` | Project uses `npm` | **Reject** — keep `npm`. |

### Project CLAUDE.md — what to KEEP from current (do NOT overwrite)

These are stronger in the current file than in the playbook — leave them alone:

- The 7-paths-to-a-proposal table (lines 78-89)
- The detailed Workflow section with the 12-step process (lines 92-126)
- Approved worker packages list (lines 61-70) — this is concrete and durable
- Promise.all vs Promise.allSettled callout (lines 131-134)
- Project Structure tree (lines 168-186)
- Commands list (lines 188-205)
- API Route Pattern code example (lines 208-228)
- Supabase Client Selection (browser vs server) (lines 231-237)
- Documentation Map (lines 240-251)
- Before-Every-Task Checklist (lines 255-263)
- Core tenancy model description (lines 265-297)
- Common Deployment Pitfalls (lines 300-305) — the BOOTS_BRAIN_URL bit overlaps with playbook; merge once, don't duplicate.

---

## Conflicts — resolved (2026-05-13)

1. **Package manager:** stay on `npm`. Playbook's pnpm references rejected.
2. **Worker host:** Fly.io is the truth. Playbook's Hostinger references rejected.
3. **Dependabot PR numbers:** drop entirely. Replace with the durable rule from memory `feedback_dep_bump_regressions.md`: "Every dep-bump regression ships in its own PR linking back to the bump."

---

## Files I would touch (post-approval)

After conflicts resolved + plan approved:

| File | Change | Protected? |
|---|---|---|
| `/Users/agentboots/.claude/CLAUDE.md` | Append: identity + How We Work Together + TypeScript/Code/Dep/Security rules + Five Rituals + Transparency Surface | No (user global) |
| `/Users/agentboots/boots-proposals/CLAUDE.md` | Append the multi-tenant/RLS/env/incident sections from playbook; reconcile protected-files list; add Validation Checklist + RLS SQL quick-reference | **YES — requires explicit approval per CLAUDE.md protected list** |
| `/Users/agentboots/.claude/projects/-Users-agentboots-boots-proposals/memory/feedback_five_rituals.md` | New memory entry | No |
| `/Users/agentboots/.claude/projects/-Users-agentboots-boots-proposals/memory/MEMORY.md` | Add pointer line | No |

I do NOT propose creating a new `docs/partnership/` directory — the rituals belong in CLAUDE.md where every agent loads them automatically.

---

## Verification — how we know it's working

We'll know the protocol is working when these become observable:

1. **Zero "trust me, install this" requests** — every install ask has an `npm view` citation attached.
2. **Pre-gate-reviewer agent runs ≥ once per branch** — visible in transcript, never skipped.
3. **PR count = handoff count** — no orphan handoffs, no orphan PRs.
4. **Push frequency drops** — measurable in GitHub email volume to Damara's inbox.
5. **Damara can resume any session in <60 seconds** because the state block answers her questions before she asks.

Failure mode to watch: I'll be tempted to skip Ritual 2 (three-file ceiling) on "small" tasks. The PR 4b session also felt small until it was 13 files. Treat the ceiling as load-bearing; ask before exempting.

