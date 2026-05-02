# Boots Portal — Client Intelligence PRD

## Overview

### Objective

Build an **Intelligent Client Intel System** that enables Boots Portal to:

- Extract structured insights from client inputs (docs, notes, web)
- Separate **facts vs inference**
- Require **human approval before memory or proposal usage**
- Generate **auditable proposal context snapshots**
- Improve proposal quality through **persistent client understanding**

---

### Product Principle

> Boots does not assume — it extracts, scores, and asks for approval.

---

## Goals

- Improve proposal quality using contextual intelligence
- Reduce hallucinations and unsafe assumptions
- Enable reusable client knowledge across proposals
- Provide auditability for AI-generated outputs
- Maintain user trust through transparency and control

---

## Non-Goals

- Full autonomous scraping without approval
- Aggressive data harvesting
- CRM replacement
- Competitive intelligence scraping

---

## Client Intel Sources

### Tier 1 — User Provided (High Trust)

- Meeting notes
- Uploaded documents (PDF, DOCX, TXT)
- CRM inputs
- Past proposals
- Email/chat snippets (user approved)

---

### Tier 2 — Public Web (Medium Trust)

- Website (homepage, about, services, contact)
- Blog / case studies (top 3 pages)
- LinkedIn company profile
- Google Business listing
- Social profiles

---

### Tier 3 — External Enrichment (Future)

- Clearbit / Apollo / Clay
- BuiltWith
- Crunchbase
- Reviews (Google/Yelp)
- News sources

---

## Data Models

### Client Company Profile

```ts
type ClientCompanyProfile = {
  companyName?: string;
  website?: string;
  industry?: string;
  location?: string;
  companySizeEstimate?: string;
  businessModel?: string;
  targetCustomers?: string[];
  servicesOrProducts?: string[];
  positioning?: string;
};
```

---

### Client Pain Signals

```ts
type ClientPainSignals = {
  explicitPainPoints: string[];
  inferredPainPoints: string[];
  urgencySignals: string[];
  operationalGaps: string[];
  growthSignals: string[];
};
```

---

### Client Voice Profile

```ts
type ClientVoiceProfile = {
  tone: "formal" | "friendly" | "technical" | "luxury" | "local" | "clinical";
  commonPhrases: string[];
  brandWords: string[];
  avoidedWords: string[];
};
```

---

### Buying Context

```ts
type BuyingContext = {
  buyerType?: string;
  likelyDecisionCriteria: string[];
  likelyObjections: string[];
  budgetSensitivity?: string;
  timelinePressure?: string;
};
```

---

### Opportunity Fit

```ts
type OpportunityFit = {
  recommendedServices: string[];
  crossSellIdeas: string[];
  notRecommended: string[];
  reasoning: string[];
};
```

---

### Risk Flags

```ts
type ClientIntelRisk = {
  riskType: string;
  description: string;
  severity: "low" | "medium" | "high";
  requiresHumanApproval: boolean;
};
```

---

## Database Schema (Supabase)

### client_intel_runs

Tracks each intel gathering process.

```sql
create table client_intel_runs (
  id uuid primary key,
  org_id uuid not null,
  client_id uuid,
  proposal_id uuid,
  status text default 'pending',
  source_mode text,
  confidence numeric,
  requires_approval boolean default true,
  approved_at timestamptz,
  approved_by uuid,
  created_at timestamptz default now()
);
```

---

### client_intel_sources

Stores raw sources used.

```sql
create table client_intel_sources (
  id uuid primary key,
  intel_run_id uuid references client_intel_runs(id),
  source_type text,
  source_url text,
  raw_text text,
  trust_level text default 'medium'
);
```

---

### client_intel_findings

Stores extracted insights.

```sql
create table client_intel_findings (
  id uuid primary key,
  intel_run_id uuid references client_intel_runs(id),
  category text,
  finding text,
  evidence text,
  confidence numeric,
  is_inferred boolean,
  approved_at timestamptz,
  rejected_at timestamptz
);
```

---

### client_memory

Approved persistent memory.

```sql
create table client_memory (
  id uuid primary key,
  org_id uuid,
  client_id uuid,
  memory_type text,
  label text,
  value jsonb,
  approved_at timestamptz,
  approved_by uuid
);
```

---

### proposal_context_snapshots

Frozen proposal context.

```sql
create table proposal_context_snapshots (
  id uuid primary key,
  proposal_id uuid,
  client_id uuid,
  deal_brief_id uuid,
  client_intel_run_id uuid,
  business_memory_snapshot jsonb,
  client_memory_snapshot jsonb,
  approved_findings_snapshot jsonb
);
```

---

## System Flow

### Step 1 — Proposal Start

User enters:

- Client name
- Website (optional)
- Notes / docs

---

### Step 2 — User Consent

If website exists:

```text
"Allow Boots to scan this client's public website?"
```

---

### Step 3 — Create Intel Run

```ts
POST /api/client-intel/start
```

---

### Step 4 — Source Collection

- Uploaded docs
- Notes
- Website pages (limited)
- Past proposals
- Business memory

---

### Step 5 — Extraction

LLM extracts structured findings:

```ts
type ExtractedFinding = {
  category: string;
  finding: string;
  evidence?: string;
  confidence: number;
  isInferred: boolean;
};
```

---

### Step 6 — Human Review

UI:

```text
Approve what Boots should use:
[ ] Pain point: slow proposal turnaround
[ ] Tone: premium local service
[ ] Risk: regulatory language needed
```

---

### Step 7 — Memory Write

Only approved findings:

```text
client_intel_findings → client_memory
```

---

### Step 8 — Context Snapshot

Before proposal generation:

```text
deal brief
+ approved client intel
+ business memory
= proposal_context_snapshot
```

---

### Step 9 — Proposal Generation

Proposal uses snapshot only.

---

## Human-in-the-Loop Requirements

### Required Approval Points

1. Before web scanning
2. Before writing memory
3. Before using high-risk intel

---

### Auto-Allowed Data

- Client name
- Website
- Uploaded notes
- Explicit user input

---

### Approval Required

- Inferred pain points
- Budget assumptions
- Buyer personality
- Opportunity recommendations

---

### High-Risk Approval Required

- Medical/legal/financial claims
- Pricing assumptions
- Compliance-sensitive content
- Confidence < 0.75

---

## Worker Jobs

```ts
type ClientIntelJob =
  | "collect_sources"
  | "extract_intel"
  | "score_intel"
  | "await_human_review"
  | "write_memory"
  | "build_context_snapshot";
```

---

## API Endpoints

- POST `/api/client-intel/start`
- GET `/api/client-intel/runs/:id`
- POST `/api/client-intel/findings/:id/approve`
- POST `/api/client-intel/findings/:id/reject`
- POST `/api/client-intel/runs/:id/approve`
- POST `/api/proposals/:id/context-snapshot`

---

## LLM Prompt Contract

```text
Rules:
- Do not invent facts
- Separate explicit vs inferred
- Provide evidence
- Assign confidence
- Flag risk
- Output JSON only
```

---

## Guardrails

- No scraping behind login
- No personal sensitive data
- No aggressive crawling
- No silent memory writes

---

## Core System Rule

```text
Client intel is not memory until approved.
Client intel is not used until snapshotted.
Proposals must use approved snapshot only.
```

---

## Success Metrics

- Proposal acceptance rate
- Time to proposal
- Missing field rate
- Confidence score avg
- Memory reuse rate

---

## Future Enhancements

- External enrichment APIs
- Industry-specific intelligence
- Pricing intelligence engine
- Automated objection handling
- Deal scoring

---

## Final Positioning

> Boots understands the client before writing the proposal.

---
