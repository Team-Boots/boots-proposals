# Web Session Workflow — User Guide

**Audience:** Damara (and any future operator working on `boots-proposals`).
**Purpose:** How to ship changes using Claude Code on the web sessions as your default, while keeping local development as a fallback for specific cases.

---

## TL;DR

| Want to… | Use |
|---|---|
| Ship a backend / API / lib / test / config change | **Web session** |
| Read code, ask Claude questions about the codebase | **Web session** |
| Review a Dependabot or other PR | **Web session** |
| Iterate visually on a UI component with hot reload | **Local** + check Vercel preview on PR |
| Run a one-off script against production data | **Local** |
| Verify a Stripe / Supabase secret rotated correctly | **Local** (the secret is on your machine) |

Default to web. Drop to local only when the bullet on the right specifically applies.

---

## The mental model

Three environments, three roles:

1. **Your laptop** — where the editor and your local `.env.local` live. Optional dev server for visual UI work.
2. **Claude Code on the web (sandbox)** — disposable container, boots from latest `main`, auto-installs deps via SessionStart hook. This is your new default work surface.
3. **GitHub + Vercel** — source of truth for code (`main`) and live previews (per-PR + production).

The web sandbox is **stateless between sessions**. Every session starts from a clean checkout. That's the feature, not a bug — it eliminates the "I'm out of sync" problem permanently.

---

## Starting a web session

You don't need to do anything special. When you open a web session:

1. The harness clones the repo into a fresh container.
2. The `SessionStart` hook fires (`.claude/hooks/session-start.sh`):
   - Installs root npm deps (~30–40s cold, near-instant on resume).
   - Installs worker npm deps.
3. You see `[session-start] done.` in the harness output.
4. You can immediately run `npm run lint`, `npm test`, `npm run build`, etc.

**If the hook doesn't fire** (rare — usually a harness hiccup): run `npm install && cd worker && npm install && cd ..` manually. The rest of the workflow is identical.

---

## The standard workflow (every change)

This matches what `CLAUDE.md` requires. It's the same workflow you'd do locally — just executed in the sandbox.

```
1. git checkout main && git pull origin main
2. git checkout -b <type>/<short-name>
3. Make changes — one logical change per branch
4. Run all four gates:
     npm run lint && npm run typecheck && npm test && npm run build
5. All four must pass. Don't weaken safety checks to make the build pass.
6. git add <specific files>     # never `git add .` or `-A`
7. git commit -m "type: description"
8. git push -u origin <branch>
9. Open a draft PR
10. Wait for CI green + Vercel preview link
11. Review preview, mark PR Ready for review
12. Damara approves → merge → main auto-deploys
```

Branch prefixes: `fix/`, `feat/`, `chore/`, `refactor/`, `docs/`, `test/`, `ci/`.

---

## Common operations — how each one looks now

### Reviewing a Dependabot PR

1. Open a web session against the Dependabot branch (or against `main`, then check out the PR branch with `git fetch origin pull/<num>/head:dependabot-XXX && git checkout dependabot-XXX`).
2. Run gates locally in the sandbox: `npm run lint && npm run typecheck && npm test && npm run build`.
3. If it's a security-relevant package (anything in the "Approved worker packages" list in `CLAUDE.md`, or anything touching auth / Stripe / Supabase), read the changelog before merging.
4. If gates pass and the change looks safe, merge via GitHub.
5. The next session will pick up the new lockfile automatically.

### Schema migration

1. **Read `docs/architecture/supabase-schema-playbook.md` first.** It's the source of truth.
2. Branch off main in a web session.
3. Write the migration in `supabase/migrations/`.
4. Update the playbook in the same PR (required by CLAUDE.md — schema-doc co-edit rule).
5. Update `lib/database.types.ts` if column shapes changed.
6. Gates → PR → review → merge.

### UI / frontend change

The honest tradeoff: web sessions don't give you live `npm run dev` + hot reload.

**Option A — small UI tweak (single component, deterministic):**
- Edit in the web session, push, watch the Vercel preview deploy build (usually 1–3 min), click the preview link on the PR.

**Option B — large UI iteration (lots of visual back-and-forth):**
- Open locally with `npm run dev`. Use the web session in parallel for code review or backend work on the same branch.
- Push when you're done iterating.

**Either way:** the PR still needs to pass gates and produce a Vercel preview before merge.

### Bug fix

1. Web session, branch off main.
2. Write a failing test first (Vitest, in `__tests__/`).
3. Fix the code until the test passes.
4. Run full gates.
5. PR, review, merge.

### Quick exploratory question ("how does X work in this codebase?")

Just ask in a web session. No branch needed. The session reads `main` by default, so you're always looking at current code. Close the session when done — nothing persists.

---

## Secrets & env vars

| Lives where | Used for |
|---|---|
| **Your laptop's `.env.local`** | Local `npm run dev`, local one-off scripts |
| **Claude Code on the web settings** | Anything the sandbox needs at runtime (rare — gate commands usually don't need secrets) |
| **Vercel project env vars** | Production runtime and preview deployments |
| **GitHub Actions secrets** | CI gate commands (`SENTRY_AUTH_TOKEN`, etc.) |

**Rule of thumb:** never paste a secret into the chat window. If a sandbox session needs a secret, add it to the web settings, not to a file.

The protected files list in `CLAUDE.md` includes all `.env*` files. The hook does not touch them.

---

## Troubleshooting

### "There are uncommitted changes" stop-hook complaint

Almost always one of two things:

- **`package-lock.json` has a one-line `fsevents` diff.** Platform noise — npm re-stamps `"dev": true` on the macOS-only entry when running on Linux. Discard with `git restore package-lock.json`.
- **`.claude/settings.local.json` has a new permission entry.** The harness auto-records approved bash commands. That file is local-only and protected per CLAUDE.md. Discard with `git restore .claude/settings.local.json`.

If something *real* is uncommitted (your work in progress), commit it on a branch and PR it. Never discard real work.

### Stale branch after a PR merged

If you stay in a session after merging a PR, your local branch is stale. Get current with:

```
git checkout main && git pull origin main
git checkout -b <next-branch>
```

If you have local changes, you'll need to `git restore` or `git stash` them first.

### Build fails on Vercel but passed locally / in sandbox

Read the failure carefully. Common causes:
- Missing env var in Vercel settings (`SENTRY_AUTH_TOKEN`, Supabase keys, etc.).
- Server-side code that throws on a missing env var at build time. **Do not remove the throw to fix the build** — find a scoped fix (see CLAUDE.md "Common Deployment Pitfalls").
- ESM bundling error on an external package. Fix by adding to `serverExternalPackages` in `next.config.ts` (needs approval — `next.config.ts` is protected).

### Hook didn't run / deps missing

Symptom: `npm: command not found`-style errors, or modules missing.

Quick fix in the session: `cd $CLAUDE_PROJECT_DIR && npm install --no-audit --no-fund && cd worker && npm install --no-audit --no-fund && cd ..`

If it happens repeatedly across sessions, the hook is broken. Open a PR to fix `.claude/hooks/session-start.sh`.

---

## What's different from before

| Concern | Before (local-only) | Now (web-default) |
|---|---|---|
| Setup per session | 30–90s of friction + branch confusion | Hook auto-runs, ~30s cold / ~5s warm |
| Working on stale code | Common (forgotten `git pull`) | Impossible — sandbox always clones latest |
| Multiple branches in parallel | Stash/restash/restart server | Open multiple web sessions |
| Visual UI iteration | Hot reload, instant | Preview deploys, ~2 min per push |
| Dependabot review | Same workflow | Same workflow |
| CI gates | Same (`lint && typecheck && test && build`) | Same |
| Branch protection | Same | Same |
| Schema playbook rules | Same | Same |
| Secrets in `.env.local` | On your machine | Not in sandbox — use sandbox settings or skip |
| Blast radius of a malicious dep | Reaches your laptop | Contained to the sandbox |

---

## What did not change

These are still governed by `CLAUDE.md` and apply everywhere:

- Protected files list (cannot modify without approval).
- Forbidden patterns (no `ignoreBuildErrors`, no hardcoded secrets, no `--no-verify`, etc.).
- One change per branch; no batching.
- PR-required workflow; no direct pushes to `main`.
- Schema playbook is the source of truth for DB shape.
- The four gate sequence must pass before merge.
- Damara approves all PRs.

---

## Quick reference card

```
# start a change
git checkout main && git pull origin main
git checkout -b feat/my-thing

# work, then verify
npm run lint && npm run typecheck && npm test && npm run build

# ship
git add <files>
git commit -m "feat: short description"
git push -u origin feat/my-thing
# open draft PR via GitHub UI or MCP

# after CI green + preview check
# mark ready for review → Damara approves → squash merge

# when stop hook complains about uncommitted changes
git status
git diff <file>           # confirm it's drift, not real work
git restore <file>        # discard drift only
```
