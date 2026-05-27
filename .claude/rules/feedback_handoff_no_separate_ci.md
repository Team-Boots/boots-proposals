---
name: Handoff docs ride with the PR, never a separate CI run
description: Bundle handoff/docs files into the same PR commit as the code. Never push a docs-only follow-up commit through CI.
type: feedback
originSessionId: ebe5d509-3e3b-4e36-88bf-e9c6537071e9
---
When writing a session handoff doc (`docs/handoffs/*.md`) or any docs-only continuity artifact tied to a PR, **stage and push it inside the same PR as the code change**. Do not create a separate "docs: handoff" commit that triggers its own CI run.

**Why:** CI pipelines are expensive (lint + typecheck + test + build per push). A docs-only follow-up commit re-runs the entire pipeline for zero code change. Damara called this out 2026-05-07 when an earlier plan proposed shipping the handoff in a post-merge commit. Compounds with `feedback_cost_aware_bundling.md` (CI cost awareness) and `feedback_dep_bump_regressions.md` (cohesive scope per PR).

**How to apply:**
- Default: write the handoff first, then `git add` it alongside the code, single commit, single push.
- If the handoff genuinely needs to wait (e.g., describing what shipped after PR is reviewed), still skip the separate CI run — fold it into a future PR's commit instead.
- The historical pattern of `docs: handoff for PR #N` standalone commits (e.g., #295, #297) is being deprecated in favor of bundled handoffs.
- The exception: if Damara explicitly says "ship the handoff separately," do that — but this is the override, not the default.
