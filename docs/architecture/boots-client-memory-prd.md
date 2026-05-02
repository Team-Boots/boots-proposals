# Boots Portal — Client Memory PRD

## Overview

Client Memory is the approved, reusable knowledge layer about a client that powers smarter proposals.

It sits between Client Intel (temporary findings) and Proposal Context (frozen snapshot).

---

## Core Model

Client Intel = temporary findings  
Client Memory = approved truth  
Proposal Snapshot = frozen context for one proposal  

---

## Principles

- No automatic writes to memory
- All memory must be human-approved
- Memory must be traceable to a source
- Memory must be editable and reversible
- Proposal generation must use snapshots, not live memory

---

## SQL Schema

```sql
create table if not exists client_memory (
  id uuid primary key default uuid_generate_v4(),

  org_id uuid not null,
  client_id uuid not null,

  memory_type text not null,
  label text not null,
  value jsonb not null,

  source_type text not null default 'manual',
  source_intel_finding_id uuid,
  source_proposal_id uuid,

  confidence numeric not null default 1.0,
  trust_level text not null default 'approved',

  status text not null default 'active',
  approved_at timestamptz not null default now(),
  approved_by uuid not null,

  expires_at timestamptz,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);
```

---

## Memory Types

- company_profile
- buyer_preference
- pain_point
- past_objection
- pricing_history
- service_interest
- tone_preference
- compliance_note
- relationship_note
- proposal_learning

---

## Flow

client_intel_findings → human approval → client_memory → proposal_context_snapshot → proposal generation

---

## Key Rule

Client memory is not written until approved.  
Proposal generation must use a snapshot, not live memory.

---

## Positioning

Client Intel extracts.  
Client Memory remembers.  
Proposal Snapshot proves.
