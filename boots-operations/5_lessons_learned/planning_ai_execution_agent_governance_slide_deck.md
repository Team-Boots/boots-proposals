# Phase 2 AI Execution & Agent Governance
## From Prototype to Scalable, Governed SaaS

---

## Slide 1 — Title
**Boots Portal Phase 2**  
AI Execution, Governance, and Scale Readiness

> Purpose: Lock in architecture and agent behavior *before* customer scale

---

## Slide 2 — Why This Deck Exists

**We already proved the product works.**  
Phase 1 validated:
- Multi-tenant data isolation
- Real user value (proposals, reports, contracts)
- AI as a workflow engine

**Phase 2 is about survival and scale.**
- Prevent outages
- Prevent runaway costs
- Prevent silent failures
- Prevent agent-driven architectural drift

---

## Slide 3 — Phase 1 Hard Lessons (Condensed)

What Phase 1 exposed:
- AI workloads routinely exceed serverless limits
- Streaming ≠ bypassing execution limits
- Localhost hides rate limits, token ceilings, and auth edge cases
- Agents will ship “fixes” unless explicitly trained to stop

**Conclusion:** We do not have a feature problem.  
We have an execution model problem.

---

## Slide 4 — Phase 2 Design Principle

> **AI work must be interruptible, observable, cancellable, and auditable.**

If it cannot be:
- retried safely
- paused or cancelled
- cost-accounted per org

…it does not belong in production.

---

## Slide 5 — Architecture Shift Overview

### From
- Request → AI → Response
- Blocking execution
- Timeouts = failure

### To
- Request → Job → Async Worker
- Immediate response
- Durable execution

This shift applies to *all* AI-powered features.

---

## Slide 6 — Canonical AI Job Pattern

**Every AI feature follows this flow:**

1. Client submits request
2. API validates + authorizes
3. Job record created
4. API returns `{ job_id }`
5. Worker processes job
6. Status + output persisted
7. Client polls or subscribes

No exceptions.

---

## Slide 7 — Job State Machine

**Allowed States:**
- `queued`
- `running`
- `completed`
- `failed`
- `cancelled`

**Rules:**
- Only one terminal state
- Retries only from `failed`
- `cancelled` is final

This enables deterministic recovery and auditing.

---

## Slide 8 — Jobs Table (Required Fields)

Each job **must** record:
- `id`
- `org_id`
- `user_id`
- `type` (proposal | report | contract | parse)
- `status`
- `retry_count`
- `token_estimate`
- `token_actual`
- `cost_estimate`
- `error_reason`
- timestamps

If it’s not recorded, it didn’t happen.

---

## Slide 9 — Why This Matters

This structure enables:
- Cost containment
- Org-level quotas
- Kill switches
- Human-in-the-loop review
- SLA tiers later
- Compliance narratives

This is how AI becomes *operational*, not magical.

---

## Slide 10 — Worker Runtime Requirements

Workers **must**:
- Run outside request/response limits
- Support retries + idempotency
- Fail visibly
- Be observable

**Acceptable runtimes:**
- Supabase Edge (async pattern)
- Dedicated worker (Fly.io / similar)
- Queue-backed Node service

Selection requires owner approval.

---

## Slide 11 — Cost & Safety Controls (Before Billing)

Before Stripe is enabled:
- Per-org hard token limits
- Per-job token caps
- Soft warnings at thresholds
- Admin override path

No billing without guardrails.

---

## Slide 12 — Kill Switches (Non‑Negotiable)

System must support:
- Cancel individual job
- Disable AI per org
- Emergency global pause

These are safety features, not enterprise upsells.

---

## Slide 13 — CI/CD as a Safety System

**Production rules:**
- No manual deploys
- CI gates releases
- Tests must pass
- Migrations via CI only
- Smoke tests post-deploy

Velocity without discipline is fragility.

---

## Slide 14 — Agent Failure Mode We Are Eliminating

Observed behavior:
- Agent hits infra constraint
- Ships speculative fix
- Root cause hidden
- Time wasted

**This is no longer acceptable.**

---

## Slide 15 — Agent Stop Rules (Hard Line)

Agents must **STOP and escalate** when encountering:
- Serverless execution limits
- API rate limits
- Pricing tier constraints
- Legal/compliance boundaries
- Security tradeoffs

No workarounds. No hacks.

---

## Slide 16 — Required Agent Escalation Format

When blocked, agents must:
1. Name the constraint
2. Explain why it cannot be coded around
3. Present viable options
4. Wait for direction

Silence or guessing is treated as failure.

---

## Slide 17 — Builder Checklist (Before Writing Code)

Agents must confirm:
- Is this async?
- Is it cancellable?
- Is cost bounded?
- Is failure observable?
- Is there a kill switch?

If any answer is “no” — stop.

---

## Slide 18 — Phase 2 Definition of Done

Phase 2 is complete when:
- All AI work runs via jobs
- Workers are in place
- CI/CD gates production
- Cost controls enforced
- Kill switches exist
- Agents follow stop rules

No new features required.

---

## Slide 19 — What This Enables Long-Term

With this foundation:
- Confident scaling
- Enterprise conversations
- Regulated workloads
- Predictable margins
- Trust-first positioning

This is how Boots Portal becomes a platform.

---

## Slide 20 — Final Message

> **We are not building flashy AI.**  
> **We are building AI that can survive real users.**

Phase 2 is about earning the right to scale.

