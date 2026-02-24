# Phase 2 Docker-Based Architecture & Execution Roadmap

Status

AUTHORITATIVE – SUPERSEDES PRIOR PHASE 2 DOCS WHERE THEY CONFLICT

This document reconciles all previously created Phase 2 artifacts (Agent Stop Rules, SOP, Job Guardrails, Kill Switches, Slide Deck) with Docker now treated as a first-class architectural primitive.

Nothing important is discarded. Anything that assumed serverless-only execution is now explicitly deprecated.

⸻

1. What Changed (Explicitly)

The Core Shift

Before:
    •    Implicit assumption that AI execution might live in serverless (Vercel / Edge)
    •    Docker discussed conceptually, not structurally

Now (Locked):
    •    All AI execution runs in Dockerized workers
    •    Serverless is limited to orchestration and UI
    •    Docker is the execution substrate for reliability, cost control, and kill switches

This aligns the infrastructure with the governance already defined.

⸻

2. Final Architecture (Clean Mental Model)

Plane 1 — Control Plane (Vercel / Next.js)

Responsibilities:
    •    UI and user experience
    •    Auth and session handling
    •    Job creation + validation
    •    Job status APIs
    •    Job cancellation APIs

Hard rules:
    •    No long-running AI work
    •    No document parsing
    •    No LLM calls beyond lightweight validation

Vercel stays because it is excellent at this layer.

⸻

Plane 2 — Execution Plane (Dockerized Worker)

Responsibilities:
    •    AI / LLM calls
    •    Document parsing and chunking
    •    Token estimation + reconciliation
    •    Cost guardrail enforcement
    •    Retry logic
    •    Kill switch enforcement

Hard rules:
    •    Runs continuously
    •    Owns execution lifecycle
    •    Must be cancellable and observable

This plane does not run on Vercel.

⸻

3. Docker’s Role (Now Explicit)

Docker is used for:
    •    Deterministic AI execution
    •    Dependency stability (PDF, parsing, OCR, etc.)
    •    Identical dev / staging / prod behavior
    •    Predictable scaling

Docker is not required for:
    •    Next.js frontend
    •    Preview deployments

⸻

4. Updated Canonical AI Job Flow (Final)
    1.    User initiates AI action (UI)
    2.    Control Plane validates request
    3.    Job Cost Guardrail Calculator runs
    4.    Job record created (queued)
    5.    Docker worker claims job
    6.    Worker re-checks kill switches + budget
    7.    Worker executes AI workflow
    8.    Worker writes results + costs
    9.    Job marked completed / failed / cancelled

This flow is now fixed.

⸻

5. What Is Now Deprecated

The following assumptions are no longer valid:
    •    ❌ Streaming as a workaround for timeouts
    •    ❌ Vercel function duration as a scaling strategy
    •    ❌ Edge Functions for heavy AI workflows
    •    ❌ “Upgrade plan and see if it helps” thinking

Any agent suggesting these paths violates governance.

⸻

6. Governance Docs (Still Valid, Now Stronger)

The following remain fully in force, with Docker as the execution target:
    •    Agent Stop Rules Poster
    •    Agent Self-Check Template
    •    Internal SOP
    •    Kill Switch Runbook
    •    Job Cost Guardrail Calculator

Interpretation update:
Whenever these docs refer to “worker,” they now explicitly mean Dockerized worker.

⸻

7. New Phase 2 Roadmap (Actionable)

Phase 2.1 — Foundation (Week 1)
    •    Create /apps/worker service
    •    Define final jobs schema
    •    Implement Job Cost Guardrail Calculator in control plane
    •    Implement kill switch flags (global + org)

Exit criteria:
    •    Jobs can be created but not yet executed

⸻

Phase 2.2 — Local Docker Execution (Week 2)
    •    Write worker loop (claim → execute → finalize)
    •    Dockerfile for worker
    •    Local execution against Supabase (local or dev)
    •    Enforce cancellation + retries

Exit criteria:
    •    End-to-end job completes locally
    •    Kill switch works locally

⸻

Phase 2.3 — Hosted Worker Deployment (Week 3)
    •    Deploy Docker worker to chosen host (Fly / Render / Cloud Run)
    •    Secure credentials
    •    Set concurrency limits
    •    Enable structured logging

Exit criteria:
    •    Jobs execute in hosted environment
    •    Vercel UI unchanged

⸻

Phase 2.4 — Hardening (Week 4)
    •    Observability
    •    Budget reconciliation
    •    Failure injection tests
    •    Incident response dry run

Exit criteria:
    •    You trust this system under load

⸻

8. Decision Log (Locked)
    •    ✅ Docker is mandatory for AI execution
    •    ✅ Vercel remains for UI and orchestration
    •    ✅ Background jobs are non-negotiable
    •    ❌ No serverless AI execution

These decisions may not be reversed without explicit owner review.

⸻

9. Final Principle

Governance without infrastructure alignment is theater.

This roadmap aligns:
    •    Architecture
    •    Cost controls
    •    Agent behavior
    •    Failure handling

You now have a single, coherent execution strategy.

⸻

Next Optional Deliverables

If desired, the next concrete artifacts would be:
    •    Worker Dockerfile
    •    docker-compose.yml for local dev
    •    Worker execution pseudocode
    •    CI build + deploy pipeline

This roadmap is now the source of truth.


👉 Build the Docker worker skeleton, nothing else.

If you want, next I can:
    1.    Draft the worker folder structure
    2.    Write the Dockerfile
    3.    Create a minimal worker loop
    4.    Add a docker-compose.yml for local testing
    5.    Wire in kill switch + guardrail checks

No UI changes. No prod risk.



