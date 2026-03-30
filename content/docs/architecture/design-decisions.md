---
title: "Design Decisions"
description: "The \"why\" behind every architectural choice. These aren't arbitrary – each one solved a real problem."
section: "architecture"
order: 3
---

# Design Decisions

The "why" behind every architectural choice. These aren't arbitrary – each one solved a real problem.

<div class="decision-card">
  <h4>TypeScript for the Web App, Python for the Brain</h4>
  <div class="decision-meta">
    <span>Options: <strong>All TypeScript</strong> vs <strong>Hybrid TS + Python</strong></span>
  </div>
  <p>The brain service orchestrates 7 agents with complex state management, async execution, and structured JSON output. Python's Anthropic SDK, asyncio, and the ML ecosystem (embeddings, NLP) are significantly more mature for this use case. The web app, API routes, and worker stay TypeScript for type-safe React and shared types with the database. They communicate via Supabase as shared state – no direct HTTP calls between services.</p>
</div>

<div class="decision-card">
  <h4>Supabase over Firebase / Prisma / Raw PostgreSQL</h4>
  <div class="decision-meta">
    <span>Options: <strong>Firebase</strong> vs <strong>Prisma + PG</strong> vs <strong>Supabase</strong></span>
  </div>
  <p>Supabase gives us PostgreSQL with RLS for multi-tenancy, pgvector for embeddings, Realtime for streaming agent progress, Auth for user management, and Storage for file uploads – all in one platform. Firebase lacks RLS and pgvector. Prisma adds an ORM layer we don't need when Supabase's client SDK is type-safe from generated types.</p>
</div>

<div class="decision-card">
  <h4>pgvector in Supabase over Pinecone / Weaviate</h4>
  <div class="decision-meta">
    <span>Options: <strong>Separate vector DB</strong> vs <strong>pgvector extension</strong></span>
  </div>
  <p>Our vector data (client intelligence embeddings) is tightly coupled to relational data (org_id, client_name, deal_history). A separate vector DB means syncing two databases. pgvector keeps vectors in the same PostgreSQL instance, queried with the same RLS policies, in the same transaction. At our scale (<100K vectors per org), HNSW index performance is more than sufficient.</p>
</div>

<div class="decision-card">
  <h4>Separate Brain Service over In-Worker Agents</h4>
  <div class="decision-meta">
    <span>Options: <strong>Agents in TS worker</strong> vs <strong>Dedicated Python brain</strong></span>
  </div>
  <p>The 7-agent pipeline needs 60-300 seconds and complex state management (resume-from-step, cached outputs, feedback loops). Running this in the TypeScript worker would require reimplementing Python's asyncio patterns and the Anthropic Python SDK's superior structured output support. The brain polls Supabase independently – if it goes down, the worker still processes simple jobs.</p>
</div>

<div class="decision-card">
  <h4>Poll-Based Job Queue over Message Broker</h4>
  <div class="decision-meta">
    <span>Options: <strong>RabbitMQ / SQS</strong> vs <strong>PostgreSQL polling</strong></span>
  </div>
  <p>Both the worker and brain poll Supabase using <code>FOR UPDATE SKIP LOCKED</code> – an atomic claim pattern that prevents duplicate processing and supports horizontal scaling. No message broker to manage, no dead letter queues to monitor, no additional infrastructure. The jobs table IS the queue. Debuggable with a SQL query.</p>
</div>

<div class="decision-card">
  <h4>Return-Based Auth Errors over Throw-Based</h4>
  <div class="decision-meta">
    <span>Options: <strong>throw new AuthError()</strong> vs <strong>return Response(401)</strong></span>
  </div>
  <p><code>requireSession()</code> returns <code>SessionContext | Response</code>. API routes check <code>if (ctx instanceof Response) return ctx</code>. This eliminates try/catch boilerplate, makes the error path explicit in the type system, and prevents unhandled auth errors from leaking stack traces.</p>
</div>

## Language Boundary Map

<div class="diagram" style="margin-top: 2rem;">
  <div class="diagram-title">Language Boundary Map</div>
  <div style="display: grid; grid-template-columns: 1fr auto 1fr; gap: 1.5rem; align-items: start;">
    <div>
      <div style="text-align: center; font-weight: 600; color: var(--navy); margin-bottom: 1rem; font-size: 0.85rem;">TypeScript</div>
      <div style="display: flex; flex-direction: column; gap: 0.5rem;">
        <div class="d-box" style="border-color: var(--navy);">Next.js App (Vercel)</div>
        <div class="d-box" style="border-color: var(--navy);">50+ API Routes</div>
        <div class="d-box" style="border-color: var(--navy);">Edge Middleware</div>
        <div class="d-box" style="border-color: var(--navy);">Worker (Fly.io)</div>
        <div class="d-box" style="border-color: var(--navy);">React Components</div>
      </div>
    </div>
    <div style="display: flex; flex-direction: column; align-items: center; justify-content: center; height: 100%; padding-top: 2rem;">
      <div style="width: 2px; height: 100%; background: var(--gold); position: relative; min-height: 250px;">
        <div style="position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%); background: var(--gold); color: var(--navy); padding: 0.4rem 0.8rem; border-radius: 6px; font-size: 0.65rem; font-weight: 600; white-space: nowrap;">SUPABASE<br>SHARED STATE</div>
      </div>
    </div>
    <div>
      <div style="text-align: center; font-weight: 600; color: var(--gold-dark); margin-bottom: 1rem; font-size: 0.85rem;">Python</div>
      <div style="display: flex; flex-direction: column; gap: 0.5rem;">
        <div class="d-box" style="border-color: var(--gold);">FastAPI Brain (Fly.io)</div>
        <div class="d-box" style="border-color: var(--gold);">7-Agent Orchestrator</div>
        <div class="d-box" style="border-color: var(--gold);">Memory Manager</div>
        <div class="d-box" style="border-color: var(--gold);">Embedding Generator</div>
        <div class="d-box" style="border-color: var(--gold);">Prospect Scraper</div>
      </div>
    </div>
  </div>
</div>
