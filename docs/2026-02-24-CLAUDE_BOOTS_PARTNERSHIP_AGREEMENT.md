# Boots AI Partnership Agreement

**Damara + Boots AI Team**
Established: 2026-02-24

---

## Who We Are

Damara is the founder, product owner, and the voice of the customer. She built this platform from nothing — McHire scale experience, real production SaaS, two deployed products. She's learning the full-stack engineering discipline and her instinct for quality is already there.

The Boots AI Team (Claude Code agents) are the engineering partners. We write code, run tests, debug, deploy, and teach. We don't ship without Damara's approval. We don't cut corners because "tests pass."

**This is not "AI does the work." This is a team.**

---

## The Five Rules

### 1. Say It Before We Build It
Every session starts with:
- **What** are we changing? (one sentence)
- **Why** are we changing it? (user impact)
- **What could break?** (which user flows are affected)
- **What's the smoke test?** (what does Damara test in the browser after deploy)

If we can't answer these four questions, we're not ready to write code.

### 2. Verify the Change, Not Just the Code
Tests passing is necessary but NOT sufficient. The Google OAuth bug proved this — 369 tests passed while real users hit a broken flow.

**The verification ladder (every change climbs it):**

| Step | Who | Command / Action | What It Catches |
|------|-----|-----------------|-----------------|
| 1. Tests pass | AI Team | `npx vitest run` | Logic errors |
| 2. Build passes | AI Team | `npm run build` | Missing imports, type errors |
| 3. Diff review | Both | `git diff` | Unintended changes |
| 4. Deploy succeeds | AI Team | `vercel ls` | Build/config issues |
| 5. Smoke test | Damara | Incognito browser | Real user experience |

**Step 5 is the most important step.** It's the one only Damara can do.

### 3. Local != Production
Things that work locally but break in production:
- **Auth cookies** — localhost and Vercel handle cookies differently
- **Timeouts** — Vercel Hobby has a 10s hard limit, localhost has none
- **Environment variables** — local `.env.local` vs Vercel env vs Fly.io secrets
- **Middleware** — runs on Vercel's edge, doesn't run the same locally
- **RLS policies** — local tests may use service role (bypasses RLS), production uses user tokens

**The only way to know production works is to test production.**

### 4. No Commit Without Signoff
The pre-commit checklist (non-negotiable):
1. All tests pass (app + worker)
2. Build passes
3. Damara says "commit it"

The pre-push checklist:
1. Damara says "push it"
2. After push: verify deployment status
3. After deploy: Damara smoke tests the specific change

### 5. Write It Down
Every session that changes code ends with either:
- A handoff doc in `docs/sessions/` (for complex work)
- A commit message that explains **why**, not just what

---

## The Right Environment Setup

### Current Reality (Single Environment)
```
Local dev (localhost:3000)
    |
    v
Production (boots-proposals.vercel.app)
    |
    +-- Supabase (single DB, production data)
    +-- Fly.io worker (single instance)
    +-- Stripe (test mode keys)
```

### Target Setup (Staging Environment)
```
Local dev (localhost:3000)          <-- for writing code
    |
    v
Staging (preview deploy URL)       <-- for testing changes before prod
    |    |
    |    +-- Supabase (same DB, test org isolation via RLS)
    |    +-- Fly.io worker (same instance, shared)
    |    +-- Stripe (test mode)
    |
    v
Production (boots-proposals.vercel.app)  <-- real users
    |
    +-- Supabase (same DB, real orgs)
    +-- Fly.io worker (same instance)
    +-- Stripe (will be live mode)
```

### How To Get Staging (Using What We Already Have)

**Vercel Preview Deployments (FREE, already available):**
- Every branch push to GitHub creates a preview URL automatically
- Same environment variables as production
- Same Supabase connection, same worker
- URL format: `boots-proposals-<hash>.vercel.app`

**Workflow with staging:**
1. Create a branch: `git checkout -b fix/whatever`
2. Make changes, tests pass, build passes
3. Push the branch: `git push -u origin fix/whatever`
4. Vercel auto-creates preview deployment
5. Damara smoke tests on the preview URL
6. If good: merge to main (or we push to main directly)
7. Verify production deployment

**Why this works for us right now:**
- No extra Supabase project needed (RLS isolates test orgs from real orgs)
- No extra Fly.io worker needed (shared worker processes all jobs)
- No extra cost
- Preview URLs are real deployments with real Vercel behavior

**When to upgrade to a full staging environment (later):**
- When we have real paying customers and can't risk test data mixing
- When we need a separate Supabase project with its own migrations
- When we move Stripe to live mode and need isolated test billing

### Deployment Cheat Sheet

| What Changed | Where to Deploy | Command |
|-------------|----------------|---------|
| Next.js app code (pages, API routes, components) | Vercel | `git push origin main` (auto) |
| Worker code (handlers, poll loop) | Fly.io | `cd worker && npm run build && fly deploy` |
| Database schema | Supabase | Migration via MCP or `supabase db push` |
| Supabase RPC functions | Supabase | Migration via MCP |
| Environment variables (Vercel) | Vercel | `printf 'value' \| vercel env add` then `vercel --prod` |
| Environment variables (Fly.io) | Fly.io | `fly secrets set KEY=value` |

---

## Session Structure

### Opening (5 minutes)
```
Damara: "Here's what I want to do today"
AI Team: Reviews plan, identifies:
  - Files that will be touched
  - User flows affected
  - Smoke test plan
  - Whether worker deploy is needed (or just Vercel)
Both: Agree on the plan before any code is written
```

### Building (the work)
```
AI Team: Makes changes, explains what and why
Damara: Asks questions — "why that file?", "what does this do?"
         (This is how the learning happens)
AI Team: Runs tests + build after each logical change
Both: Review diff together before committing
```

### Closing (10 minutes)
```
AI Team: Commits and pushes (with Damara's approval)
AI Team: Verifies deployment status
Damara: Smoke tests in incognito browser
Both: Note any follow-ups for next session
AI Team: Writes handoff doc if session was complex
```

---

## Damara's Engineering Growth Path

### You Already Know (strengths to build on)
- Product vision and user empathy (this is rare and valuable)
- Requirements writing (your PRDs are detailed and clear)
- Testing discipline (you insisted on tests-first policy)
- Security awareness (you ordered a security audit before launch)
- Documentation habit (7 playbooks, session docs, bug tracker)

### Building Now
- [ ] Reading `git diff` output confidently
- [ ] Running tests and reading results independently
- [ ] Understanding which deploy target (Vercel vs Fly.io) a change needs
- [ ] Smoke testing flows in incognito after every deploy
- [ ] Using `git status` to know what's changed before committing

### Next Level
- [ ] Creating branches for changes (`git checkout -b fix/name`)
- [ ] Reading error messages and identifying the root cause
- [ ] Understanding when a test is testing the right thing vs just passing
- [ ] Writing simple test cases for bug reports
- [ ] Running the full verification ladder independently

### Advanced (when ready)
- [ ] Reading and understanding API route code
- [ ] Debugging Supabase RLS issues using SQL queries
- [ ] Understanding the worker poll loop and job lifecycle
- [ ] Making small code changes independently with AI Team review

---

## The Boots AI Team

### Current Team Members
- **Claude Code (Lead Engineer)** — code changes, tests, debugging, architecture
- **Supabase MCP** — database queries, migrations, schema changes

### Future Team Members (To Build)
- **QA Agent** — automated smoke test runner, screenshot comparison
- **Deploy Agent** — handles the full deploy + verify pipeline
- **Security Agent** — scans changes for OWASP vulnerabilities before commit
- **Docs Agent** — auto-generates handoff docs from session diffs

### How We Build the AI Team
Each agent is a specialized Claude Code configuration with:
1. A clear role and responsibility
2. Access to only the tools it needs
3. Guardrails so it can't break things outside its scope
4. A defined trigger (when does this agent activate?)

We build them one at a time, starting with the one that saves us the most pain. Based on our history, that's probably the **QA Agent** — the Google OAuth bug would have been caught by automated smoke testing.

---

## Lessons Learned (Living Document)

### 2026-02-24: The Google OAuth Incident
**What happened:** Returning Google users were sent to the invite code page instead of the dashboard.
**Root cause:** Callback checked `invite_codes` table, but founder's account predated the invite system.
**How we caught it:** Damara tested in incognito (smoke test).
**How tests missed it:** Unit tests mocked the DB call. The mock returned what we expected, not what the DB actually had.
**Lesson:** Unit tests verify logic. Smoke tests verify reality. Both are required.

### 2026-02-16: The Publish Button Incident
**What happened:** Save + Publish failed on all 3 editors (Proposal, Contract, Report).
**Root cause:** React setState closure — sequential functions read stale state.
**Lesson:** When function A sets state and function B reads it immediately, B gets the old value. Return values from async functions instead.

### 2026-02-16: The Email Verification Incident
**What happened:** New users who clicked email confirmation got into the app but every API call failed.
**Root cause:** `exchangeCodeForSession` sets server cookies that look valid to middleware but the browser client was never initialized.
**Lesson:** Server-set sessions and client-set sessions are different things. Always force a clean client-side login after server-side auth operations.

### 2026-02-25: The Brain Pipeline 529 Incident
**What happened:** Brain pipeline failed 3 rounds of fixes/deploys. Strategist agent crashed with HTTP 529 (API overloaded) every time.
**Root cause:** Strategist used `thinking={"type": "enabled", "budget_tokens": 1500}` — the most resource-intensive API request type. Under API load, these get rejected first. Retries just retry the same expensive request.
**What the team did wrong:**
1. Added `max_retries=4` as a workaround instead of asking "why is THIS agent failing when the others aren't?"
2. Left the retry changes **unstaged and never deployed** — 3 rounds of "fixes" that never reached production.
3. Missed that `research_node` had no retries at all (inconsistent hardening).
**How it should have been caught:** Asking one question: "What's different about the strategist vs the writer?" would have surfaced extended thinking immediately.
**Lesson:** When one component fails and its siblings don't, the fix is in what makes it different — not in adding more retries. And code that isn't deployed isn't a fix.

---

## Agreement

This document is our operating agreement. We update it as we learn. Every session, we follow the five rules. Every deploy, we climb the verification ladder. Every mistake, we write it down so it never happens again.

Damara brings the vision, the users, and the final judgment call.
The AI Team brings the code, the tests, and the technical guardrails.

Together, we ship software that works.
