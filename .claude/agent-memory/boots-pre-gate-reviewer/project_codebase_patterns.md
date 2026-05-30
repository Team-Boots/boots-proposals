---
name: project-codebase-patterns
description: Recurring patterns, gotchas, and anti-patterns specific to boots-proposals reviewed so far
metadata:
  type: project
---

## agent_runs RLS pattern

`agent_runs` query in `app/api/brain/status/[id]/route.ts` does NOT include an explicit `.eq('org_id', ctx.orgId)` filter — it relies on RLS for org scoping. The comment "scoped to org via RLS" is intentional. Do not flag this as a bug when reviewing future diffs on this route unless the RLS policy is being changed.

**Why:** As of 2026-05-27, the pre-existing query pattern was confirmed present before the brain-streaming PR. The proposals query does add the explicit org_id filter as a secondary guard.

## internal_log type

`internal_log` in `lib/database.types.ts` is typed as `Json | null` at the DB layer, but the `AgentRun` local interface in `app/generate/run/page.tsx` re-casts it as `InternalLogEntry[] | null`. Type predicate guards at the filter call site (`typeof entry === 'object' && entry !== null && 'section_key' in entry`) are the correct pattern for safe narrowing on this field.

## IIFE pattern in JSX

The writing-phase status block in `app/generate/run/page.tsx` uses `{agentRun?.status === 'writing' && (() => { ... })()}` — an immediately invoked function expression in JSX. This is intentional to keep complex inline derivation readable without extracting a component. Acceptable here; watch for it becoming a recurring pattern across multiple status blocks.

## Streaming / section progress pattern (added PR feat/brain-streaming, 2026-05-27)

- `boots-brain/agents/writer.py` uses `client.messages.stream()` context manager
- `accumulated_text` is the source of truth for JSON parsing (not `response.content[0].text`)
- `stream.get_final_message()` is called after the loop to get stop_reason and check for refusal
- Section detection via `_detect_sections_in_progress()` runs on every chunk — safe because keys are always written before their values in Claude's JSON output
- The `sections_written` closure in orchestrator is safe: `run_writer` is synchronous (no `await`, no threads), so only one callback fires at a time per writer pass

## Python closure safety in orchestrator while loop

`sections_written = []` and `_on_section_progress` are re-defined on each iteration of the `while True` writer-reviewer loop. Because `run_writer` is synchronous, there is no concurrency risk — the closure captures the list correctly on each pass.
