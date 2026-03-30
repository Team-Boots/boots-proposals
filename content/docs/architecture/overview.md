---
title: "Architecture Overview"
description: "Three deployment targets, one shared database, zero single points of failure in the generation pipeline"
section: "architecture"
order: 1
---

# Architecture Overview

Three deployment targets, one shared database, zero single points of failure in the generation pipeline.

## Deployment Topology

<div class="grid-3">
  <div class="card" style="border-top: 3px solid var(--navy);">
    <h3>Vercel (IAD1)</h3>
    <p><strong>Next.js 16 App</strong> — App Router, React 19, TypeScript. 50+ API routes covering auth, CRUD, AI, billing, and admin. Edge middleware handles auth gating, onboarding redirects, and rate limiting. Rich editors for proposals, contracts, and reports.</p>
  </div>
  <div class="card" style="border-top: 3px solid var(--teal);">
    <h3>Supabase (Cloud)</h3>
    <p><strong>PostgreSQL + RLS</strong> — Multi-tenant isolation across 25+ tables. pgvector extension for 1536-dim embeddings with HNSW index. Auth service (JWT, OAuth, OTP, cookie sessions). Realtime for agent progress streaming. Storage for org logos and proposal images.</p>
  </div>
  <div class="card" style="border-top: 3px solid var(--gold);">
    <h3>Fly.io (ORD)</h3>
    <p><strong>boots-proposal-worker</strong> — TypeScript job processor with retry logic. <strong>boots-brain</strong> — Python FastAPI 7-agent pipeline. Both communicate via Supabase as shared state (jobs table, agent runs, proposals). No direct HTTP calls between services.</p>
  </div>
</div>

## External Services

<div class="grid-3" style="margin-top: 1.5rem;">
  <div class="card">
    <h3>AI Models</h3>
    <p><strong>Anthropic Claude</strong> — Opus for strategy, Sonnet for writing, Haiku for validation. <strong>OpenAI</strong> — text-embedding-3-small for vector embeddings.</p>
  </div>
  <div class="card">
    <h3>Payments & Rate Limiting</h3>
    <p><strong>Stripe</strong> — Checkout sessions, webhooks, subscription management. <strong>Upstash Redis</strong> — Distributed, IP-based rate limiting per endpoint.</p>
  </div>
  <div class="card">
    <h3>Monitoring & Email</h3>
    <p><strong>Sentry</strong> — Error tracking on client, server, and edge. <strong>Resend</strong> — Transactional email and lead notifications.</p>
  </div>
</div>

## Request Flow: Proposal Generation

The generation flow follows a consistent pattern across all creation methods:

1. **User clicks "Generate"** — Request hits edge middleware for auth validation
2. **API route validates** — Rate limiting checked, session verified, usage limits enforced
3. **Job inserted to Supabase** — Job row created with type, payload, and org context
4. **Worker/Brain claims job** — Atomic claim via `FOR UPDATE SKIP LOCKED` prevents duplicates
5. **AI pipeline executes** — 7-agent brain pipeline or direct worker generation
6. **Result saved to Supabase** — Proposal data written, brain_status updated
7. **UI updates via Realtime** — Client receives live progress and final result
