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
> *(Boots inserts `clients` row + `prospect_intelligence` row. Queues `agent_run` on `boots-brain` with `client_id`. Conversation continues.)*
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
| `/generate` | Agent-to-Proposal entry → `agent_runs(proposal_id=…)` → DAG writes to `proposals` | Repurposed as "Add a new prospect" → creates `clients` + `prospect_intelligence` → queues `agent_run(client_id=…)` |
| `/clients/[id]` (middle panel) | Empty ("Select a client to view details") | Client intel dossier: company bio, pain points, deal history, past proposals, sources, run state, Refresh research button, HITL strategy approval |
| `boots-brain` output | Proposal sections | `client_intelligence` / `prospect_intelligence` rows |
| `agent_runs.proposal_id` | NOT NULL FK | Nullable — runs can be tied to either a client or a proposal |
| `agent_runs.client_id` | does not exist | Nullable FK to `clients`. CHECK constraint: at least one of (client_id, proposal_id) must be set |

---

## 6. Schema changes

```sql
ALTER TABLE agent_runs ADD COLUMN client_id uuid REFERENCES clients(id) ON DELETE CASCADE;
ALTER TABLE agent_runs ALTER COLUMN proposal_id DROP NOT NULL;
ALTER TABLE agent_runs ADD CONSTRAINT agent_runs_target_check
  CHECK (client_id IS NOT NULL OR proposal_id IS NOT NULL);
CREATE INDEX agent_runs_client_id_status_idx ON agent_runs(client_id, status);
```

No backfill required. Existing rows retain `proposal_id`. New research runs populate `client_id`.

`prospect_intelligence` table already exists (migration `20260221180203`). No new tables.

RLS: existing `org_id` filter is sufficient. Client-scoped runs inherit org membership via `clients.org_id`.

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
| 7 | **Spine-2** — Migration + repoint `boots-brain` writes to `client_intelligence`/`prospect_intelligence`; "Refresh research" + HITL strategy approval on `/clients/[id]`; repurpose `/generate` → "Add prospect" | `feat/agent-runs-on-clients` |
| 8 | **Spine-3** — Conversational client creation in `/proposals/new/chat`. Boots detects new-prospect mention, narrates dispatch, queues research, continues the conversation, reports results inline | `feat/conversational-client-dispatch` |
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
- **HITL strategy approval surface.** Today on `/generate/run`. Under this architecture, lives on `/clients/[id]` while `agent_runs.status = 'awaiting_approval'`. Reuse the existing component at the new home.
- **`prospect_intelligence` → `client_intelligence` promotion.** When does a prospect become a client? Recommendation: implicit promotion when the user accepts the Deal Brief and queues a draft.
- **Spine-3 new-prospect detection.** How does Boots-in-chat decide "this is a new prospect"? Recommendation: tool-call from the chat LLM (`create_client_and_research`) when the user names a company not in the org's `clients` table.

---

## 10. The promise this architecture earns

> "Boots does not just generate a document. It learns your business, researches each client, drafts proposals from the truth, and tells you when one is not ready to send."

Every PR after 0B is measured against that promise.
