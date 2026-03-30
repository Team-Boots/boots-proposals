---
title: "CI/CD Pipeline"
description: "Automated quality gates on every PR — no code reaches production without passing all four checks"
section: "platform"
order: 4
---

# CI/CD Pipeline

Automated quality gates on every PR. No code reaches production without passing all four checks.

<div class="diagram" style="margin-bottom: 2rem;">
  <div class="diagram-title">Deploy Pipeline</div>
  <div class="h-flow">
    <div class="h-flow-node d-box-navy" style="background: var(--navy); color: white;">PR Created</div>
    <div class="h-flow-arrow">→</div>
    <div class="h-flow-node" style="border-color: var(--coral);">Lint</div>
    <div class="h-flow-arrow">→</div>
    <div class="h-flow-node" style="border-color: var(--coral);">Typecheck</div>
    <div class="h-flow-arrow">→</div>
    <div class="h-flow-node" style="border-color: var(--coral);">Test</div>
    <div class="h-flow-arrow">→</div>
    <div class="h-flow-node" style="border-color: var(--coral);">Build</div>
    <div class="h-flow-arrow">→</div>
    <div class="h-flow-node" style="border-color: var(--teal);">Merge<br>to Main</div>
    <div class="h-flow-arrow">→</div>
    <div class="h-flow-node" style="border-color: var(--gold);">Vercel<br>Auto-Deploy</div>
  </div>
</div>

<div class="grid-3">
  <div class="card">
    <h3>Quality Gate</h3>
    <p>Every PR runs: <code>npm run lint</code>, <code>npm run typecheck</code>, <code>npm test</code>, <code>npm run build</code>. All four must pass. No build bypasses allowed.</p>
  </div>
  <div class="card">
    <h3>Type Sync</h3>
    <p>GitHub Actions auto-generates Supabase TypeScript types on merge. <code>database.types.ts</code> stays in sync with the actual schema.</p>
  </div>
  <div class="card">
    <h3>Smoke Tests</h3>
    <p>After Vercel deploys, Playwright runs against the live preview URL. Health check + critical path validation.</p>
  </div>
</div>
