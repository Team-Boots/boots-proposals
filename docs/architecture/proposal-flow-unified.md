# Proposal Flow Unified

**Status:** Adopted — Phase 0 §0B architecture decision.
**Approved:** 2026-05-01
**Supersedes:** Master plan §0B options (A/B/C). Adopts a refined "one-spine, two-engines, conversational dispatch" model.

---

## 1. The model

The portal is two domains, two engines, one continuous conversation.

- **Client intelligence** is the agent pipeline's job. `boots-brain` (Python on Fly.io) runs Researcher → Strategist → Writer → Reviewer to populate `client_intelligence` and `prospect_intelligence`. Output is rendered on `/clients/[id]` as a structured intel dossier — the canonical home for what Boots knows about each client.
- **Proposal generation** is the proposal worker's job. `boots-proposal-worker` (Node on Fly.io) runs `generate_proposal`, `extract_text`, and the new `extract_deal_brief` (PR 6b) to compose Deal Briefs and proposal sections.
- **The user never thinks about which engine.** Boots is the operator. Whether the user is on Chat with Boots or on `/clients/[id]`, the conversation is continuous. Boots dispatches work between engines, narrates progress, and brings results back to the user.

This matches the worker topology already running in production. It also matches the conversational front-door / back-office dispatch pattern: one continuous user experience, multiple back-office systems doing real work, the user never feels the seams.

---

## 2. The trust spine

The four cards on `/proposals/new` are inputs that feed the spine. The spine is the product:

1. **What Boots Knows** — `org_brain` (live)
2. **What Boots Knows About This Client** — `client_intelligence` / `prospect_intelligence` rendered on `/clients/[id]`
3. **Deal Brief** — `proposal_context.answers` review screen between intake and draft
4. **Proposal Risk Flags** — pre-send checklist on `/proposals/[id]`
5. **Client Decision Page** — `/c/[slug]` buyer CTAs: approve, ask, select package, pay deposit, schedule kickoff
6. **Recent Proposal Intelligence** — `/proposals` list with Viewed × N, Confidence %, status pills

---

## 3. The four entry surfaces on `/proposals/new`

`Quick Create` is dropped (= Build Template). `Duplicate` is a row action on `/proposals`, not a home card. `Blank editor` is a small "skip ahead" link below the cards. That leaves four primary inputs:

| Card | Engine | Microcopy |
|---|---|---|
| **Upload Docs** | Extractor (PR 6b) | Drop transcripts, PDFs, or RFPs. Boots extracts a Deal Brief from your call materials, joins with what it knows about the client, then drafts. |
| **Paste Notes** | Extractor (PR 6b) | Paste meeting notes or a brain dump. Boots extracts a Deal Brief, joins with client intel, then drafts. |
| **Chat with Boots** | Extractor + in-chat client creation | Talk it through. Boots asks the right questions, sets up new clients automatically, and drafts when ready. |
| **Build Template** | Manual + Boots AI assist | Build a reusable template by hand. *Manual — not auto-generated.* |

**Full-Service Draft is removed from the home grid.** It moves to `/clients/[id]` as "Refresh research" and to a repurposed `/generate` route as "Add a new prospect."

**Build Template stays in the grid** with honest framing — the "not auto-generated like the others" microcopy is the air-clearing line. Some users want a manual driver with conversational assist; this is that path.

---

## 4. The conversational dispatch model

This is the load-bearing piece of the architecture — and the answer to "what happens when a user on `/proposals/new/chat` says they just got off a call with a brand-new prospect."

**Rejected: redirect to `/clients` to add the prospect first, then bring them back.** Breaks conversational flow. Treats the user like an admin.

**Rejected: silently fork research in the background while the user keeps typing.** Boots would draft blind for 30s, then "magically" get smarter. Inconsistency breaks trust.

**Adopted: Boots-in-chat narrates the dispatch. The conversation IS the funnel.**

Example flow:

> **User:** "I just got off a call with Acme Dental. Never worked with them before."
>
> **Boots:** "New prospect — let me set up Acme Dental as a client and have my research team pull their site and industry data. Takes about 60 seconds. While that runs, tell me what came up on the call."
>
> *(Boots inserts `clients` row + `prospect_intelligence` row. Queues `client_intel_run` for the new client. Conversation continues.)*
>
> **User:** "They want to launch a new patient acquisition system. Budget is around $25k. Timeline is 6 weeks."
>
> **Boots:** "Got it — patient acquisition, $25k budget, 6-week timeline. *(60s pass while user keeps chatting and Boots gathers the rest of the brief)* Research is back. Here's what I learned about Acme Dental: [3 bullets — services, market, differentiator]. Anything wrong before I draft?"
>
> **User:** "Looks right."
>
> **Boots:** *(extract worker writes Deal Brief to `proposal_context.answers`, joins with `client_intelligence`, queues `generate_proposal`)* "Drafting now."

One conversation. Boots is the operator the entire time. The user never visited `/clients`. Yet the system of record is fully populated — visible on `/clients/[id]` if the user wants to inspect or edit it later.

`/clients/[id]` is for *editing, refreshing, and inspecting* client intel. `/proposals/new/chat` is for *creating client intel inline* during proposal work. Same data layer, two surfaces.

---

## 5. Today vs. the architecture

| Surface | Today | Under this architecture |
|---|---|---|
| `/proposals/new` | 4 client-side cards (Chat to Proposal, Notes to Proposal, Agent to Proposal, Build Template) + catch-all input | 4 cards (Upload Docs, Paste Notes, Chat with Boots, Build Template) + catch-all + readiness rail |
| `/proposals/new/chat` Guide | Lies — claims Researcher/Strategist/Writer/Reviewer run | Honest — describes extractor + in-chat client creation |
| `/proposals/new/chat` Boots tab | Writes sessionStorage → `/new` static editor | Conversational orchestrator; dispatches research to `boots-brain` and Deal Brief extraction to proposal worker |
| `/generate` | Agent-to-Proposal entry → `agent_runs(proposal_id=…)` → DAG writes to `proposals` | Repurposed as "Add a new prospect" → creates `clients` + `prospect_intelligence` → queues `client_intel_run` for the new client |
| `/clients/[id]` (middle panel) | Empty ("Select a client to view details") | Client intel dossier: company bio, pain points, deal history, past proposals, sources, run state, Refresh research button, HITL findings approval |
| `boots-brain` output | Proposal sections | `client_intelligence` / `prospect_intelligence` rows (continues as-is for proposal runs) |
| `agent_runs.proposal_id` | NOT NULL FK | **Stays NOT NULL FK — `agent_runs` is proposal-only.** |
| `agent_runs.client_id` | does not exist | **Will not be added.** Client intel runs tracked in `client_intel_runs` table (see §6). |
| `client_intel_runs` | does not exist | New table. Tracks each client intelligence gathering process. See §6. |

---

## 6. Schema changes

**`agent_runs` is not modified.** It stays proposal-only (`proposal_id NOT NULL`).

Four new tables land in the Spine-2 migration. Damara must approve SQL before it is written to `supabase/migrations/`.

```sql
-- Tracks each client intel gathering process
create table client_intel_runs (
  id uuid primary key default uuid_generate_v4(),
  org_id uuid not null references organizations(id) on delete cascade,
  client_id uuid references clients(id) on delete cascade,
  proposal_id uuid references proposals(id) on delete set null,
  status text not null default 'pending',
  source_mode text not null,
  confidence numeric default 0,
  requires_approval boolean not null default true,
  approved_at timestamptz,
  approved_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Raw sources fed into a run
create table client_intel_sources (
  id uuid primary key default uuid_generate_v4(),
  intel_run_id uuid not null references client_intel_runs(id) on delete cascade,
  source_type text not null,  -- meeting_notes | uploaded_doc | website | prospect_research | ...
  source_url text,
  source_title text,
  raw_text text,
  trust_level text not null default 'medium',
  fetched_at timestamptz default now()
);

-- Extracted findings before per-finding HITL approval
create table client_intel_findings (
  id uuid primary key default uuid_generate_v4(),
  intel_run_id uuid not null references client_intel_runs(id) on delete cascade,
  category text not null,  -- company_profile | pain_signal | voice | buying_context | opportunity_fit | risk
  finding text not null,
  evidence text,
  confidence numeric default 0,
  is_inferred boolean not null default false,
  approved_at timestamptz,
  approved_by uuid references auth.users(id),
  rejected_at timestamptz,
  created_at timestamptz not null default now()
);

-- Approved persistent client memory (only approved findings land here)
create table client_memory (
  id uuid primary key default uuid_generate_v4(),
  org_id uuid not null references organizations(id) on delete cascade,
  client_id uuid not null references clients(id) on delete cascade,
  memory_type text not null,
  label text not null,
  value jsonb not null,
  source_intel_finding_id uuid references client_intel_findings(id) on delete set null,
  approved_at timestamptz not null,
  approved_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);
```

Also add new `job_type` values to the `jobs` table CHECK constraint:
`"collect_sources"`, `"extract_intel"`, `"score_intel"`, `"await_human_review"`, `"write_memory"`

**Open decision (resolve at Spine-2 coding session start):** Do approved `client_intel_findings` write to `client_memory` (Option A — `ClientIntelSection` data source changes) or merge into `client_intelligence.psychographics` (Option B — no data source change)? Show both options to Damara before writing the migration.

`prospect_intelligence` table already exists (migration `20260221180203`). It feeds into `client_intel_sources` as source_type `"prospect_research"`. No changes to that table.

RLS: all four new tables need `org_id = active_org_id()` SELECT policy. See handoff doc for full RLS requirements.

---

## 7. Two engines, two domains

| Engine | Process | Inputs | Outputs | Triggered by |
|---|---|---|---|---|
| **Agent pipeline** | `boots-brain` (Python on Fly.io) | website URL, client name, prospect_intelligence row | `client_intelligence` rows (psychographics, deal_history, embedding); HITL strategy approval | "Refresh research" on `/clients/[id]`; in-chat new-prospect dispatch from `/proposals/new/chat`; repurposed `/generate` "Add prospect" |
| **Proposal worker** | `boots-proposal-worker` (Node on Fly.io) | user-supplied content (upload, notes, chat transcript), `client_intelligence` join | `proposal_context.answers` (Deal Brief); proposal sections | Submit on `/proposals/new/{upload, notes, chat}` after Deal Brief is approved |

Two processes, two product surfaces, zero overlap. The conversational orchestrator on `/proposals/new/chat` is the only place that dispatches to *both* engines — and it does so visibly.

---

## 8. Sequencing

| Step | Work | Branch / PR |
|---|---|---|
| 1 | **0B.2** — This document | `docs/proposal-flow-architecture` |
| 2 | **0B.3** — Copy honesty pass on chat & notes | `fix/clarify-chat-notes-flow-copy` |
| 3 | **PR 5** — `/proposals/new` Command Center: 4 cards (Upload Docs / Paste Notes / Chat with Boots / Build Template), readiness rail, recent proposals | `feat/proposals-new-command-center` |
| 4 | **PR FU-A** — Brain page bullet simplification | `fix/brain-page-bullet-cards` |
| 5 | **PR FU-B** — Proposals list intelligence redesign | `feat/proposals-list-intelligence` |
| 6 | **Spine-1** — `/clients/[id]` middle-panel client intel UI (reads `client_intelligence`; Edit/Forget controls) | `feat/client-intel-panel` |
| 7 | **Spine-2** — 4 new tables (`client_intel_runs`, `client_intel_sources`, `client_intel_findings`, `client_memory`) + Node.js worker handlers + API endpoints + UI: re-enable "Create with Boots", add "Refresh research", HITL findings panel in `ClientDetailPanel` | `feat/client-intel-pipeline` |
| 8 | **Spine-3** — Conversational client creation. Boots-in-chat detects new-prospect mention, queues `client_intel_run`, narrates dispatch, redirects to `/clients/[id]` with pending-run banner | `feat/conversational-client-dispatch` |
| 9 | **Spine-4** — Deal Brief review screen at `/proposals/[id]/brief` | `feat/deal-brief-review-screen` |
| 10 | **Spine-5** — Risk Flags pre-send checklist on `/proposals/[id]` | `feat/proposal-risk-flags` |
| 11 | **Spine-6** — Client Decision Page buyer CTAs on `/c/[slug]` | `feat/client-decision-page` (×2) |
| 12 | **PR 6b** — `extract_deal_brief` worker handler | per master plan |
| 13 | **PR 8** — Wire Upload/Notes/Chat to extractor + `client_intelligence` join | per master plan |

Spine-2 and Spine-3 are tightly coupled — Spine-3 depends on Spine-2's schema and engine repoint. They may ship together if blast radius allows; otherwise sequence them.

---

## 9. Open execution questions

Resolved at PR time, not blocking.

- **`/generate` URL fate.** Repurpose as "Add prospect" (single URL/name input) or 301 redirect to `/clients/new`. Recommendation: repurpose so old shareable links keep working.
- **HITL findings approval surface.** Lives in `ClientDetailPanel` while a `client_intel_run` has findings awaiting per-finding review. Reuse the existing HITL component from `/generate/run` — find via `grep -rn "awaiting_approval" app/ components/`.
- **`client_intelligence` vs `client_memory` read path.** Resolved at Spine-2 coding session start — see §6 open decision.
- **`prospect_intelligence` → `client_intel_run` ingestion.** When a run starts for a client that has a matching `prospect_intelligence` row (name match), ingest that row as source_type `"prospect_research"` automatically.
- **Spine-3 new-prospect detection.** How does Boots-in-chat decide "this is a new prospect"? Recommendation: tool-call from the chat LLM (`create_client_and_research`) when the user names a company not in the org's `clients` table. Queues `client_intel_run` (not `agent_run`).

---

## 10. The promise this architecture earns

> "Boots does not just generate a document. It learns your business, researches each client, drafts proposals from the truth, and tells you when one is not ready to send."

Every PR after 0B is measured against that promise.
