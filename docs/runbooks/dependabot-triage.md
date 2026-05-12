# Runbook: Dependabot Triage Automation

## What this gives you

Before this automation, every Dependabot PR required Damara to: open the PR,
read the changelog, search for breaking changes, grep the codebase for import
sites, then decide merge / defer / close. That's 5–15 minutes per PR, 14 PRs
in the queue, weekly.

After this automation:

- **Patch updates** auto-merge on green CI (unchanged — that's
  `.github/workflows/dependabot-auto-merge.yml`).
- **Minor and major updates** get a Claude triage comment on PR open/rebase,
  posted by `.github/workflows/dependabot-triage.yml`. Damara reads the
  comment, decides, clicks merge.
- **Backlog sweeps** of all open Dependabot PRs are available via the local
  `boots-dependabot-triager` agent.

## Components

| File | Role |
|------|------|
| `.github/dependabot.yml` | Source of update schedule. npm majors are now ignored — they will not open as PRs anymore. |
| `.github/workflows/dependabot-auto-merge.yml` | Existing patch-only auto-merger. Unchanged. |
| `.github/workflows/dependabot-triage.yml` | New. Posts a triage comment on every Dependabot PR open / reopen / ready-for-review. |
| `.claude/agents/boots-dependabot-triager.md` | Local agent for ad-hoc triage or backlog sweeps. |
| `.claude/agents/prompts/dependabot-triage.md` | Shared prompt body. Single source of truth for both the workflow and the agent. |

## How it fires

1. Dependabot opens a PR (Monday mornings, grouped by ecosystem).
2. `dependabot-auto-merge.yml` checks if the bump is `semver-patch`. If yes,
   enables auto-merge. The PR will merge as soon as `pr.yml` is green.
3. `dependabot-triage.yml` runs in parallel and posts a triage comment with
   bump type, security-fix status, risk rating, suggested action, and import
   sites.
4. Damara reads the comment. For patches, she just confirms CI is green. For
   minors and majors, she follows the suggested action.

## How to read a triage comment

The comment always follows the same structure:

```
## Dependabot Triage
**Package(s):** ...
**Bump type:** patch | minor | major
**Security-fix:** yes (CVE-XXXX-NNNNN, severity) | no
**Risk:** low | medium | high
**Suggested action:** merge | rebase + retest | defer | close
```

If `Suggested action: merge` and CI is green, click merge. If anything else,
read the "Why this rating" and "Suggested test before merging" sections
before deciding.

## Triage the existing backlog manually

For the 14-PR backlog left over from before this automation, run the local
agent in a Claude Code session:

```
Invoke the boots-dependabot-triager agent in backlog-sweep mode.
```

It will return a single ranked report across all open Dependabot PRs. Work
the list top-down.

## Triage a single PR locally

```
Invoke the boots-dependabot-triager agent. Triage PR #<number>.
```

The agent posts the comment on the PR (same format as the workflow), so this
is the right escape hatch if the GitHub Action is disabled or rate-limited.

## Cost and rate limits

The workflow consumes the `CLAUDE_CODE_OAUTH_TOKEN` secret (same one used by
`claude-code-review.yml` and `claude.yml`). Expect one Claude invocation per
Dependabot PR open or reopen. Weekly worst case: ~10–15 invocations on Monday
mornings.

To temporarily disable the workflow (e.g., during a billing spike), go to
GitHub → Actions → "Dependabot Triage" → Disable workflow. Re-enable when
ready. The patch auto-merger is independent and continues to run.

## When the automation is wrong

- **False low rating on a real breaking change** — comment on the PR with
  `@claude please re-triage, the v2 changelog shows X is breaking`. The
  `claude.yml` workflow listens for `@claude` mentions and will rerun.
- **Major bump still opening as a PR** — the ignore block in
  `dependabot.yml` is incorrect. Check that both npm ecosystem entries
  (`directory: "/"` and `directory: "/worker"`) have the
  `version-update:semver-major` ignore block.
- **Comment posted twice** — the workflow runs on `opened`, `reopened`, and
  `ready_for_review`. If Dependabot transitions a draft PR to ready, two
  events fire. Acceptable; resolve by deleting the older comment.

## Editing the triage prompt

Edit `.claude/agents/prompts/dependabot-triage.md` only. The workflow and the
agent both reference that file, so a single edit propagates to both.

Do not edit the prompt inline in `dependabot-triage.yml` or in the agent file
— that drift is exactly what the shared file exists to prevent.
