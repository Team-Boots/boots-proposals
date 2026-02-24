# Phase 2 Updated worker folder structure


## apps/worker/ Structure (Execution Plane)
### Key idea: apps/worker is its own deployable unit. packages/shared shares types/constants only — not business logic.

apps/worker/
  src/
    index.ts                  # Worker entrypoint (starts poller + shutdown hooks)

    config/
      env.ts                  # Loads + validates env vars (zod)
      pricing.ts              # Model pricing config (locked, not user-provided)
      limits.ts               # Per-job/per-org caps, safety multipliers

    db/
      client.ts               # Supabase admin client or DB client
      jobs.repo.ts            # Claim job, update status, write results
      orgs.repo.ts            # Read org settings, budgets, kill flags
      audit.repo.ts           # Write audit log events (optional but recommended)

    jobs/
      types.ts                # Job type union, status enum, payload interfaces
      router.ts               # Routes job_type -> handler
      state.ts                # State transition helpers + invariants
      claim.ts                # Atomic claim logic (queued -> running)
      finalize.ts             # Complete/fail/cancel + reconciliation writes

    handlers/
      proposal.generate.ts    # Handle proposal job
      contract.generate.ts    # Handle contract job
      report.generate.ts      # Handle report job
      extract.parse.ts        # Handle extraction job (PDF/text)

    guardrails/
      estimate.tokens.ts      # Token estimation from payload size/structure
      estimate.cost.ts        # Cost estimation formula + safety buffer
      enforce.guardrails.ts   # Hard checks (job cap, org budget, model allowed)

    kill_switch/
      check.ts                # Global/org/job cancellation checks
      cancel.ts               # Cooperative cancellation helpers

    llm/
      client.ts               # Provider client wrapper (Claude etc.)
      prompts/
        proposal.ts
        contract.ts
        report.ts
      adapters/
        anthropic.ts

    extract/
      pdf.ts                  # PDF -> text extraction (unpdf or other)
      html.ts                 # Sanitization / extraction helpers
      chunk.ts                # Chunking strategy for large docs

    telemetry/
      logger.ts               # Structured logs with job_id/org_id
      metrics.ts              # Optional counters/timers
      sentry.ts               # Optional error reporting wiring

    utils/
      sleep.ts
      retry.ts                # Deterministic retry with backoff
      idempotency.ts          # Idempotency keys, re-entrancy safety
      errors.ts               # Typed errors + mapping to job failure reasons

    tests/
      unit/
      integration/

  Dockerfile
  .dockerignore
  package.json
  tsconfig.json
  .env.example
  README.md
  
  
  
  
  ##Why This Structure Works (and avoids future pain)

✅ Separation by concern (not by feature)
    •    jobs/ owns lifecycle
    •    handlers/ owns business workflows
    •    guardrails/ owns cost safety
    •    kill_switch/ owns emergency controls
    •    llm/ is provider-agnostic

This prevents the classic “everything imports everything” collapse.

##✅ Guardrails + kill switches are first-class

They aren’t “later.” They’re baked into the folder structure so agents can’t forget them.

##✅ Easy to evolve into real queues later

You can start with polling the DB and later swap to:
    •    pg_notify
    •    Redis queue
    •    managed queue

…without rewriting handlers.


##Minimal “MVP Worker” You Implement First

If you want the smallest shippable unit:
    •    src/index.ts
    •    src/db/client.ts
    •    src/db/jobs.repo.ts
    •    src/jobs/claim.ts
    •    src/jobs/router.ts
    •    src/handlers/proposal.generate.ts (just one handler)
    •    src/guardrails/enforce.guardrails.ts
    •    src/kill_switch/check.ts
    •    src/telemetry/logger.ts

Everything else can grow incrementally.
