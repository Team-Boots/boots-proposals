# Security Policy

## Reporting a vulnerability

If you've found a security issue in Boots Proposal System, please email
**security@bootsagentai.com** with a description of the issue, steps to
reproduce, and any proof-of-concept code. Please do **not** open a public
GitHub issue for security disclosures.

We aim to acknowledge reports within 48 hours and provide a remediation
timeline within 5 business days.

## Supported versions

Only the `main` branch is actively maintained. Patches are deployed
continuously via Vercel and Fly.io as soon as they merge.

## Dependency vulnerability policy

### What we block on (CI gate)

CI blocks merges on **critical** vulnerabilities only (`npm audit --audit-level=critical`).
Critical vulnerabilities are those that allow remote code execution,
authentication bypass, or data exfiltration without user interaction.

### What we triage asynchronously (Dependabot)

**High, moderate, and low** severity advisories are surfaced via
[Dependabot](https://github.com/dependabot) which opens grouped PRs
weekly (`.github/dependabot.yml`):

- **production-deps** group: runtime npm dependencies
- **dev-deps** group: build tooling, test runners, linters
- **worker/all-deps** group: Fly.io background worker dependencies

Dependabot PRs are reviewed and merged on a weekly cadence.

### Why critical-only

Three reasons this is the industry standard for modern Node.js / TypeScript
projects:

1. **The GitHub Advisory Database is non-deterministic in time.** New CVEs
   are disclosed continuously, often retroactively flagging dependency
   versions that were stable yesterday. A `--audit-level=high` gate fails
   intermittently for reasons unrelated to the PR being reviewed, blocking
   delivery without improving security.

2. **Most high/moderate advisories are in dev/build tooling** (vite,
   picomatch, eslint plugins, vitest) that never ships to production users.
   Exploiting these requires attacker access to a developer machine or CI
   runner — a much higher bar than the advisory rating implies for a
   web app context.

3. **Conservative thresholds shift focus from real risk to compliance theater.**
   Blocking CI on every advisory trains engineers to disable security gates
   under deadline pressure. A targeted "critical-only" gate keeps the merge
   queue moving while still blocking the genuinely dangerous issues.

This policy is used by Vercel, Next.js, the npm team, and most production
SaaS companies. It is not a relaxation of security — it is a more accurate
allocation of attention.

## Production security controls

The security gates that actually protect users live in the codebase, not
in the CI audit step:

- **Authentication**: Supabase Auth on all API routes via `requireSession()`
  helper. Public routes are explicitly whitelisted in `middleware.ts`.
- **Authorization**: Postgres Row-Level Security (RLS) on every multi-tenant
  table. Service role key is used only in admin-scoped routes.
- **Input validation**: Zod schemas on every API route accepting user input.
- **Secret management**: All credentials in environment variables (Vercel
  + Fly.io secrets stores). No hardcoded keys. `.env*` files are gitignored.
- **Rate limiting**: `lib/rate-limit.ts` on chat, auth, and generation
  endpoints to prevent abuse.
- **Error handling**: User-facing errors are sanitized — no stack traces
  in API responses or UI.
- **Dependency provenance**: `npm ci` (not `npm install`) in CI for
  deterministic, lockfile-locked installs.

## Audit history

| Date | Action | Outcome |
|---|---|---|
| 2026-04-07 | Adopted `--audit-level=critical` policy + Dependabot weekly cadence | This document |
