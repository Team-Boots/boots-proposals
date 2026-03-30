---
title: "Job Architecture"
description: "Two job processors, one shared queue in PostgreSQL, atomic claiming, and production-grade reliability."
section: "intelligence"
order: 3
---

## Job Architecture

Two job processors, one shared queue in PostgreSQL, atomic claiming, and production-grade reliability.

<div class="diagram" style="margin-bottom: 2rem;">
  <div class="diagram-title">Job Lifecycle State Machine</div>
  <div class="h-flow">
    <div class="h-flow-node" style="border-color: var(--gray-400); background: var(--gray-100);">Pending</div>
    <div class="h-flow-arrow">→</div>
    <div class="h-flow-node" style="border-color: var(--gold);">Claimed</div>
    <div class="h-flow-arrow">→</div>
    <div class="h-flow-node" style="border-color: var(--navy); background: var(--navy); color: white;">Processing</div>
    <div class="h-flow-arrow">→</div>
    <div style="display: flex; flex-direction: column; gap: 0.5rem;">
      <div class="h-flow-node" style="border-color: var(--teal); background: rgba(78,205,196,0.1);">Completed</div>
      <div class="h-flow-node" style="border-color: var(--coral); background: rgba(255,107,107,0.1);">Failed</div>
      <div class="h-flow-node" style="border-color: var(--gray-400); background: var(--gray-100);">Cancelled</div>
    </div>
  </div>
</div>

<div class="grid-2">
  <div class="card card-accent">
    <h3>TypeScript Worker (Fly.io)</h3>
    <p><strong>Job types:</strong> generate_proposal, generate_contract, parse_readme, extract_text</p>
    <p style="margin-top: 0.5rem;"><strong>Polling:</strong> 100ms interval via <code>claim_next_job()</code> RPC</p>
    <p style="margin-top: 0.5rem;"><strong>Timeout:</strong> 60s hard limit per job</p>
    <p style="margin-top: 0.5rem;"><strong>Retry:</strong> Transient errors (rate_limit, timeout, ai_overloaded, network) auto-retry up to max_retries</p>
  </div>
  <div class="card card-accent">
    <h3>Python Brain (Fly.io)</h3>
    <p><strong>Job types:</strong> Brain proposals (7-agent pipeline)</p>
    <p style="margin-top: 0.5rem;"><strong>Polling:</strong> <code>claim_next_brain_proposal()</code> RPC</p>
    <p style="margin-top: 0.5rem;"><strong>Timeout:</strong> 300s wall-clock limit</p>
    <p style="margin-top: 0.5rem;"><strong>Progress:</strong> Real-time updates via agent_runs table + Supabase Realtime</p>
  </div>
</div>

<div class="callout callout-gold" style="margin-top: 1.5rem;">
  <strong>Kill Switches:</strong> Three levels of circuit breakers. Global kill switch in system_settings stops all processing. Per-org kill switch stops one tenant. Per-job cancellation marks individual jobs. The worker checks every 5 seconds during processing.
</div>
