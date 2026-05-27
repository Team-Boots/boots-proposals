# Handoff — Phase 4a + 4a-prime shipped, Phase 4b next

**Latest commit on main:** `a2c9566` (`feat: brain dual-write proposals.sections in commit_node (4a-prime) (#338)`)
**Predecessor handoff (still required reading):** `docs/handoffs/pr-336-sections-scaffolding-shipped-next-phases-4-and-5.md`
**Plan file:** `~/.claude/plans/for-the-proposal-pipeline-mighty-valley.md`

Damara is on `main` locally, up to date with `origin/main`. She manually ran the Fly deploy from her main checkout to roll the new boots-brain image; the GitHub Actions `deploy-brain` job also succeeded automatically — both flows landed on the same image. Brain has been verified live (poll loop started 2026-05-12 22:42:22Z, health check passing, supabase polling resumed).

The only untracked diff in her tree is the perpetual `.env.local` modification (unrelated to any shipped work). Safe to ignore.

---

## What shipped this session

### PR #337 — Phase 4a: Vercel-side dual-write + backfill (merged)

Closed the four TypeScript INSERT paths that were writing legacy section columns without populating the new `sections` jsonb array:

- `app/api/proposals/route.ts`
- `app/api/proposals/[id]/duplicate/route.ts`
- `app/api/proposals/from-brief/route.ts`
- `app/api/brain/generate/route.ts`

Plus a one-shot idempotent backfill script at `scripts/backfill-proposal-sections.ts` for the 68 historical rows that predated Phase 3's dual-write.

**Post-merge verification:** `SELECT count(*) FILTER (WHERE sections IS NOT NULL) FROM proposals` returned 70/70. Zero orphans.

### PR #338 — Phase 4a-prime: boots-brain dual-write (merged)

Closed the boots-brain side of the dual-write contract, which #337 did not touch. `commit_node.py` was previously updating only the 9 legacy section columns, leaving `sections` as the stale scaffold from Vercel's INSERT.

Why this mattered: SQL probe during the session showed **28 brain completions in the last 14 days**, last one ~25 minutes before PR #338 was cut. The gap was live, not theoretical.

Changes:
- `boots-brain/agents/sections_registry.py` (new) — Python mirror of `lib/sections/registry.ts`. Same registry, same canonical order, same `record_to_sections` semantics.
- `boots-brain/agents/commit_node.py` (modified) — reads `sections_included` + `template_labels` + pre-existing legacy columns (notably `comparison` which the Writer doesn't produce), merges with the writer's new values, derives the array, writes both shapes atomically in one UPDATE.
- `boots-brain/tests/test_sections_registry.py` (new) — 9 unit tests covering canonical order, UUID shape, missing-section behavior, `sections_included` filter, `template_labels` overrides, data passthrough, registry/SECTION_COLUMNS consistency.

**Cost:** one extra `SELECT` per brain completion (~30ms). Brain completions run 60–120s end-to-end (`boots-brain/fly.toml`), so the SELECT is round-off.

---

## What's left

### Immediate follow-up (small, optional, not blocking)

**Backfill the 28 stale brain rows.** These were brain-completed BEFORE PR #338 shipped — they have fresh AI content in the legacy columns but their `sections` arrays are the original scaffold from Vercel's INSERT. The dual-write fix only covers go-forward completions.

Why it matters: harmless today (legacy read path is still authoritative), but becomes wrong the moment Phase 4c flips the read path to `sections`, and becomes load-bearing for Phase 5's column drop.

Sketch of the fix (separate PR, ~30 lines):

```sql
-- Identify candidates
SELECT id, updated_at, jsonb_array_length(sections) AS current_section_count
FROM proposals
WHERE brain_status = 'content_generated'
  AND generated_by_brain = true
ORDER BY updated_at DESC;
```

For each row: read the legacy columns, run them through `recordToSections` (TypeScript) or `record_to_sections` (Python), write the result back. Either:
- A TypeScript script following the pattern of `scripts/backfill-proposal-sections.ts` but filtered to brain-generated rows AND not skipping rows where `sections IS NOT NULL` (because they have a value, it's just stale).
- Or a small one-shot Python script that imports `boots-brain/agents/sections_registry.py` directly.

The TS path is probably cleaner — `scripts/backfill-proposal-sections.ts` already exists, just needs a `--force-brain-rows` flag or a sibling script. Don't widen the existing script's contract (idempotent-skip-if-populated) without thought; a separate filename is safer.

### Main work: Phase 4b (read the predecessor handoff)

PR 4b is the V2 editor behind a feature flag — schema-driven, drag-reorder, add/remove section. Full details in `docs/handoffs/pr-336-sections-scaffolding-shipped-next-phases-4-and-5.md` (sections "PR 4b — New editor behind feature flag" and "Watch the design-direction open questions"). Two design-direction questions still need Damara's call before coding:

- **Display serif.** Instrument Serif vs. Fraunces (or other) for screen titles.
- **AI co-pilot inline annotation vs. existing `SectionAIToolbar` button.**

Cover-as-section is the third open question — surface Option A (promote Cover to a section type) vs. Option B (keep as row metadata) with mockups before coding.

### After 4b: PR 4c (flip read path) → PR 5 (drop legacy columns)

No new context to add over the predecessor handoff. Phase 5 will now successfully grep clean across all three deploy targets — Vercel, worker, **and brain** — because PR #338 closed the brain's legacy-column dependency for new writes. The 28 stale rows from the immediate-followup task are the only loose end blocking Phase 5's destructive migration.

---

## Lessons from this session (worth preserving)

### 1. boots-brain was assumed dead, but was active

A SQL probe (`brain_completed_recent` in the last 14 days) showed 28 completions, most recent ~25 minutes before the fix branch was cut. The "agent pipeline was repurposed for client intel" intuition turned out to be augmentation, not replacement: `memory_node.py` runs *after* `commit_node.py`, writing client_intelligence. The original proposal-write path was still hot.

**Pattern to keep:** when a session disagrees about whether a code path is alive, the cheapest disambiguator is a single SQL query against production. Code lies (orphaned routes, hidden UI surfaces); the DB doesn't.

### 2. The Python registry mirror must stay in sync with TS

`boots-brain/agents/sections_registry.py` and `lib/sections/registry.ts` are two implementations of the same contract. If you add a new section type, rename a `legacy_name`, or change the canonical order, you MUST update both files. There is no compile-time check that catches drift between them.

When Phase 5 drops the legacy columns, the registry's `legacy_column` / `legacy_name` fields become historical documentation in both files. Drop them together, not separately.

### 3. deploy-vercel job perpetually fails — and it's fine

`Ghost Schema Deploy Pipeline` will show a red X on every merge because the `deploy-vercel` job invokes `vercel --prod` and the GitHub Actions runner doesn't have the Vercel CLI installed. The real Vercel deploy happens via Vercel's GitHub integration, not this workflow. Don't chase this as a bug.

Tracking status: no GitHub issue is currently filed for this; it is intentionally unresolved pending explicit owner direction.

If you do want to fix it: either add a `npm install -g vercel` step before the `vercel --prod` call, or remove the `deploy-vercel` job entirely and rely on the Git integration. Damara hasn't asked for this. Don't preempt.

### 4. Fly auto-deploy + manual deploy can co-occur safely

`deploy-brain` ran from CI at 21:52:00Z. Damara also manually ran `fly deploy` from her local main checkout. Both flows targeted the same `boots-brain/Dockerfile` from the same commit on main, so the resulting image was identical. The 22:42:22Z restart was a single VM rollover.

If you ever see two deploys racing for a Fly app, this is usually benign — flyctl is idempotent against the same source — but it can produce a brief gap in the poll loop. The brain's polling cadence is 3s (`POLL_INTERVAL_SECONDS=3` in `fly.toml`), so any gap longer than that should be investigated.

### 5. `deploy.yml` path filters work — keep them honest

PR #337 touched only `app/api/**` and correctly skipped `deploy-brain` + `deploy-worker`. PR #338 touched only `boots-brain/**` and correctly skipped `deploy-worker` + `deploy-vercel`. The path filter discipline is what makes per-service deploys cheap.

Memory `project_worker_deploy_gap.md` flagged a prior incident where `worker/**` was in the trigger paths but had no corresponding deploy job — PR #288 sat undeployed for 6 days. That bug is fixed now: `deploy-worker` and `deploy-brain` both exist as siblings to `deploy-vercel`. Don't reintroduce a target without a matching deploy job.

---

## Quick verify before starting next session

```sql
-- Brain dual-write is live (post-PR-338)
SELECT id,
       updated_at,
       brain_status,
       jsonb_array_length(sections) AS section_count,
       sections->0->>'type' AS first_type
FROM proposals
WHERE brain_status = 'content_generated'
  AND updated_at > '2026-05-12 21:52:00+00'   -- deploy completion
ORDER BY updated_at DESC
LIMIT 5;
```

If the most recent row has `section_count` of 9 or 10 and `first_type='summary'`, brain dual-write is healthy. If it's not, the new image either didn't roll fully or there's a bug in `record_to_sections` — read Fly logs for stack traces from `commit_node`.

```bash
# Quick Fly status check
fly status -a boots-brain
fly logs -a boots-brain --since 5m
```

---

## Hand-off checklist for the next session

- [ ] Read `docs/handoffs/pr-336-sections-scaffolding-shipped-next-phases-4-and-5.md` for Phase 4b/5 details (this file does not repeat them).
- [ ] Read `lib/sections/registry.ts` AND `boots-brain/agents/sections_registry.py` side by side — confirm they're still in sync before any registry change.
- [ ] Decide with Damara: backfill the 28 stale brain rows first (small, scoped PR), or push straight into PR 4b. The 28 rows are not blocking 4b's behind-the-flag work, but they ARE blocking 4c's read-path flip.
- [ ] Open design-direction questions still owed back to Damara before 4b coding: display serif choice, AI co-pilot UX, Cover-as-section A/B. Surface them with mockups, not as walls of text.
