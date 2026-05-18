# Damara's Playbook

Your personal ops manual for working with the Boots Proposal System and the agent team.
This is your source of truth. When in doubt, come back here.

---

## Table of Contents

1. [How PRs Work](#1-how-prs-work)
2. [Talking to the Agent Team](#2-talking-to-the-agent-team)
3. [Dev vs Prod Safety](#3-dev-vs-prod-safety)
4. [The DOs and DON'Ts](#4-the-dos-and-donts)
5. [Vercel + Cloudflare + GitHub](#5-vercel--cloudflare--github)
6. [Emergency Procedures](#6-emergency-procedures)
7. [Glossary](#7-glossary)
8. [Remote Work Runbook](#8-remote-work-runbook)

---

## 1. How PRs Work

A PR (Pull Request) is how every change gets from "idea" to "live on the website." Nothing goes
straight to production. Everything goes through this pipeline.

### The Lifecycle

```
You have an idea
    |
    v
Ace creates a branch (a copy of the code to work on safely)
    |
    v
Ace writes the code on that branch
    |
    v
Ace runs all 4 checks: lint, typecheck, tests, build
    |
    v
Ace pushes the branch to GitHub
    |
    v
Ace creates a PR (a request to merge that branch into main)
    |
    v
GitHub Actions runs the checks again automatically (CI pipeline)
    |
    v
You see a green checkmark or red X on the PR page
    |
    v
You review the PR on GitHub (look at the "Files changed" tab)
    |
    v
You click "Merge pull request" (or ask Ace to fix something first)
    |
    v
Vercel auto-deploys to production
```

### What You Do at Each Step

| Step | What to do | Where |
|------|-----------|-------|
| **Review the diff** | Click "Files changed" tab on the PR page | GitHub |
| **Check CI status** | Look for the green checkmark at the bottom of the PR | GitHub |
| **Check the preview** | Click the Vercel preview link in the PR comments | Browser |
| **Merge** | Click the green "Merge pull request" button | GitHub |
| **Verify** | Visit boots-proposals.vercel.app and check the change is live | Browser |

### How to Read a Diff

On the "Files changed" tab you'll see:
- **Green lines** = code that was added
- **Red lines** = code that was removed
- **File renames** show as `old/path → new/path` (like you saw on PR #16)
- **No-change renames** mean the file just moved — no code was actually modified

You don't need to understand every line. Focus on:
- Does the summary in the PR description match what you asked for?
- Are there any files being changed that shouldn't be? (check against the protected files list in CLAUDE.md)
- Is CI green?

### Your Current PR: #16

This is the file rearrangement revert. Here's exactly what to do:

1. Go to: https://github.com/BootsAgentAI/boots-proposals/pull/16
2. Check that the CI pipeline shows green (bottom of the PR page)
3. Click "Files changed" — you'll see mostly file moves (renames), very few code changes
4. When CI is green and you're satisfied, click "Merge pull request"
5. After merge, Vercel will auto-deploy. Wait 2-3 minutes.
6. Visit boots-proposals.vercel.app/docs — it should show your docs section
7. Visit boots-proposals.vercel.app/blog — should show blog posts

---

## 2. Talking to the Agent Team

You have four agents. Think of them like a small dev team where each person has a specific job.

### Quick Reference

| When you need... | Call... | Example phrase |
|-----------------|---------|---------------|
| Code written, bugs fixed, features built | **Ace** | "Ace, fix the login redirect bug" |
| Tests written for new/changed code | **Jerry** | "Jerry, write tests for the new pricing page" |
| Everything checked before we ship | **Tom** | "Tom, are we good to push?" |
| Security review before merging auth/API changes | **Security Reviewer** | "Review this PR for security issues" |

### How to Call Them

In Claude Code, type: `@agent-name` and describe what you need. For example:

- `@ace-lead-engineer fix the spinner that never stops after proposal generation fails`
- `@jerry-test-writer write tests for the proposals API routes`
- `@tom-the-tester run QA on the current changes`
- `@security-reviewer review this PR for OWASP issues`

### Ace (Lead Engineer)

Ace is your go-to for everything code-related. He's the one who:
- Writes features, fixes bugs, refactors code
- Makes architecture decisions (which layer to change, how to structure data)
- Coordinates Jerry and Tom automatically after making changes
- Creates branches, commits, pushes, opens PRs (with your approval)

**What Ace does before writing any code:** States what he's going to do, why, what could break, and what the smoke test is. If he doesn't do this, ask him to.

**When NOT to call Ace:** When you only need tests (call Jerry) or only need a QA check (call Tom).

### Jerry (Test Writer)

Jerry writes test cases. He doesn't run them — that's Tom's job. Jerry:
- Writes Vitest unit tests and Playwright e2e tests
- Writes regression tests when bugs are fixed (so they don't come back)
- Identifies gaps in test coverage

**Typical flow:** Ace writes code → Jerry writes tests → Tom runs everything.

### Tom (QA Runner)

Tom is your quality gate. Before anything ships, Tom:
- Runs all tests, linting, type checking, and the build
- Generates a QA report (pass/fail for each check)
- Tells you which deployment targets a change requires (Vercel, Fly.io, Supabase)
- Creates a smoke test checklist based on what changed

**When to call Tom:** Before any merge. Before any deployment decision. When you want to know "are we good?"

### Security Reviewer

The security reviewer audits code for vulnerabilities. Call them when:
- A PR touches authentication, authorization, or session handling
- A PR touches billing, payments, or Stripe integration
- A PR adds or modifies API routes
- A PR changes middleware or database policies (RLS)
- Before any production deployment of security-sensitive changes

### The Typical Workflow

For a feature or bug fix:
```
1. You describe what you need to Ace
2. Ace investigates, states the plan, writes the code
3. Ace calls Jerry to write tests
4. Ace calls Tom to run QA
5. Ace pushes the branch and creates a PR
6. (If auth/API/billing changed) Security reviewer audits the PR
7. You review and merge
```

For a quick check:
```
1. "Tom, are we good to push?" — Tom runs all checks and reports back
```

---

## 3. Dev vs Prod Safety

The dev environment exists so you never accidentally break production. Here's how the separation works.

### The Three Environments

| Environment | When it runs | Database | Stripe | URL |
|-------------|-------------|----------|--------|-----|
| **Development** | `npm run dev` on your laptop | Supabase dev branch | Test mode (fake money) | localhost:3000 |
| **Preview** | Every PR automatically | Supabase dev branch | Test mode (fake money) | random-name.vercel.app |
| **Production** | After merging to main | Supabase production | Live mode (real money) | portal.bootsagentai.com |

### What This Means for You

- **Preview deployments are your best friend.** Every PR gets its own preview URL. You can click around, test things, and nothing touches production.
- **Stripe test mode** means you can test billing flows without charging real credit cards. Test card number: `4242 4242 4242 4242`, any future date, any CVC.
- **Supabase dev branch** is a separate database. Test users, test data, test proposals — all isolated from real customer data.

### Vercel Environment Variables

Vercel scopes secrets to environments. This is why dev and prod use different databases automatically:

| Variable | Production | Preview/Dev |
|----------|-----------|-------------|
| SUPABASE_URL | Live project URL | Dev branch URL |
| SUPABASE_ANON_KEY | Live anon key | Dev branch anon key |
| STRIPE_SECRET_KEY | `sk_live_*` | `sk_test_*` |
| STRIPE_PRICE_IDS | Live price IDs | Test price IDs |

You don't need to do anything — Vercel handles the switching. Just make sure changes go through PRs and the right env vars are used automatically.

### The Safety Net

```
Your code changes → Branch → PR → Preview deployment (safe to test)
                                        |
                              Looks good? → Merge → Production (real users see it)
                              Looks bad?  → Fix on the branch, push again, new preview
```

---

## 4. The DOs and DON'Ts

Hard-won lessons. Every DON'T on this list comes from something that actually happened.

### DO

| Do | Why |
|----|-----|
| **Always work on a branch** | Branches are safe sandboxes. Main is production. |
| **Always check CI is green before merging** | The green checkmark means lint, typecheck, tests, and build all passed. |
| **Always use the preview URL to test** | Preview deployments let you see exactly what production will look like. |
| **Always tell Ace what you want before he codes** | "Say it before we build it" prevents wasted work. |
| **Always ask Tom to check before shipping** | Tom catches what you miss. That's his job. |
| **Keep sessions focused on one task** | Multiple sessions working on overlapping code = merge conflicts and confusion. |
| **Ask Ace to explain if you don't understand** | There are no dumb questions. Understanding prevents bad approvals. |

### DON'T

| Don't | Why | What happened |
|-------|-----|---------------|
| **Don't rearrange the `app/` folder structure** | Next.js routes are determined by file paths. Moving files = changing URLs. | The "rearranged files" commit broke every route and took 5 sessions to diagnose. |
| **Don't let multiple sessions edit the same files** | Two sessions making changes to the same code = conflicts and overwritten work. | Multiple sessions tried to fix /docs by editing middleware.ts without coordinating. |
| **Don't merge without checking CI** | A red X means something is broken. Merging it makes production broken. | — |
| **Don't edit files directly on GitHub** | Small typo fixes are fine, but code changes bypass linting, typechecking, and tests. | — |
| **Don't approve changes you don't understand** | If Ace says "I need to modify middleware.ts" and you don't know what that means, ask him to explain. | — |
| **Don't skip the preview deployment** | "It works locally" doesn't mean it works on Vercel. Always check the preview. | — |
| **Don't share env files or secrets in chat** | API keys in chat history = security risk. Use env vars exclusively. | — |
| **Don't force-push or reset branches** | These destroy git history. If something went wrong, create a new branch instead. | — |

### The Golden Rule

**If you're about to do something and you're not sure if it's safe: ask Ace first.**
That's literally what he's there for.

---

## 5. Vercel + Cloudflare + GitHub

These three services work together to get your code from GitHub to your users' browsers.

### How Deployment Works

```
GitHub (your code lives here)
    |
    | Vercel watches GitHub for changes
    v
Vercel (builds and hosts your website)
    |
    | Cloudflare sits in front as a shield
    v
Cloudflare (security + CDN)
    |
    v
portal.bootsagentai.com (what your users see)
```

### GitHub

**What it does:** Stores your code, tracks changes, runs CI checks on PRs.

**What you do there:**
- Review PRs (Files changed tab)
- Merge PRs (green "Merge pull request" button)
- Check CI status (green checkmark or red X)

**Key URLs:**
- Repository: https://github.com/BootsAgentAI/boots-proposals
- Pull requests: https://github.com/BootsAgentAI/boots-proposals/pulls

### Vercel

**What it does:** Builds your Next.js app and serves it to the internet. Handles SSL, CDN, and serverless functions.

**Automatic behavior:**
- Every push to a branch = preview deployment (safe, temporary)
- Every merge to main = production deployment (live, real users)
- Preview URLs look like: `boots-proposals-abc123.vercel.app`
- Production URL: `boots-proposals.vercel.app`

**What you do there:**
- Check deployment status in the Vercel dashboard
- View deployment logs if something fails
- Manage environment variables (Settings > Environment Variables)

### Cloudflare

**What it does:** Sits between Vercel and your custom domain (portal.bootsagentai.com). Provides:
- DDoS protection (blocks attacks)
- CDN (serves your site faster from locations worldwide)
- SSL certificate management
- Bot protection

**Important:** Cloudflare can sometimes block legitimate traffic, including automated testing tools. If something works on `boots-proposals.vercel.app` but not on `portal.bootsagentai.com`, Cloudflare is likely the cause.

**Bypass for testing:** Use `boots-proposals.vercel.app` instead of the custom domain when you need to test without Cloudflare interference.

### The CI Pipeline

When you open a PR, GitHub Actions automatically runs these four checks:

| Check | What it does | Command |
|-------|-------------|---------|
| **Lint** | Checks code style and catches common mistakes | `npm run lint` |
| **Typecheck** | Verifies TypeScript types are correct | `npm run typecheck` |
| **Test** | Runs all Vitest unit tests | `npm test` |
| **Build** | Compiles the entire app to make sure it can deploy | `npm run build` |

All four must pass (green checkmark) before you merge. If any fails (red X), click on it to see what went wrong and ask Ace to fix it.

---

## 6. Emergency Procedures

Something broke in production. Don't panic. Follow these steps.

### Step 1: Confirm It's Actually Broken

- Visit `boots-proposals.vercel.app` (bypasses Cloudflare)
- Try the specific page or feature that's reported broken
- Check if it's a Cloudflare issue (works on vercel.app but not on portal.bootsagentai.com?)

### Step 2: Check What Changed Recently

Ask Ace: "What was the last thing deployed to production?"

Or check yourself:
- Go to https://github.com/BootsAgentAI/boots-proposals
- Click "commits" on the main branch
- The most recent commit is what's currently deployed

### Step 3: Decide on Action

| Situation | Action |
|-----------|--------|
| **Last merge broke something** | Ask Ace to create a revert PR (undoes the last change) |
| **It's a Cloudflare issue** | Check Cloudflare dashboard, may need to adjust page rules |
| **It's a Supabase issue** | Check Supabase dashboard for database status |
| **It's a Stripe issue** | Check Stripe dashboard for webhook failures |
| **Not sure what's wrong** | Ask Ace to investigate with systematic debugging |

### Step 4: Fix It

```
1. Ace creates a hotfix branch from main
2. Ace fixes the issue
3. Tom runs QA
4. You review and merge the PR
5. Vercel auto-deploys the fix
```

### Step 5: Post-Mortem

After the fire is out, ask Ace: "What caused this and how do we prevent it next time?"
Add any new lessons to the DON'Ts list in this playbook.

### Key Dashboard URLs

| Service | URL |
|---------|-----|
| Vercel | https://vercel.com/team/teamboots (check deployments) |
| Supabase | https://supabase.com/dashboard (check database) |
| Stripe | https://dashboard.stripe.com (check payments) |
| GitHub Actions | https://github.com/BootsAgentAI/boots-proposals/actions (check CI) |
| Sentry | https://boots-on-the-ground-ai.sentry.io (check errors) |

---

## 7. Glossary

Every tool, term, and technology in this project — one line each.

### Languages and Type Systems

| Term | What it is |
|------|-----------|
| **TypeScript (TS)** | JavaScript with type safety — catches bugs before code runs by enforcing data types |
| **JavaScript (JS)** | The programming language that runs in browsers and on servers via Node.js |
| **Python (py)** | Programming language used for the AI brain service (boots-brain on Fly.io) |
| **JSX / TSX** | TypeScript files that contain HTML-like syntax for building React UI components |
| **JSON** | A data format (like a structured text file) used for configs, APIs, and data exchange |
| **Markdown (MD/MDX)** | Simple text formatting used for docs, blog posts, and this playbook |

### Frameworks and Libraries

| Term | What it is |
|------|-----------|
| **Next.js** | The web framework that runs your app — handles routing, server rendering, and API endpoints |
| **React** | The UI library inside Next.js — builds interactive components (buttons, forms, pages) |
| **App Router** | Next.js's file-based routing — every folder in `app/` becomes a URL path |
| **FastAPI** | Python web framework running the AI brain service — handles proposal generation requests |
| **Tailwind CSS** | Utility-first CSS framework — styles are written as class names directly in HTML |
| **Turbopack** | Next.js's fast development bundler — makes `npm run dev` start quickly |

### Testing Tools

| Term | What it is |
|------|-----------|
| **Vitest** | The test runner for unit tests (NOT Jest — they look similar but Vitest is what we use) |
| **React Testing Library** | Helpers for testing React components by simulating user interactions |
| **Playwright** | End-to-end testing tool — opens a real browser and clicks through the app |
| **Test coverage** | Percentage of code that has tests — higher is better, 100% is unrealistic |

### Code Quality Tools

| Term | What it is |
|------|-----------|
| **ESLint** | Linter — scans code for style issues and common mistakes without running it |
| **TypeScript compiler (tsc)** | Checks all types are correct — `npm run typecheck` runs this |
| **Husky** | Git hooks — runs checks automatically before you commit (prevents bad code from being committed) |
| **lint-staged** | Runs ESLint only on files you're about to commit (faster than linting everything) |
| **Prettier** | Code formatter — makes code look consistent (not currently installed, ESLint handles formatting rules) |

### Infrastructure and Hosting

| Term | What it is |
|------|-----------|
| **Vercel** | Hosts the Next.js app — auto-deploys from GitHub, handles serverless functions |
| **Fly.io** | Hosts the worker and AI brain services — Docker containers in the `ord` (Chicago) region |
| **Cloudflare** | DNS + CDN + security — sits between Vercel and your custom domain |
| **Docker** | Packages the worker and brain services into containers that run identically everywhere |
| **Serverless functions** | Code that runs on-demand (Vercel API routes) — no server to manage |
| **CDN** | Content Delivery Network — serves your site from locations close to users for speed |

### Database and Auth

| Term | What it is |
|------|-----------|
| **Supabase** | Your database, auth, and storage platform — PostgreSQL under the hood |
| **PostgreSQL** | The actual database engine — stores all your data (proposals, users, orgs) |
| **RLS (Row Level Security)** | Database rules that restrict which rows each user can see — prevents data leaks |
| **Migration** | A SQL file that changes the database structure (add tables, modify columns) |
| **Supabase branch** | A copy of your database for development — isolated from production data |
| **Anon key** | A public API key for Supabase — safe to expose, RLS controls what it can access |
| **Service role key** | A private admin key for Supabase — bypasses RLS, NEVER use in client-facing code |

### Billing

| Term | What it is |
|------|-----------|
| **Stripe** | Payment processing — handles subscriptions, invoices, and credit card charges |
| **Webhook** | An automated message Stripe sends to your app when something happens (payment succeeds, subscription cancels) |
| **Test mode** | Stripe's sandbox — use card `4242 4242 4242 4242` to test without real charges |
| **Price ID** | Stripe's identifier for a subscription plan (Starter, Professional) |

### Git and Version Control

| Term | What it is |
|------|-----------|
| **Git** | Version control system — tracks every change to every file, lets you undo mistakes |
| **Branch** | A parallel copy of the code — work on features without affecting the main code |
| **Main** | The primary branch — what's deployed to production. Never push directly to main. |
| **Commit** | A saved snapshot of changes with a description of what changed and why |
| **Merge** | Combining a branch's changes into main — done via PR after review |
| **Pull Request (PR)** | A request to merge a branch — shows the diff, runs CI, allows review |
| **Diff** | The set of changes between two versions — green lines added, red lines removed |
| **CI (Continuous Integration)** | Automated checks that run on every PR (lint, typecheck, test, build) |
| **CD (Continuous Deployment)** | Automatic deployment after merging to main — Vercel handles this |

### Error Types You Might See

| Term | What it means |
|------|--------------|
| **TypeError** | Code tried to use a value in the wrong way (e.g., calling `.map()` on something that's `undefined`) |
| **SyntaxError** | Code has a typo or structural mistake — a missing bracket, extra comma, etc. |
| **ReferenceError** | Code references a variable or function that doesn't exist |
| **Build error** | The app couldn't compile — usually a TypeScript error or missing import |
| **404** | Page not found — the URL doesn't match any route in the app |
| **401** | Unauthorized — the user isn't logged in or their session expired |
| **403** | Forbidden — the user is logged in but doesn't have permission (could also be Cloudflare blocking) |
| **500** | Internal server error — something crashed on the server side. Check Sentry. |
| **CORS error** | Browser blocked a request to a different domain — usually a config issue |

### Project-Specific Terms

| Term | What it is |
|------|-----------|
| **Middleware** | Code that runs before every page request — checks auth, redirects, whitelists public routes |
| **`requireSession()`** | Our auth check function — every API route calls this to verify the user is logged in |
| **Protected file** | A file that agents cannot modify without your explicit approval (listed in CLAUDE.md) |
| **Worker** | Background job processor on Fly.io — handles long-running tasks like proposal generation |
| **Brain** | The AI service on Fly.io — takes proposal inputs and generates content using Claude |
| **Jobs table** | Database table that queues work for the worker — API creates a job, worker picks it up |
| **`claim_next_job()`** | Database function the worker calls to grab the next available job from the queue |
| **Onboarding** | First-time user setup flow — org name, branding, first proposal |
| **Route group** | Folders in parentheses like `(public)` — organize routes without affecting URLs |
| **Layout** | A wrapper component that persists across page navigations (nav bar, sidebar) |

### Acronyms

| Acronym | Meaning |
|---------|---------|
| **API** | Application Programming Interface — how the frontend talks to the backend |
| **URL** | The web address in your browser's address bar |
| **SSL/TLS** | Encryption — the padlock icon in your browser. Cloudflare and Vercel handle this. |
| **DNS** | Domain Name System — translates portal.bootsagentai.com to an IP address |
| **DDoS** | Distributed Denial of Service — an attack that floods your site with traffic. Cloudflare blocks these. |
| **OWASP** | Open Web Application Security Project — the standard checklist for web security |
| **RPC** | Remote Procedure Call — calling a database function from your app code |
| **SSR** | Server-Side Rendering — the server builds the HTML before sending it to the browser |
| **CSP** | Content Security Policy — browser security header that controls what resources a page can load |
| **SaaS** | Software as a Service — what Boots Proposals is: a web app customers pay monthly to use |

---

*Last updated: 2026-04-24. Update this playbook whenever a new lesson is learned.*

---

## 8. Remote Work Runbook

Everything you need to work on the project from anywhere — what's connected, what commands are safe to run, and what never to touch without asking first.

---

### What's Connected and Where It Lives

| Tool | What Claude can do with it | Auth |
|------|--------------------------|------|
| **Supabase MCP** | Query the database, list tables and migrations, run read-only SQL | Project MCP key |
| **GitHub MCP** | Read PRs, check CI status, view file contents, create branches/PRs/issues | Your `gh` CLI token |
| **Vercel CLI** | List deployments, view env vars, tail logs, inspect builds | Your Vercel account (`teamboots`) |
| **Fly.io CLI** | Check worker + brain status, read logs | `damara@bootsagentai.com` |
| **GitHub CLI (`gh`)** | Create/merge PRs, check CI runs, manage issues | `BootsAgentAI` account |

Everything above is read-first. Claude will ask before any write operation (pushing code, creating a PR, deploying).

---

### Starting a Work Session (Checklist)

Run these mentally before describing any task to Claude:

```
1. What branch am I on?          →  git status
2. Is my branch up to date?      →  git pull
3. Is the app healthy right now? →  Ask Claude: "check deployment status"
4. What am I trying to do today? →  State it clearly before Claude writes any code
```

If you're starting a new feature: tell Claude the feature name first, and it will create the branch for you following the `feat/` naming convention.

---

### Safe Commands — Run These Any Time

These are read-only or low-risk. Claude will run them without asking for approval.

**Check project health:**
```
# What's currently deployed
vercel ls boots-proposals

# Are all CI checks passing on a branch
gh run list --branch <branch-name>

# Recent git activity
git log --oneline -10

# What changed in the working directory
git diff
git status

# Check Fly.io worker and brain
flyctl status --app boots-proposal-worker
flyctl status --app boots-brain

# View Vercel deployment logs for the latest build
vercel logs <deployment-url>
```

**Check the database:**
Ask Claude: "show me the integrations table schema" or "how many orgs are in the database" — Claude uses the Supabase MCP and never runs destructive SQL without showing you first.

---

### Feature Development — Step by Step

This is the exact sequence for every new feature. Don't skip steps.

```
Step 1 — Tell Claude what you want
         Be specific: "add a feature that lets users X"
         Claude will look at the PRD in docs/prds/ first
         
Step 2 — Review Claude's plan
         Claude states what files it will touch and why
         If it mentions a protected file, it will ask for your approval first
         
Step 3 — Claude creates the branch
         Branch format: feat/<short-name> (e.g., feat/export-proposals)
         
Step 4 — Claude writes code one step at a time
         After each step: lint + typecheck + test run automatically
         Claude will stop and tell you if anything fails
         
Step 5 — Claude opens the PR
         You'll get a link to review on GitHub
         Check: Files changed tab + CI green checkmark
         
Step 6 — You merge
         Click "Merge pull request" on GitHub
         Vercel deploys to production automatically (~36 seconds)
```

---

### Before You Merge — Quick Sanity Checks

Every time, before clicking merge:

| Check | How | What you're looking for |
|-------|-----|------------------------|
| CI is green | Bottom of the PR on GitHub | All 4 checks pass: lint, typecheck, test, build |
| Diff looks right | "Files changed" tab on the PR | Only the files you expected changed |
| No protected files snuck in | Same "Files changed" tab | `CLAUDE.md`, `next.config.ts`, `middleware.ts`, `.github/workflows/*`, `supabase/migrations/*` should only be there if you approved it |
| Preview URL works | Vercel preview link in PR comments | Click through the affected feature |

If CI is red: don't merge. Ask Claude to fix it first.

---

### Database Changes — Extra Care Required

Migrations are irreversible in production. Follow this sequence every time:

```
1. Claude drafts the SQL — shows you the exact statement
2. You read it and say "approve"
3. YOU apply it in the Supabase dashboard (not Claude)
   → supabase.com/dashboard → SQL Editor → paste and run
4. Claude verifies with a read-only query (via MCP)
5. Claude commits the .sql file to the branch
6. That file goes through the normal PR process
```

**Never let Claude run a migration automatically.** The `execute_sql` MCP tool exists for read-only verification, not for applying migrations.

---

### Checking Deployment Status Without the Dashboard

Ask Claude these things directly — it has CLI access and will give you real answers:

| Question | What to ask Claude |
|----------|-------------------|
| Is the latest deploy healthy? | "check Vercel deployment status" |
| Did my PR's CI pass? | "check CI status on PR #N" |
| Are the worker and brain running? | "check Fly.io status for both services" |
| What env vars are set in production? | "list Vercel env vars" (shows names only, never values) |
| Are there any open PRs? | "list open PRs" |
| What was the last thing merged? | "show recent commits on main" |

---

### Fly.io — Worker and Brain Services

These are your background services. They don't deploy automatically — they need explicit deploy commands.

**Worker** (`boots-proposal-worker`): Handles job queue, document processing, integration syncs.
**Brain** (`boots-brain`): AI orchestration engine for proposal generation.

When a PR changes `worker/` code: ask Claude "deploy the worker to Fly.io" and it will run the deploy command for you after confirming.

When a PR changes `boots-brain/` code: the GitHub Actions pipeline handles it automatically on merge to main. Nothing to do.

**To check if they're healthy:**
```
flyctl status --app boots-proposal-worker
flyctl logs --app boots-proposal-worker --tail
```

---

### Danger Zone — Never Do These Without Asking First

These actions can break production or lose work. Always ask Claude before attempting them yourself.

| Action | Why it's dangerous |
|--------|-------------------|
| Push directly to `main` | Bypasses CI and goes straight to production |
| `git reset --hard` | Destroys uncommitted work, can rewrite history |
| `git push --force` | Overwrites the remote branch — if someone else pulled it, it breaks their work |
| Edit migrations directly in Supabase SQL Editor on production | No undo. If the SQL is wrong, the database breaks. |
| Delete an environment variable in Vercel | Production instantly loses access to that service |
| Merge a PR with a red CI | You are deploying broken code to production |
| Edit `.env.local` and commit it | Secrets end up in git history forever |
| Run `flyctl deploy` while Claude is mid-step | Two deploys in flight = race condition on the running service |

---

### When the Branch Gets Messy

If a branch has accumulated too many changes, conflicts, or failed experiments:

**Don't force-push or reset.** Instead:
```
1. Ask Claude: "this branch is messy, what's the cleanest path forward?"
2. Claude will assess the state and recommend: either clean up the branch or cherry-pick the good commits to a fresh branch
3. The old branch stays as a backup until the new one merges
```

---

### Quick Diagnostics — "Something Feels Off"

Walk through this in order:

```
1. Check if it's a deployment issue
   → "check the latest Vercel deployment" 
   → Is it Ready? How long did the build take?

2. Check if it's a code issue
   → "run lint and typecheck"
   → Any errors?

3. Check if it's a database issue  
   → "check if Supabase is reachable" (Claude queries via MCP)
   → Is the MCP returning data?

4. Check if it's a worker/brain issue
   → "check Fly.io status and recent logs"
   → Any crashes or OOM errors?

5. Check if it's a Cloudflare issue
   → Test on the raw Vercel URL (boots-proposals-*.vercel.app) vs agentboots.ai
   → If raw URL works but domain doesn't → Cloudflare
```

---

### Key URLs (Quick Reference)

| What | URL |
|------|-----|
| Production app | https://agentboots.ai |
| Vercel dashboard | https://vercel.com/teamboots-8d5ed70b/boots-proposals |
| GitHub repo | https://github.com/BootsAgentAI/boots-proposals |
| GitHub PRs | https://github.com/BootsAgentAI/boots-proposals/pulls |
| GitHub Actions | https://github.com/BootsAgentAI/boots-proposals/actions |
| Supabase dashboard | https://supabase.com/dashboard/project/gqqzaphchpedaczatonq |
| Fly.io dashboard | https://fly.io/dashboard |
| Sentry errors | https://boots-on-the-ground-ai.sentry.io |
| Stripe | https://dashboard.stripe.com |
