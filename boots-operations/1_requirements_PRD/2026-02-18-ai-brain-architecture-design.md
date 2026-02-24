# Boots AI Brain Architecture Design
**Date:** 2026-02-18
**Status:** Approved
**Author:** Damara + Claude (Brainstorming Session)

---

## Vision

Transform Boots from a "form-filling AI assistant" into an **AI-First Proposal Intelligence Platform**. The user's body (Auth, UI, DB, Payments) is already built. This design transplants the brain — a persistent reasoning engine that gets smarter with every proposal generated.

**North star UX:** User types "Proposal for TechFlow — React app, done by May, no Azure" → Boots researches, strategizes, and writes a complete, personalized, professional proposal in under 90 seconds. No uploads. No 10-question forms. Just context + intelligence.

---

## Why the Current Architecture Must Change

The current system treats AI as a **function call**: input → output → done. One Claude API call, one static system prompt, one shot at generation. This produces generic results and teaches Boots nothing over time.

The new system treats AI as a **background process**: user provides intent → agents think → agents collaborate → agents write → result is already waiting. Boots accumulates intelligence with every engagement.

---

## Architectural Decision: Strangler Fig (Sidecar Pattern)

We do **not** rewrite the existing system. We deploy a new Python service alongside the existing Node.js worker and gradually expand the Python service's scope until the Node.js worker can be decommissioned (6-12 months).

**Why this is correct:**
- Risk mitigation: working product stays intact during transition
- Speed to market: Python service handles only new AI features from day one
- Language strengths: Node.js handles I/O and PDF rendering (its strengths); Python handles AI, vectors, and data science (its strengths)
- No doubled failure surface during development

---

## System Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│  TIER 1: The Face  (Vercel / Next.js)                           │
│  Auth, UI, CRUD, Realtime display of agent thoughts             │
│  - New "Generate with Brain" UI path                            │
│  - "Brain Dump" text area for per-proposal context              │
│  - Supabase Realtime subscription on agent_runs                 │
└─────────────────────────┬───────────────────────────────────────┘
                          │
┌─────────────────────────▼───────────────────────────────────────┐
│  TIER 2: The Memory  (Supabase)                                 │
│  Shared memory bus between both workers and the frontend.       │
│                                                                 │
│  EXISTING (untouched):                                          │
│  - organizations, profiles, clients, services                   │
│  - proposals, contracts, reports                                │
│  - jobs (Node.js worker's poll table)                           │
│                                                                 │
│  NEW:                                                           │
│  - org_brain           (org-level knowledge + embeddings)       │
│  - client_intelligence (per-client psychographics + history)    │
│  - agent_runs          (live agent progress — Realtime source)  │
│  - proposals.brain_status (handshake column between workers)    │
│  - proposals.requirements_context (the "Brain Dump" input)      │
└──────────────┬──────────────────────────┬───────────────────────┘
               │                          │
┌──────────────▼──────────┐ ┌────────────▼────────────────────────┐
│  boots-brain (EXISTING)      │ │  boots-proposal-worker (EXISTING)   │
│  Python FastAPI         │ │  Node.js TypeScript                  │
│  + LangGraph            │ │  (unchanged)                         │
│  Fly.io app             │ │  Fly.io app                          │
│                         │ │                                      │
│  Polls for:             │ │  Polls for:                          │
│  brain_status='queued'  │ │  brain_status='content_generated'   │
│                         │ │  (picks up brain's output for PDF)   │
│  Runs agent pipeline:   │ │                                      │
│  Context → Strategist   │ │  Also handles all legacy jobs:       │
│  → Writer → Reviewer    │ │  generate_proposal, extract_text,    │
│  → Commit               │ │  generate_contract, generate_report  │
└─────────────────────────┘ └─────────────────────────────────────┘
```

---

## Memory Schema (New Supabase Tables)

### Enable pgvector
```sql
CREATE EXTENSION IF NOT EXISTS vector;
```

### `org_brain` — Persistent organization knowledge base
```sql
CREATE TABLE org_brain (
  id            uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  org_id        uuid REFERENCES organizations NOT NULL,
  content_type  text NOT NULL CHECK (content_type IN ('service', 'pricing', 'voice', 'case_study', 'proposal_pattern')),
  content_text  text NOT NULL,           -- raw text chunk (paragraph-sized)
  embedding     vector(1536),            -- for semantic similarity search
  metadata      jsonb DEFAULT '{}',      -- { title, source_proposal_id, indexed_at }
  created_at    timestamptz DEFAULT now()
);

-- RLS: scoped to active_org_id()
ALTER TABLE org_brain ENABLE ROW LEVEL SECURITY;
CREATE POLICY "org_brain_org_isolation" ON org_brain
  USING (org_id = active_org_id());
```

### `client_intelligence` — Per-client accumulated knowledge
```sql
CREATE TABLE client_intelligence (
  id             uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  org_id         uuid REFERENCES organizations NOT NULL,
  client_id      uuid REFERENCES clients,
  client_name    text NOT NULL,
  psychographics jsonb DEFAULT '{}',  -- { risk_tolerance, decision_style, pain_points, communication_prefs }
  deal_history   jsonb DEFAULT '[]',  -- [{ proposal_id, value_cents, outcome, date, notes }]
  embedding      vector(1536),        -- semantic search ("clients like TechFlow who are risk-averse")
  updated_at     timestamptz DEFAULT now()
);

-- RLS: scoped to active_org_id()
ALTER TABLE client_intelligence ENABLE ROW LEVEL SECURITY;
CREATE POLICY "client_intelligence_org_isolation" ON client_intelligence
  USING (org_id = active_org_id());
```

### `agent_runs` — Live agent progress (Supabase Realtime source)
```sql
CREATE TABLE agent_runs (
  id            uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  org_id        uuid REFERENCES organizations NOT NULL,
  proposal_id   uuid REFERENCES proposals,
  status        text DEFAULT 'thinking' CHECK (status IN (
                  'thinking', 'strategizing', 'writing', 'reviewing', 'done', 'failed'
                )),
  current_step  text,              -- human-readable: "Researching TechFlow..."
  internal_log  jsonb DEFAULT '[]', -- agent-to-agent dialogue (for power users / debugging)
  needs_human_review boolean DEFAULT false,  -- set when Reviewer loop exhausted
  created_at    timestamptz DEFAULT now(),
  updated_at    timestamptz DEFAULT now()
);

-- Enable Realtime on agent_runs
ALTER PUBLICATION supabase_realtime ADD TABLE agent_runs;

-- RLS: scoped to active_org_id()
ALTER TABLE agent_runs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "agent_runs_org_isolation" ON agent_runs
  USING (org_id = active_org_id());
```

### `proposals` table amendments
```sql
-- Handshake column: message bus between Python brain and Node.js worker
ALTER TABLE proposals
  ADD COLUMN brain_status text DEFAULT NULL
    CHECK (brain_status IN ('queued', 'processing', 'content_generated', 'failed', NULL));

-- Per-proposal user context (the "Brain Dump" from the UI)
ALTER TABLE proposals
  ADD COLUMN requirements_context text DEFAULT NULL;

-- Flag proposals generated by the brain (for analytics)
ALTER TABLE proposals
  ADD COLUMN generated_by_brain boolean DEFAULT false;

-- Human review flag (surfaced in UI when agent loop exhausted)
ALTER TABLE proposals
  ADD COLUMN needs_human_review boolean DEFAULT false;
```

---

## The "Brain Dump" Input (Critical UX)

**Do not eliminate user input.** A one-line intent is insufficient for high-value B2B proposals. The UI must provide a large, clearly labeled text area where users provide per-proposal context before generation begins.

**What the Brain Dump captures:**
- Specific technical requirements ("they need React, no Azure")
- Deadline constraints ("must be done by May")
- Pricing signals ("their budget is around $40k")
- Relationship context ("we've pitched them before, they ghosted on pricing")
- Special considerations ("Sarah is the decision-maker, not the CTO")

**How it feeds the agents:** The `requirements_context` column is passed directly to the Strategist Agent with the highest priority weighting. Historical `client_intelligence` provides background; `requirements_context` provides the current engagement's specific truth.

**UX placement:** A `<textarea>` labeled "Tell Boots what you know about this deal" above the "Generate" button. Optional but strongly encouraged. Placeholder: "e.g., They need React, want it done by May, and hate Azure. Budget is around $40k. Sarah makes the final call."

---

## The Brain Service (`boots-brain`)

### Directory structure
```
boots-brain/
├── fly.toml                 # New Fly.io app: boots-brain
├── Dockerfile               # Python 3.12-slim
├── requirements.txt         # fastapi, langgraph, langchain-anthropic, supabase, pgvector
├── main.py                  # FastAPI app + poll loop entry point
├── agents/
│   ├── orchestrator.py      # LangGraph graph definition + state
│   ├── context_node.py      # Pulls org_brain + client_intelligence via RAG
│   ├── strategist.py        # Positions the deal, sets tone and approach
│   ├── writer.py            # Generates full proposal JSON in org's voice
│   └── reviewer.py          # Validates completeness, triggers retry or pass
├── memory/
│   ├── org_brain.py         # pgvector similarity search against org_brain
│   └── client_intel.py      # pgvector similarity search against client_intelligence
└── config.py                # Validates required env vars at startup (Pydantic)
```

### Agent Pipeline (LangGraph)

```
START
  │
  ▼
[CONTEXT NODE]
  Queries: org_brain (top-5 similar chunks by embedding similarity)
  Queries: client_intelligence (client history + psychographics)
  COLD START HANDLING: If client_intelligence is empty:
    → Writes to agent_runs: "No history found for [client]. Using neutral/professional tone."
    → Passes empty context to Strategist (does NOT hallucinate traits)
  Writes status to agent_runs: "Researching [client name]..."
  │
  ▼
[STRATEGIST NODE]  ← Claude claude-sonnet-4-6 with extended thinking
  Input priority order:
    1. requirements_context  (current deal specifics — highest weight)
    2. client_intelligence   (historical psychographics + deal history)
    3. org_brain             (org's services, pricing patterns, past wins)
  Output: { positioning, key_themes, pricing_strategy, risks_to_address, tone }
  Writes status to agent_runs: "Strategy locked: [key theme]"
  │
  ▼
[WRITER NODE]  ← Claude claude-sonnet-4-6 generating structured JSON
  Input: strategy output + org voice patterns from org_brain
  Output: full proposal JSON (all 10 sections matching ProposalData type)
  Writes status to agent_runs: "Drafting executive summary..."  etc. per section
  │
  ▼
[REVIEWER NODE]  ← Claude claude-sonnet-4-6 checking completeness
  Input: generated proposal JSON + original requirements_context
  Output: { pass: bool, gaps: string[] }

  LOOP GUARD (critical — prevents perfectionist infinite loop):
    iteration_count += 1
    if pass OR iteration_count >= 2:
      → COMMIT NODE
      → if not pass: set needs_human_review = true
    else:
      → Back to WRITER with gap context
  │
  ▼
[COMMIT NODE]
  Writes full proposal JSON to proposals table
  Sets proposals.brain_status = 'content_generated'
  Sets proposals.generated_by_brain = true
  Sets proposals.needs_human_review = true/false
  Writes status to agent_runs: status='done', current_step='Your proposal is ready.'
```

### Polling with Race Condition Safety

Both workers use `FOR UPDATE SKIP LOCKED` so multiple containers never claim the same row:

```sql
-- Python brain polls this query on its loop
UPDATE proposals
SET brain_status = 'processing'
WHERE id = (
  SELECT id
  FROM proposals
  WHERE brain_status = 'queued'
  ORDER BY created_at ASC
  LIMIT 1
  FOR UPDATE SKIP LOCKED
)
RETURNING id, org_id, requirements_context, client_id;
```

Without `SKIP LOCKED`: two Python containers spinning up simultaneously could claim the same proposal at the same millisecond. This query prevents that.

---

## The Handshake Protocol (Node.js ↔ Python via Supabase)

The two workers never communicate directly. Supabase is the message bus.

```
User triggers generation
        │
        ▼
Next.js API sets proposals.brain_status = 'queued'
        │
        ▼
Python brain polls → claims row → sets brain_status = 'processing'
Python brain runs agent pipeline (30-90 seconds)
Python brain writes proposal JSON to proposals table
Python brain sets brain_status = 'content_generated'
        │
        ▼
Node.js worker polls → detects brain_status = 'content_generated'
Node.js worker renders PDF using existing Puppeteer pipeline
Node.js worker sets brain_status = 'render_complete'  (or marks job complete)
        │
        ▼
Frontend Realtime subscription detects agent_runs status = 'done'
Frontend redirects user to completed proposal
```

**Existing Node.js jobs table is untouched.** Legacy `generate_proposal` jobs continue to work exactly as before. New brain-generated proposals use `brain_status` on the proposals table, not the jobs table.

---

## Strangler Fig Roadmap

### Phase 1 — Seed (Weeks 1-4): Ship the brain
- Deploy `boots-brain` as new Fly.io app (separate from `boots-proposal-worker`)
- Implement full agent pipeline (Context → Strategist → Writer → Reviewer → Commit)
- Add "Generate with Brain" UI path with Brain Dump text area
- Supabase Realtime subscription powers live "Boots is thinking" display
- Both paths available: old "Generate" (Node.js) + new "Generate with Brain" (Python)
- DB: add 3 new tables + proposals schema amendments

### Phase 2 — Grow (Months 1-3): Build the memory
- Org brain onboarding flow — "Train Boots on your business" session
- Auto-index completed proposals into `org_brain` after each generation
- Build `client_intelligence` accumulation — Boots learns from every deal
- Power user view: "Show agent reasoning" expands `internal_log`
- Analytics: compare proposal acceptance rates (brain vs legacy)

### Phase 3 — Expand (Months 3-5): Python takes on more
- Contract generation moves to Python brain (adds contract-specific agents)
- Email notifications move to Python (simpler — kills one Node.js function)
- Report generation moves to Python

### Phase 4 — Strangle (Months 5-7): Kill Node.js worker
- PDF rendering moves to Python (Playwright-Python or WeasyPrint)
- Route all new traffic to Python path; drain Node.js queue
- Decommission `boots-proposal-worker` when queue is empty
- Single worker service. Infrastructure normalized.

**The rule:** Never port a Node.js feature to Python until the Python replacement is tested with real users in production.

---

## What Gets Removed

| Removed | Replaced By |
|---------|-------------|
| Document upload UI | Brain Dump text area + org brain onboarding |
| Supabase Storage `documents` bucket | Not needed — brain already knows your business |
| `extract_text` job type | Eliminated — no more PDF/DOCX parsing pipeline |
| unpdf + mammoth dependencies | Removed from Node.js worker |
| The entire upload → Storage → jobs → worker → extraction flow | Gone |

---

## Critical Design Guardrails

1. **Reviewer loop max_iterations=2** — prevents infinite agent loops burning credits. On second failure, ship the draft and set `needs_human_review = true`.
2. **`FOR UPDATE SKIP LOCKED` on all polling queries** — prevents race conditions when scaling to multiple containers.
3. **Cold start handling** — when `client_intelligence` is empty, Strategist logs "No history found" and defaults to neutral/professional tone. Zero hallucinated personality traits.
4. **requirements_context outweighs history** — the current deal's specifics always take priority over historical patterns. A client who changed direction won't be penalized by old data.
5. **Brain Dump is optional, never required** — power users fill it in, casual users don't. Boots degrades gracefully to org_brain + client_intelligence only.

---

## Success Metrics

- **Generation quality**: subjective — does Damara rate the first proposal better than the legacy system?
- **Time to generation**: < 90 seconds from "Generate" click to proposal ready
- **Personalization signal**: are client-specific details (from `requirements_context` and `client_intelligence`) showing up correctly in the output?
- **Cold start experience**: does Boots communicate gracefully when no history exists?
- **Agent loop health**: are any proposals hitting the 2-iteration Reviewer limit? (logged in `agent_runs`)

---

*Designed by Damara + Claude Code — Feb 18, 2026*
*Approved: Yes*
