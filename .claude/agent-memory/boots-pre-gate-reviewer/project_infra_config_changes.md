---
name: project-infra-config-changes
description: Node engine pinning, deploy pipeline audit findings, and protected-file nuances for infra/config changes in boots-proposals
type: project
---

## engines.node pinning (2026-08-09, branch claude/node-engine-vercel-audit-5nb9qk)

`package.json` `engines.node` changed from `>=24.0.0` to `24.x`. Verified with the repo's own `semver` package: `24.x` excludes both Node 20 (too old) and Node 26 (too new) — behaves exactly as intended to stop Vercel from silently promoting a future Node major. `.nvmrc`/`.node-version` already pinned to `24`, so this just closes the gap in `package.json`.

**Confirmed no CI break:** `npm config get engine-strict` defaults to `false` and there is no `.npmrc` in this repo setting `engine-strict=true`. CI workflows (`pr.yml`, `deploy.yml` x2, `smoke.yml`) all pin `actions/setup-node@v4` to `node-version: 20` explicitly — `setup-node` ignores `package.json` engines for provisioning, and `npm ci` on Node 20 only emits a warning (EBADENGINE), not a failure, against `engines.node` regardless of whether it says `>=24.0.0` or `24.x`. This mismatch (CI on 20, engines wants 24) already existed before this PR — the engines edit doesn't change CI behavior at all.

**`package.json` is a protected file** (CLAUDE.md "Protected Files" list, no dependency-only carve-out despite the parenthetical) — ANY edit, including a one-line `engines` bump, needs explicit Damara approval on record before merge. Flag this in every request-for-action even when the diff is trivial and gates are green.

## Deploy pipeline audit findings (as of 2026-08-09) — verify before trusting stale claims later

- `deploy.yml`'s `deploy-vercel` job runs `vercel --prod` directly with no install step and no `vercel` entry in `package.json` — this job has never worked (`vercel: command not found`). If this gets fixed, drop this whole memory note as stale.
- Vercel's GitHub integration is doing the actual deploys today, despite a comment in `deploy.yml` saying it "must be disabled" so the security-gated CLI path is authoritative. Split-brain: two deploy mechanisms, only one of which is broken-but-intended.
- `FLY_API_TOKEN` was invalid/expired as of this audit → `deploy-worker` and `deploy-brain` both fail with Fly "unauthorized". Any security/dependency fix touching `worker/` or `boots-brain/` should be spot-checked against `flyctl releases` rather than assumed shipped just because the GitHub Action ran.
- Commit-hash claims in handoff docs are checkable with plain `git log`/`git cat-file -t <hash>` even without `gh` CLI access — always do this cross-check before trusting a hash-referencing audit doc; it caught nothing wrong here but it's a cheap, high-value verification step.
- Watch for scope-inflation in "the Aug N vulnerability fixes were PR #X–#Y" framing — check each PR number's actual commit message. In the 2026-08-07 batch, only 2 of 5 PRs in the cited range (#387, #388) were actual vulnerability fixes; #389–#391 were permission grants and a test fix bundled into the same day. Don't let a doc imply a wider blast radius than the commits support.
