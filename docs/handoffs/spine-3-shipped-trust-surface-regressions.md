# Handoff — Spine-3 dispatched, but the trust surface is not what Damara expected

**Session date closed:** 2026-05-02
**Branch open in repo:** `feat/conversational-client-dispatch` (uncommitted at handoff time — local diff includes Spine-3 chat tool wiring + a follow-up sync fix on `app/clients/page.tsx`)
**PR not yet opened.** Damara wants to start a new session before commit.

---

## Why Damara stopped this session

She remembered an earlier trust surface where she could **watch the agents work in real time** ("researcher → writer → etc") and then review/edit/remove individual findings. What she sees today, after Spine-3 dispatch, is:

1. **No real-time agent narration.** The detail panel just shows a static "Boots is researching" chip until polling flips to `awaiting_review`. No streaming view of what the agent is doing right now.
2. **Findings sometimes show with no per-finding controls** — only an "Approve all remaining" CTA. (See screenshot in chat.)
3. **No edit/remove controls** on approved findings — once findings land they are read-only forever.
4. **Chat dispatch goes "dark."** The user types "client is X, website is Y", the chat says "Boots is researching X" and renders the dispatch link card, but if they don't click the link they get no in-chat progress and no notification when research completes. Refreshing the page and clicking the client in the left nav reveals research already happened.

Damara's exact words: *"i'm very confused with this design."* She wants the next session to start fresh with this brief and decide whether to invest in restoring the trust surface OR ship what's there with sharper messaging.

---

## What's actually in the code today (audited, not assumed)

### Real-time agent narration: never built
- Searched `worker/src/handlers/`, `app/api/`, and migrations for any streaming/SSE/`run_steps`/`agent_steps` table or endpoint. **Nothing.** The closest thing is the `client_intel_runs.status` enum (`pending → collecting_sources → extracting → applying_pack → scoring → awaiting_review → complete | failed`).
- The status chip in `components/clients/ClientIntelSection.tsx` polls `/api/clients/[id]/latest-intel-run` every 2s and just renders the current status string. Five enum values flip as the worker chains its handlers, but there's no per-step description, per-step timing, or live "what is the agent doing right now" surface.
- Damara's memory of "researcher → writer" likely refers to the **`/generate` route** that boots-brain (Python FastAPI on Fly.io) drives — that flow does have multi-agent narration. The Spine-2 client_intel pipeline is a *different* worker on the same DB queue and was built without any of that surface.

### Per-finding approve/reject: built, but gated tightly
- `components/clients/ClientIntelFindingsPanel.tsx:379-389` renders thumbs-up/thumbs-down buttons per finding. They are gated by `canDecide={run.status === 'awaiting_review'}` (line 291).
- The "Approve all remaining" CTA is gated the same way at line 250: `const showApproveAll = run.status === 'awaiting_review' && pendingCount > 0`.
- **Bug to verify:** the screenshot Damara sent shows the findings list rendered WITHOUT per-finding buttons AND without the "Approve all" footer. Means `run.status !== 'awaiting_review'` at render time. Possible causes:
  - The run was already auto-approved (check `requires_approval` flag — chat-tool path sets this `true` via `dispatchClientIntelRun` default, so it should land in `awaiting_review`).
  - The polling component isn't refreshing the `run` object when status flips, so the panel is stuck reading a stale `run.status`. Check `app/api/clients/[id]/intelligence` cadence and `ClientDetailPanel` re-render path.
  - The findings shown are from a *previous* completed run (the panel may be rendering the latest findings regardless of run state). Check the join: `findings.run_id` vs the `latest run` object the panel reads.

### No edit/remove on approved findings: by design (Spine-1 read-only decision)
- Memory `project_phase1_operations_brain_ui.md`: **"Spine-1 is read-only. No Edit/Forget controls on intel; brain pipeline owns writes. Manual editing of intel is not on the roadmap."**
- That decision was made before Damara saw the surface in production. She is now pushing back. **This is a roadmap call**, not a bug.

### Chat dispatch UX dead zone: real bug
- The chat tool returns `{ status: 'dispatched', clientId, clientName, runId }`. The chat panel renders an amber link card (`Boots is researching {client} → View research →`).
- After that, the chat goes silent. The user has no:
  - Status updates inside the chat ("collecting sources... extracting... awaiting your review")
  - Notification when the run finishes
  - Inline preview of findings without leaving the chat panel
- The "View research" link does work (we fixed a soft-nav sync bug on `app/clients/page.tsx` this session — see "Diff in flight" below), but if the user doesn't click it, they have to refresh and navigate manually. Damara walked exactly this path and was confused.

---

## Diff in flight (uncommitted on `feat/conversational-client-dispatch`)

```
__tests__/unit/api/chat.test.ts             (+147)
__tests__/unit/lib/client-intel-chat-tool.test.ts  (NEW, +260, 6 tests)
app/api/chat/route.ts                       (+86)  tool-use loop, max 2 iters, support mode only
app/api/client-intel/start/route.ts         (-88+12) refactored to use shared helper
app/clients/page.tsx                        (+9)   useEffect to sync ?selected= on soft nav
components/BootsChatPanel.tsx               (+48)  ChatDispatch type + amber link card
lib/client-intel/dispatch.ts                (NEW, ~95) shared dispatchClientIntelRun helper
lib/client-intel/chat-tool.ts               (NEW, ~110) CREATE_CLIENT_AND_RESEARCH_TOOL + executor
lib/prompts/surfaces/support.ts             (+3)   "New-Prospect Detection" guidance
```

All four checks green: lint, typecheck, 937 tests, build.

**Bugs fixed during this session after Damara's first test:**
1. Insert was using `status: 'prospect'` on `clients` — the table CHECK is `status IN ('active','lead','archived')`. Changed to `'lead'` in `lib/client-intel/chat-tool.ts:88`.
2. Soft-nav from chat link didn't update the right pane — `app/clients/page.tsx` only seeded `selectedClientId` on initial mount. Added a `useEffect` to sync state when `?selected=` changes (lines ~55-64).

---

## What the next session should decide BEFORE writing more code

These are roadmap calls. Don't shortcut them.

### Q1 — Is real-time agent narration in scope for the client_intel pipeline, or is it a separate "Boots Studio" surface?
The Python boots-brain `/generate` flow already has it. The Spine-2 worker is a JS chain on the jobs queue with no per-step events. Building narration here means either:
- **Option A:** Add a `client_intel_run_events` table + insert per-handler-phase + stream via Supabase Realtime to the panel. ~1 week of work, real cost.
- **Option B:** Inflate the existing 5-status enum into something richer (e.g. each handler emits sub-statuses) and keep polling. Cheaper but still polling.
- **Option C:** Don't narrate. Sharpen the chip + add a chat-side status updater so the chat panel polls the run too and updates its dispatch card ("Researching... 30s elapsed... Done — 11 findings ready to review").

Damara's prior comment about "watching agents in real time" — confirm whether that memory is the Python `/generate` flow (which is staying around, per the architecture reframe) or a true requirement for the new pipeline.

### Q2 — Should approved findings be editable / removable?
The Spine-1 memory says no. The user is now asking why not. Two paths:
- **Keep read-only**, but add a "Re-research" button that triggers a new run and supersedes the prior findings. The brain pipeline owns writes.
- **Allow inline edit on approved findings**, with audit trail. This is a real product decision because it changes the trust contract: was Boots wrong, or did the user just override Boots? Need to decide what `client_intelligence` represents.

### Q3 — Why are per-finding approve/reject buttons not visible in Damara's screenshot?
This is the only one that's likely a real bug, not a roadmap call. **Reproduce path:**
1. Pick a client with `client_intel_runs` status NOT `awaiting_review` and findings present (look in DB).
2. Open `/clients?selected={id}` and inspect what the panel renders.
3. Check the ClientDetailPanel data flow — is it passing the `run` from the latest run, or is the panel showing findings from an earlier `complete` run while a NEW run is mid-flight?

Suspect: the panel reads "all findings for this client" + "latest run object", and the latest run already auto-flipped to `complete` (skipping `awaiting_review`) because something in the worker chain didn't honor `requires_approval=true`. Check `worker/src/handlers/await-human-review.ts` and `worker/src/handlers/score-intel.ts` — does the chain stop at `awaiting_review` when `requires_approval=true`, or does it always proceed?

### Q4 — Chat dispatch dead zone
Concrete fix scope (no roadmap call needed):
- The dispatch card in `BootsChatPanel.tsx` should poll `/api/client-intel/runs/{runId}` every 2-3s after dispatch.
- Update the card text as status flips: "collecting sources" → "extracting findings" → "ready for your review (N findings)".
- When status hits `awaiting_review`, swap the card CTA from "View research →" to "Review N findings →" with a number badge.
- When the user dismisses the chat panel mid-run, surface a one-time toast/badge on the floating bubble when the run completes.

This is ~1 PR. Pure UX wiring, no schema change.

---

## Recommended next-PR order (proposal, not a directive)

1. **`fix/client-intel-await-review-gating`** — diagnose Q3, find why per-finding controls don't show. Smallest blast radius. Ship first.
2. **`feat/chat-dispatch-progress-card`** — Q4, wire the dispatch card to poll and update.
3. **Roadmap conversation with Damara** — answer Q1 + Q2 in writing before any more code on this surface.

Then circle back to commit/push/PR the Spine-3 branch — but the chat-side dead-zone fix should ride in the SAME PR as the Spine-3 commit so Damara isn't left with a half-experience after merge.

---

## State of the system as of session close

| Thing | State |
|---|---|
| Local branch `feat/conversational-client-dispatch` | All Spine-3 changes + clients-page sync fix, all checks green, NOT committed |
| Worker on Fly (`boots-proposal-worker`) | Image from PR #260/#262 era; Spine-3 needs no worker changes (uses existing `collect_sources` handler) |
| Real client created during testing | `Beacon Hill` (or similar BHSG name) — at least one `client_intel_runs` row exists for it. Verify with: `select id, status, requires_approval, created_at from client_intel_runs where client_id in (select id from clients where name ilike '%beacon%') order by created_at desc;` |
| Stuck/orphaned runs | Possible — Damara's screenshot shows findings without awaiting_review controls. Investigate per Q3. |

---

## One-liner for the next session's first message

> "Read `docs/handoffs/spine-3-shipped-trust-surface-regressions.md`. Don't commit my Spine-3 branch yet — start with Q3 (per-finding approve/reject visibility bug), then we decide on Q1/Q2 before I touch any more product surface."
