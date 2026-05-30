# Handoff — Spine-1 shipped, next is Spine-2 (`agent_runs.client_id` + repoint `boots-brain` writes)

**Date:** 2026-05-01
**Author:** Claude (handoff for fresh session — Supabase MCP now connected)

## What just shipped (this session)

- **#256** — `feat(clients): read-only intelligence dossier on detail panel (Spine-1)` (open)

### Spine-1 (#256) actually shipped:

- **`app/api/clients/[id]/intelligence/route.ts`** (new) — `GET` endpoint, org-scoped, `Promise.allSettled` over `client_intelligence` (matched on `client_id`) and `prospect_intelligence` (matched on `clients.name`). Returns `{ client_intelligence: …|null, prospect_intelligence: …|null }`.
- **`components/clients/ClientIntelSection.tsx`** (new) — Read-only dossier rendered between Info card and Related Quotes inside `ClientDetailPanel`. Psychographics grid (snake_case → Title Case humanization, tolerant of any JSONB value type), deal-history timeline with WON/LOST/PENDING pills (emerald/red/amber matching FU-A palette), `prospect_intelligence.profile` fallback when only pre-research exists, "Last updated …" footer.
- **`components/clients/ClientAddMenu.tsx`** (new) — Replaces the bare yellow Add button on `/clients` with a chooser popover. **Create manually** → existing `/clients/new` form (untouched). **Create with Boots** → disabled with "Coming soon" badge + tooltip "Available once Spine-2 wires research runs to clients". Escape and outside-click close.
- **`app/clients/page.tsx`** — swaps the Add button for `<ClientAddMenu />`; drops unused `UserPlus` import.
- **`components/clients/ClientDetailPanel.tsx`** — imports + renders `<ClientIntelSection clientId={client.id} />` between Info card and Related Quotes.
- 11 new tests (5 `ClientIntelSection` + 2 `ClientAddMenu` + 4 API route); existing `ClientDetailPanel.test.tsx` updated to mock the new fetch. **877-test suite green**; lint + typecheck + build all pass.

### Decisions baked into Spine-1 (don't re-litigate)

- **Two-pane empty state ("Select a client to view details") is unchanged.** Dossier only renders once a client is selected.
- **Standalone `/clients/[id]` editor route stays the deep-altitude editor.** The two-pane detail pane (`ClientDetailPanel`) is the canonical glance surface — same altitude split as `/brain` vs `/settings/brain`.
- **Read-only first.** No Edit/Forget controls; the brain pipeline owns writes. Manual editing of intel is deferred indefinitely.
- **No "Refresh research" button.** That requires `agent_runs.client_id` (Spine-2).
- **No HITL strategy approval re-home** from `/generate/run`. Deferred.
- **Add-button chooser, not redirect.** Damara's call: `/clients/new` (manual) and "Create with Boots" (research-driven) are two distinct entry paths, both surfaced from the Add button. Spine-3 is the conversational redirect into the "with Boots" path — not into `/proposals/new/chat`. **This is a reframe of the pre-Spine-1 architecture doc**, which described Spine-3 as proposal-side conversational dispatch. Spine-3 is now scoped to client-intelligence creation; proposal generation is a downstream consumer.

## Live schema reality (verified via boots-brain code; verify with Supabase MCP at session start)

You now have the Supabase MCP connected. **First thing to do:** confirm these match production. The playbook (`docs/architecture/supabase-schema-playbook.md`) was the source of truth for Spine-1; if MCP shows drift, fix the playbook in the same Spine-2 PR.

**`client_intelligence`** (per playbook — confirm via MCP):
- `id uuid PK`, `org_id uuid`, `client_id uuid NULL`, `client_name text`
- `psychographics jsonb NULL` — free-form `{ key: string|number|object|… }` merged over time by `boots-brain/memory/client_intel.py::_merge_psychographics`
- `deal_history jsonb NULL` — array of `{ date, proposal_id, pitch_angle, outcome, reasoning }` appended per run
- `embedding vector NULL`, `updated_at timestamptz NULL`, `source_id uuid NULL`, `external_id text NULL`, `source_document_id uuid NULL`

**`prospect_intelligence`** (per playbook):
- `id uuid PK`, `org_id uuid`, `prospect_name text`, `website_url text NULL`, `profile jsonb`, `cached_at timestamptz NULL`, `created_at timestamptz NULL`

**`agent_runs`** (per playbook — **this is the table Spine-2 mutates**):
- Today: `proposal_id` is `NOT NULL`. There is no `client_id` column. Confirm both via MCP before writing the migration.

## What's next — Spine-2 (`agent_runs` schema migration + repoint boots-brain writes)

**Branch:** `feat/agent-runs-on-clients` (off fresh `main` after #256 merges)

**Goal:** Make `agent_runs` first-class against clients, not just proposals. This unlocks:
- The "Create with Boots" entry on `/clients` (currently disabled in Spine-1)
- A "Refresh research" button on `ClientDetailPanel`
- The HITL strategy-approval surface on `/clients/[id]` for runs awaiting approval
- Spine-3's conversational client creation (which queues research without a proposal in scope)

### Migration (per architecture doc §6 — verify column types via MCP first)

```sql
ALTER TABLE agent_runs ADD COLUMN client_id uuid REFERENCES clients(id) ON DELETE CASCADE;
ALTER TABLE agent_runs ALTER COLUMN proposal_id DROP NOT NULL;
ALTER TABLE agent_runs ADD CONSTRAINT agent_runs_target_check
  CHECK (client_id IS NOT NULL OR proposal_id IS NOT NULL);
CREATE INDEX agent_runs_client_id_status_idx ON agent_runs(client_id, status);
```

No backfill required — existing rows retain `proposal_id`. New research runs populate `client_id`.

**RLS reality check:** existing `org_id` filter is sufficient per the architecture doc. Verify via MCP that `agent_runs` policies use `active_org_id()` and don't reference `proposal_id` directly — if they do, the policy needs updating to handle either path.

**Playbook update is mandatory in the same PR** — `CLAUDE.md` enforces "every PR that adds or modifies a migration MUST also update the playbook." Update the `agent_runs` table definition in `docs/architecture/supabase-schema-playbook.md`.

### boots-brain repoint (Python)

`boots-brain/memory/client_intel.py` already writes to `client_intelligence` / `prospect_intelligence`. The repoint is in the orchestrator that **queues** runs — find where `agent_runs` rows are inserted with `proposal_id` and gate on whether the trigger is client-context or proposal-context. Likely files:

```bash
grep -rn "agent_runs\|insert.*agent_run" boots-brain/
```

For Spine-2, write paths to keep:
- Proposal-context runs: continue setting `proposal_id`, leave `client_id` null
- Client-context runs (new "Refresh research" / "Create with Boots"): set `client_id`, leave `proposal_id` null
- Future Spine-3: same as client-context, but triggered from chat tool-call

### UI work in Spine-2

Once the migration lands and runs can be client-scoped:

1. **Re-enable "Create with Boots"** in `components/clients/ClientAddMenu.tsx`. Today it's disabled with `disabled` + tooltip "Available once Spine-2 wires research runs to clients". Replace with a click handler that POSTs to a new `POST /api/clients/research` (or similar) endpoint which creates the `clients` row, the `prospect_intelligence` row, queues an `agent_run` with `client_id`, and redirects to `/clients/[id]?run=<run_id>` so the user lands on the dossier with a pending-run banner.
2. **Add "Refresh research" button** to `ClientIntelSection` header. POSTs to the same endpoint with the existing `client_id`; queues a new run that merges into existing `client_intelligence`.
3. **HITL strategy approval surface.** Lives on `ClientDetailPanel` while `agent_runs.status = 'awaiting_approval'`. Reuse the existing component from `/generate/run` — find it via `grep -rn "awaiting_approval" app/ components/`. Don't rebuild. Approval/rejection updates `agent_runs.status` and either resumes the pipeline or stops it.
4. **Run-state chip.** When a run is in flight for the displayed client, surface it in `ClientIntelSection` (e.g., "Boots is researching… ⏳" with progress).

### Suggested PR boundary

Spine-2 is a meaty PR. Consider splitting at the migration boundary:
- **Spine-2a:** Migration + boots-brain repoint + playbook update. No UI changes. Verifies the schema works under CI/CD.
- **Spine-2b:** UI work (Create with Boots, Refresh research, HITL re-home, run-state chip) on top of Spine-2a.

If blast radius stays small (the migration is additive, the boots-brain change is one site), bundling 2a + 2b is acceptable per Damara's "cost-aware bundling" preference. Decide at session start based on diff size.

### Constraints carried from Spine-1

- One logical change per PR. Don't bundle Spine-2 with Spine-3 (conversational creation).
- DB schema changes need explicit Damara approval BEFORE the migration is written. Show the SQL first, then write the file in `supabase/migrations/`.
- Migration filenames follow `YYYYMMDDHHMMSS_description.sql` — check `supabase/migrations/` for the latest timestamp before naming yours.
- `proxy.ts` is protected — don't touch.
- Tailwind tokens: `text-gray-900` primary, `text-gray-600` meta, navy titles, gold accents, emerald/amber/red status pills.
- Run all four gates before push: `npm run lint && npm run typecheck && npm test && npm run build`.

## Pre-flight checks at Spine-2 session start

```bash
# Sync
git checkout main && git pull origin main

# Verify Spine-1 merged
gh pr view 256 --json state

# CRITICAL — verify schema reality via Supabase MCP (now connected):
# 1. SELECT column_name, data_type, is_nullable FROM information_schema.columns
#    WHERE table_name = 'agent_runs' ORDER BY ordinal_position;
# 2. SELECT polname, polcmd, qual, with_check FROM pg_policy
#    WHERE polrelid = 'public.agent_runs'::regclass;
# 3. SELECT count(*) FROM agent_runs WHERE proposal_id IS NULL;  -- expect 0 today
# 4. SELECT count(*) FROM client_intelligence;
# 5. SELECT count(*) FROM prospect_intelligence;

# Find the boots-brain insert site
grep -rn "agent_runs\|from.*agent_run" boots-brain/

# Confirm latest migration timestamp for your new filename
ls supabase/migrations/ | tail -5
```

## Sequencing reminder

Per `docs/architecture/proposal-flow-unified.md` §8 (and the Spine-1 reframe):

1. ~~PR FU-B~~ ✅ #254
2. ~~Spine-1~~ ✅ #256 (read-only client intel dossier)
3. **Spine-2** — `agent_runs.client_id` + nullable `proposal_id` + CHECK; repoint boots-brain writes; UI: re-enable Create with Boots, add Refresh research, HITL re-home, run-state chip ← **NEXT**
4. **Spine-3** — Conversational client creation. Reframed: chat tool-call (`create_client_and_research`) detects new prospect mention and queues a Spine-2 client-context run. Lives on a `/clients` chat surface (or as a chooser entry); **not** the proposal entry as the original architecture doc described.
5. **Spine-4** — Deal Brief review screen at `/proposals/[id]/brief` — also where Confidence % becomes real.
6. **Spine-5** — Risk Flags pre-send checklist on `/proposals/[id]` — also where "Needs reply" / "Draft — missing pricing" pills get their signal source.
7. **Spine-6** — Client Decision Page on `/c/[slug]` (×2 PRs).
8. **PR 6b** — `extract_deal_brief` worker handler.
9. **PR 8** — Wire Upload/Notes/Chat to extractor + `client_intelligence` join.

## Source-of-truth docs to re-read at session start

- `docs/architecture/proposal-flow-unified.md` — adopted v3 architecture doc. §6 has the migration SQL, §8 sequencing.
- `docs/architecture/supabase-schema-playbook.md` — canonical schema reference. **Read before writing the migration**, and update it in the same PR. Verify against live DB via Supabase MCP — playbook drift gets fixed in the migration PR.
- `/Users/agentboots/boots-proposals/CLAUDE.md` — protected files, forbidden patterns, branch + commit conventions, schema source-of-truth rule, migration-needs-approval rule.
- This file (`docs/handoffs/spine-1-shipped-next-spine-2-agent-runs-client-id.md`)

## Reframe to the architecture doc

The original `proposal-flow-unified.md` described Spine-3 as **conversational client creation in `/proposals/new/chat`** — Boots-in-chat detects a new prospect, queues research, and continues the proposal conversation. Damara reframed this during Spine-1:

> Spine-3 conversational client creation is a redirect to the `/clients/new` screen and this is unrelated to proposals — it's to build the intelligence for when proposal worker runs.

So:
- **Client intelligence** is its own surface (`/clients`) with its own entry paths (manual form, "Create with Boots" research, future conversational).
- **Proposal generation** consumes that intelligence at draft time but does not create clients inline. The proposal worker reads `client_intelligence` joined on the proposal's `client_id`.
- **Spine-3** lives on the client side, not the proposal side. The conversational entry probably lands the user on `/clients/[id]` with a pending research run, then they continue from there to `/proposals/new` if/when ready.

This deserves an architecture-doc update in Spine-2 or Spine-3 — the v3 doc's §4 conversational dispatch flow no longer matches the agreed direction. Mention this to Damara at session start; she may want a small docs-only PR to update §4 before Spine-2 lands.

## What NOT to bundle into Spine-2

- Conversational client creation in chat — that's **Spine-3**.
- Deal Brief review screen — that's **Spine-4**.
- Confidence % column or chip — deferred to Spine-4.
- Re-enabling **Create with Boots** before the migration lands — keep the disabled state until `agent_runs.client_id` exists.

## Outstanding open PRs at end of this session

- **#256** — feat(clients): Spine-1 read-only intelligence dossier (this session)

Should merge cleanly. Spine-2 branches off `main` once it lands.

## Settled decisions (don't re-litigate)

- Two-pane sidebar + detail is canonical for `/clients` and `/proposals`. Spine-1 lives in the detail pane, not a separate route.
- Standalone `/clients/[id]` editor stays as the deep-altitude editor. Two-pane detail pane is glance altitude.
- Add-button chooser pattern: manual + research, both surfaced from one button. Don't replace it with a redirect.
- Spine-3 is client-side, not proposal-side. Proposal generation consumes intelligence, doesn't create it inline.
- Read-only first for client intel UI. Manual editing controls are not on the roadmap; brain pipeline owns writes.
- Schema source of truth is `docs/architecture/supabase-schema-playbook.md`; live DB beats playbook on conflict, and any drift gets fixed in the same migration PR.
- Handoff docs live in `docs/handoffs/` in repo. Design pins live in `docs/design/` in repo.
- `lib/proposal-status.ts` is the single source for proposal display labels (from FU-B) — don't rewire status logic outside it.

## Untracked doc cruft from prior sessions

There are stale untracked files in `docs/architecture/` and `docs/handoffs/` left over from prior sessions:

```
docs/architecture/0b-proposal-flow-unified-DRAFT.md
docs/architecture/OLD-proposal-flow-unified.md
docs/design/                                        (whole directory)
docs/handoffs/0b-proposal-flow-unified-DRAFT.md
docs/handoffs/claude-read-the-boots-templates-concurrent-lampson.md
docs/handoffs/pr-5-shipped-next-pr-fu-a-brain-bullets.md
docs/handoffs/pr-fu-a-shipped-next-pr-fu-b-proposals-list.md
docs/handoffs/read-claude-plans-0b-proposal-flow-unif-rippling-stardust.md
docs/handoffs/read-the-last-plan-gentle-haven.md
docs/handoffs/we-are-ready-to-lexical-lightning.md
```

Spine-1 didn't touch them. They predate the canonical-docs reorg. Decide at Spine-2 start whether to commit, delete, or `git clean` — separate from the Spine-2 PR either way.
