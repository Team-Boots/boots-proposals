# AI Brain Phase 1 — Session Handoff
**Date:** 2026-02-18
**Plan file:** `docs/plans/2026-02-18-ai-brain-architecture.md`

---

## Why we stopped here

1. **Token usage was too high.** Long session = compressed context = higher chance of confident-sounding assumptions. Not safe to continue making code decisions.

2. **Unstaged changes needed human eyes first.** Before doing `git stash`, run these to see what actually changed — do not assume:
   ```bash
   git diff components/BootsChatBubble.tsx
   git diff components/BootsChatPanel.tsx
   git diff components/PortalHeader.tsx
   git diff components/ProposalEditor.tsx
   ```
   Review each diff. If the changes look intentional, commit them separately with a clear message. If they look wrong or unknown, investigate before touching anything.

3. **Remote is ahead of local.** After you sort the unstaged changes, sync with remote:
   ```bash
   git pull --rebase origin main
   git push origin main
   ```

---

## What was completed (Tasks 1–7)

All committed to `main`. Everything in `boots-brain/` is new — it does not touch any existing Node.js worker code.

| Task | What was built | Status |
|------|---------------|--------|
| 1 | DB migration `017_ai_brain_schema.sql` — `org_brain`, `client_intelligence`, `agent_runs` tables + 4 new `proposals` columns (`brain_status`, `requirements_context`, `generated_by_brain`, `needs_human_review`) | ✅ Committed + applied to Supabase |
| 2 | `boots-brain/` Python service scaffold — `fly.toml`, `Dockerfile`, `config.py`, `requirements.txt` | ✅ Committed |
| 3 | `boots-brain/db.py`, `boots-brain/main.py`, migration `018_brain_claim_rpc.sql` (claim RPC), FastAPI poll loop | ✅ Committed + applied to Supabase |
| 4 | `boots-brain/memory/org_brain.py`, `boots-brain/memory/client_intel.py` — memory queries with cold start handling | ✅ Committed |
| 5 | All agent nodes: `context_node.py`, `strategist.py`, `writer.py`, `reviewer.py`, `commit_node.py`, `state.py` — with token optimizations | ✅ Committed |
| 6 | `boots-brain/agents/orchestrator.py` — full pipeline wired together | ✅ Committed |
| 7 | Deployed `boots-brain` to Fly.io. Poll loop confirmed running — logs showed both machines polling `claim_next_brain_proposal` every 3 seconds. Health endpoint confirmed 200 OK. | ✅ Live at `https://boots-brain.fly.dev` |

**boots-brain test suite: 15/15 passing**

---

## Token optimizations applied (already in code)

These were agreed and baked into the committed agent files:

| Change | File | Detail |
|--------|------|--------|
| Reviewer uses Haiku not Sonnet | `agents/reviewer.py` | `claude-haiku-4-5-20251001` — ~80% cheaper, JSON validation only |
| Strategist thinking budget capped | `agents/strategist.py` | 1500 tokens (was 5000) |
| Writer max_tokens reduced | `agents/writer.py` | 8192 (was 16384) |
| Max review iterations = 1 | `fly.toml` | `REVIEWER_MAX_ITERATIONS=1` |

Estimated cost per proposal: **~$0.15–0.30** (down from $0.60–1.00+)

---

## Fly.io notes

- App name: `boots-brain`
- Region: `ord` (Chicago)
- Two machines were created automatically by Fly.io (HA default). To scale to 1:
  ```bash
  fly scale count 1 --app boots-brain
  ```
- `min_machines_running = 1` is correct — poll loop must stay alive. Do not change to 0.

---

## What still needs to be done (Tasks 8–11)

Pick these up in a fresh session. Read the plan file first:
`docs/plans/2026-02-18-ai-brain-architecture.md`

### Task 8 — Next.js API route `/api/brain/generate`
- Create: `app/api/brain/generate/route.ts`
- Create: `__tests__/api/brain-generate.test.ts`
- What it does: receives client_name + requirements_context, creates a proposal row with `brain_status = 'queued'`, returns `{ proposal_id, brain_status }`
- Full spec + test cases in the plan file

### Task 9 — BrainGenerateModal component
- Create: `components/BrainGenerateModal.tsx`
- Create: `__tests__/components/BrainGenerateModal.test.tsx`
- What it does: modal with client name input + brain dump textarea + "Generate with Brain" button
- Full spec + test cases in the plan file

### Task 10 — AgentProgressDisplay component
- Create: `components/AgentProgressDisplay.tsx`
- Create: `__tests__/components/AgentProgressDisplay.test.tsx`
- What it does: shows live agent status (thinking → strategizing → writing → reviewing → done), human review warning banner
- Full spec + test cases in the plan file

### Task 11 — Wire it all into the Proposals page
- Modify: `app/proposals/page.tsx`
- Add: "Generate with Brain" button alongside existing "New Proposal" button
- Add: Supabase Realtime subscription on `agent_runs` filtered by `proposal_id`
- On `status === 'done'`: redirect to `/proposals/{proposal_id}`
- Full Realtime subscription pattern in the plan file

### Task 12 — Manual smoke test
- No code. Checklist in plan file.
- Log in as `damara@bootsagentai.com`
- Click Generate with Brain, fill in client + brain dump, watch live progress, verify proposal

---

## Important: Python 3.9 quirk (local only)

The Mac runs Python 3.9 but the Docker container uses Python 3.12. The code uses `Optional[dict]` instead of `dict | None` for compatibility with the local test runner. This is correct — do not change it.

To run boots-brain tests locally:
```bash
cd boots-brain
/Users/agentboots/Library/Python/3.9/bin/pytest tests/ -v
```

---

## Key architectural reminder

The boots-brain Python service and the existing Node.js worker (`boots-proposal-worker`) are **completely separate**. They poll different job types. No HTTP between them. Supabase is the message bus. The existing system is untouched.

- Old path: `brain_status = NULL`, generates via Node.js worker
- New path: `brain_status = 'queued'`, generates via Python brain

Both paths work simultaneously during Phase 1.

---

*Handoff written 2026-02-18. Next session: start at Task 8.*
