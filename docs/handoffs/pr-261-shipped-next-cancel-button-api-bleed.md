# Handoff — PR #261 shipped, but client-intel pipeline silently bleeds Anthropic API spend

**Session date closed:** 2026-05-02
**Next session priority:** Ship a cancel button + run-failure path **before** anything else. Damara's Anthropic API key is on the line — every stuck run is real money.

---

## TL;DR for the next agent

1. PR #261 (`feat: spine-2 UI — client intel runs surfaced to users`, commit `628819b`) is merged.
2. PR #260's worker code was deployed today (Fly image `7e11c3cf…`, deployed 2026-05-02 ~20:28 UTC). `collect_sources` works. `extract_intel` does not.
3. End-to-end "Create with Boots" was tested on `Partners Personnel` (client `a8dd98ac-c9e1-444f-88a8-c44dee6721f5`, run `3b28f4ed-fe02-4f68-b108-94f7ce0eddcc`). The run got through `collect_sources`, then **`extract_intel` threw** on `JSON.parse` and the run row never transitioned to `failed`. Chip span "Researching…" until Damara manually marked it failed.
4. **Four PRs are queued. Do them in this order. Do not bundle.** See "Queued PRs" below.

---

## Why "cancel + failure path" is P0

Each `extract_intel` call hits Claude (`claude-sonnet-4-5`, `max_tokens: 4096`, `timeout: 90_000`) before it parses. If the parse fails, the cost is already spent. Today three things compound:

- The handler doesn't catch its own failure to flip `client_intel_runs.status` → `'failed'`. The run stays in `'extracting'`.
- The UI polls `/api/clients/[id]/latest-intel-run` every 2 s and only stops on `{'complete','failed'}`. So the chip spins forever.
- There's no Cancel button. Damara's only options are DB surgery or wait.
- Every fresh "Create with Boots" click costs another Anthropic call. If the pipeline is silently broken in production, **a curious user could rack up a bill in minutes**.

So: shipping the cancel + failure-path PR is **safety**, not polish. It bounds the blast radius before we go fix the underlying parse bug.

---

## Worker deploy mechanics (so you don't repeat the trap)

`worker/Dockerfile` is:

```dockerfile
FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --production
COPY dist/ ./dist/        # ← takes whatever's locally built
CMD ["node", "dist/index.js"]
```

It **does not** run `tsc` inside the build. So `flyctl deploy -a boots-proposal-worker` ships whatever is in `worker/dist/` on disk at deploy time. **Always run `npm ci && npm run build` in `worker/` before `flyctl deploy`** or you'll ship stale code.

This is exactly what bit Damara on the previous deploys (Issue 1 in `~/.claude/plans/i-am-not-able-rosy-duckling.md`). The worker was running pre-PR#260 code claiming `collect_sources` jobs and failing them with `Unknown job type: collect_sources`.

---

## Queued PRs (strict order)

### PR 1 — `fix/client-intel-cancel-and-failure-path` (P0, do this first)

**Goal:** No more orphan-running runs. No more silent API bleed.

**Backend:**
- New helper in `worker/src/handlers/intel-pipeline-helpers.ts`:
  ```ts
  export async function withRunFailure<T>(
    runId: string,
    fn: () => Promise<T>,
  ): Promise<T> {
    try {
      return await fn();
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      const supabase = getSupabase();
      await supabase
        .from('client_intel_runs')
        .update({ status: 'failed', error_text: message, updated_at: new Date().toISOString() })
        .eq('id', runId);
      throw err;
    }
  }
  ```
- Wrap each of the six handler bodies (`collect-sources.ts`, `extract-intel.ts`, `apply-industry-pack.ts`, `score-intel.ts`, `await-human-review.ts`, `write-memory.ts`) in `withRunFailure(runId, async () => { …existing body… })`.
- Confirm `client_intel_runs.error_text` column exists (it should — saw it in the earlier-session SQL). If not, this PR also adds the migration.
- Worker tests: add a Vitest case that throws inside a handler and asserts the run is marked `failed`.

**API route:**
- New `app/api/client-intel/runs/[id]/cancel/route.ts` — POST handler that:
  - RLS-checks the run belongs to `active_org_id()`
  - Updates `status='failed'`, `error_text='cancelled by user'`, `updated_at=now()` only if the current status is non-terminal (`not in ('complete','failed','awaiting_review')`)
  - Returns the updated run shape

**UI:**
- `components/clients/ClientIntelSection.tsx`: add a Cancel button next to Refresh, visible only when `latestRun.status` is non-terminal AND not `awaiting_review`. POSTs to `/api/client-intel/runs/[id]/cancel`, then triggers a re-fetch of `latest-intel-run`.
- Same file (`ClientIntelSection.tsx:35-36`): add a `MAX_POLL_DURATION_MS = 5 * 60 * 1000` guard. Track poll start time; if elapsed > MAX, stop polling and render a "This run is taking longer than expected — try Refresh or Cancel" inline notice.

**Verification:**
1. Force a failure: drop the worker (`flyctl scale count 0 -a boots-proposal-worker`), trigger a run, click Cancel → chip should flip to `Research failed` within 2 s. Restore worker after.
2. Throw inside `extract-intel.ts` (temporarily) → run.status flips to `failed` automatically; UI chip flips without needing Cancel.
3. Auto-stop guard: temporarily set `MAX_POLL_DURATION_MS = 10_000`, trigger a run that hangs, confirm polling stops and the inline notice renders.

**Branch:** `fix/client-intel-cancel-and-failure-path`. Title: `fix: cancel button + auto-fail on handler error for client-intel runs`.

---

### PR 2 — `fix/extract-intel-json-repair` (P1, do right after PR 1 ships)

**Goal:** Fix the actual parse error that started this whole mess.

**Symptom from worker logs (2026-05-02T20:30:54Z):**
```
Job failed   error="Expected double-quoted property name in JSON at position 9129"   error_code=unknown
```
Position 9129 is mid-response (well under the 4096 max-tokens output ceiling), so this is a format glitch, not truncation. Most likely a single-quoted or unquoted property name in Claude's JSON output.

**File:** `worker/src/utils/extract-json.ts` (current implementation handles ```json fences, trailing commas, and truncation — see lines 27-61).

**Add a repair pass for:**
- Single-quoted property names: `{'foo': …}` → `{"foo": …}`
- Unquoted property names: `{foo: …}` → `{"foo": …}` (only when followed by `:` and outside strings)
- Smart-quote substitution: `'`/`'`/`"`/`"` → ASCII

Keep the existing repair chain (try-as-is → strip trailing commas → close truncated → smart repair). Add a final `JSON.parse` retry after the new pass.

Add Vitest cases in `worker/__tests__/utils/extract-json.test.ts` covering:
- `{'findings': []}` (single-quoted keys)
- `{findings: []}` (unquoted keys)
- `{"findings": [{"finding": "It's great",}]}` (trailing comma, already handled — keep as regression test)
- Mixed: ```json fence + smart quotes + trailing comma

Optionally also: bump `extract_intel.ts` `max_tokens` from `4096` to `8192` and add a one-shot retry on parse failure with a "Return strict valid JSON only — no comments, no single quotes" reminder. Decide based on PR size budget.

**Branch:** `fix/extract-intel-json-repair`. Title: `fix: repair single-quoted and unquoted JSON keys in extract-intel`.

---

### PR 3 — `fix/create-with-boots-redirect` (P2)

**Goal:** Stop dumping users on the full-screen client editor after Create with Boots.

**The bug:**
- `components/clients/ClientAddMenu.tsx:176` does `router.push('/clients/${clientId}?run=${runId}')`.
- That URL hits `app/clients/[id]/page.tsx` — the **full-screen edit form** (Name / Location / Type / Email / Phone / Service Category / Status / Notes / Activity). It does not render `ClientIntelSection` or `ClientIntelFindingsPanel` and ignores `?run=`.
- The intel panel ("What Boots Knows About This Client") only lives on `/clients` (the two-pane list view) when a client is selected via local React state (`app/clients/page.tsx:42`, `selectedClientId`).

**Fix (Option A from the plan, smaller diff):**
1. `app/clients/page.tsx`: in `ClientsPageContent`, read `searchParams.get('selected')` and `searchParams.get('run')`. Seed `selectedClientId` from `selected` on mount. Pass `run` as a prop down to `ClientDetailPanel` so `ClientIntelFindingsPanel` can mount with the right run if it's in `awaiting_review`.
2. `components/clients/ClientAddMenu.tsx:176`: change to:
   ```ts
   router.push(`/clients?selected=${clientId}&run=${startBody.runId}`);
   ```
   Also update the fallback at line 171 (run-start-failed path) to `router.push('/clients?selected=' + clientId)`.
3. Update `__tests__/unit/components/ClientAddMenu.test.tsx` to assert the new URL.

**Branch:** `fix/create-with-boots-redirect`. Title: `fix: redirect Create with Boots to two-pane list with selection`.

---

### PR 4 — backlog (don't ship without explicit ask)

- "Research this prospect" entrypoint inside the proposal editor (the proposal-scoped run that justifies `client_intel_runs.proposal_id`). Currently no UI surfaces this; the column is plumbed end-to-end but only reachable via API call.
- Trust-ladder Phase 2-5 (per memory `project_trust_ladder_prd.md`).
- Other items from `project_backlog_post_pr109_112.md` and `project_template_contract_limits.md`.

---

## State of the system as of session close

| Thing | State |
|---|---|
| Local `main` | Up to date with `origin/main` at `2886d31` |
| Worker app on Fly (`boots-proposal-worker`) | Image `7e11c3cf…` deployed 2026-05-02 20:28 UTC. Has all six spine-2 handlers. **No failure path on handler throw.** Two machines, both healthy. |
| Brain app on Fly (`boots-brain`) | Untouched; not on the client-intel critical path. |
| Stuck runs in `client_intel_runs` | Damara manually marked them `failed` during this session. Verify with: `select status, count(*) from client_intel_runs group by status;` |
| Test client `Partners Personnel` (`a8dd98ac-…`) | Run `3b28f4ed-…` marked failed. Useful target for re-testing once PR 1 ships. |
| Local dev server | Was running at `http://localhost:3000` on next-dev / Turbopack. |
| Modified files | `.claude/settings.local.json` (M); various untracked docs in `docs/handoffs/` and `docs/design/`. None blocking. |

---

## Files the next agent will touch (PR 1)

| File | Change |
|---|---|
| `worker/src/handlers/intel-pipeline-helpers.ts` | Add `withRunFailure` helper (and export). |
| `worker/src/handlers/collect-sources.ts` | Wrap body in `withRunFailure(runId, …)`. |
| `worker/src/handlers/extract-intel.ts` | Same. |
| `worker/src/handlers/apply-industry-pack.ts` | Same. |
| `worker/src/handlers/score-intel.ts` | Same. |
| `worker/src/handlers/await-human-review.ts` | Same. |
| `worker/src/handlers/write-memory.ts` | Same. |
| `worker/__tests__/handlers/intel-pipeline-helpers.test.ts` | New test for `withRunFailure`. |
| `app/api/client-intel/runs/[id]/cancel/route.ts` | New route. |
| `__tests__/api/client-intel-runs-cancel.test.ts` | New API test (RLS, terminal-state guard). |
| `components/clients/ClientIntelSection.tsx` | Cancel button + `MAX_POLL_DURATION_MS` guard. Lines 35-36 (constants), 134-166 (poll effect). |
| `__tests__/unit/components/ClientIntelSection.test.tsx` | Tests for Cancel button visibility + auto-stop. |

After PR 1 merges:
1. `cd worker && npm ci && npm run build && flyctl deploy -a boots-proposal-worker` (don't forget the build step!)
2. Verify with the 3 verification scenarios above
3. Then start PR 2

---

## Pinned reference files (don't re-discover)

- `docs/architecture/supabase-schema-playbook.md` — schema source of truth (per CLAUDE.md). Confirm `client_intel_runs.error_text` exists before writing to it.
- `docs/handoffs/2026-05-02-spine-2-client-intel-pipeline.md` — original spine-2 architectural plan (status sequence, sequencing).
- `docs/handoffs/spine-2-pr3-ui-session-start.md` — PR #261 scope (now shipped, but useful for context).
- `~/.claude/plans/i-am-not-able-rosy-duckling.md` — the diagnostic plan from this session. Already consumed; here for posterity.

---

## One-liner for the next session's first message

> "PR #261 shipped but client-intel runs silently fail and burn API credits. Read `docs/handoffs/pr-261-shipped-next-cancel-button-api-bleed.md` and start with PR 1 (`fix/client-intel-cancel-and-failure-path`)."
