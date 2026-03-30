---
title: "What We Built"
description: "A complete feature inventory of the Boots Proposal System, organized by domain."
section: "business"
order: 3
---

## What We Built

A complete feature inventory of the Boots Proposal System, organized by domain.

<h3 style="font-size: 0.8rem; text-transform: uppercase; letter-spacing: 2px; color: var(--gold-dark); margin-bottom: 1rem;">Document Generation</h3>
<div class="grid-3" style="margin-bottom: 2.5rem;">
  <div class="card">
    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.5rem;">
      <h3 style="margin: 0;">AI Proposal Generation</h3>
      <span class="badge-live">Live</span>
    </div>
    <p>Multi-method creation: AI chat, notes-to-proposal, or brain pipeline. Full proposal with cover, summary, features, architecture, timeline, and pricing.</p>
  </div>
  <div class="card">
    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.5rem;">
      <h3 style="margin: 0;">Contract Generation</h3>
      <span class="badge-live">Live</span>
    </div>
    <p>Generate service agreements from scratch or convert approved proposals. Legal section templates with customizable terms.</p>
  </div>
  <div class="card">
    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.5rem;">
      <h3 style="margin: 0;">Report / Assessment</h3>
      <span class="badge-live">Live</span>
    </div>
    <p>Technical assessment reports with protocol parsing. Professional formatting with executive summary.</p>
  </div>
  <div class="card">
    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.5rem;">
      <h3 style="margin: 0;">Rich Editors</h3>
      <span class="badge-live">Live</span>
    </div>
    <p>Full-featured editors for proposals, contracts, and reports with tabbed sections, live preview, image upload, and auto-save.</p>
  </div>
  <div class="card">
    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.5rem;">
      <h3 style="margin: 0;">Template Builder</h3>
      <span class="badge-live">Live</span>
    </div>
    <p>Create and manage reusable templates. System templates across industries. Save any proposal as a template.</p>
  </div>
  <div class="card">
    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.5rem;">
      <h3 style="margin: 0;">Public Share Links</h3>
      <span class="badge-live">Live</span>
    </div>
    <p>Generate shareable URLs for proposals, contracts, and reports. Read-only, no auth required, with view tracking.</p>
  </div>
</div>

<h3 style="font-size: 0.8rem; text-transform: uppercase; letter-spacing: 2px; color: var(--gold-dark); margin-bottom: 1rem;">Intelligence Layer</h3>
<div class="grid-3" style="margin-bottom: 2.5rem;">
  <div class="card">
    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.5rem;">
      <h3 style="margin: 0;">Client Intelligence</h3>
      <span class="badge-live">Live</span>
    </div>
    <p>Psychographic profiles per client: preferred tone, key themes, risks, pricing strategy. Persisted across proposals with deal history.</p>
  </div>
  <div class="card">
    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.5rem;">
      <h3 style="margin: 0;">Vector Search (pgvector)</h3>
      <span class="badge-live">Live</span>
    </div>
    <p>OpenAI embeddings (1536-dim) stored in PostgreSQL. Cosine similarity search finds similar past clients to inform new proposals.</p>
  </div>
  <div class="card">
    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.5rem;">
      <h3 style="margin: 0;">7-Agent Brain Pipeline</h3>
      <span class="badge-live">Live</span>
    </div>
    <p>Context → Research → Strategist → Writer → Reviewer → Commit → Memory. Feedback loops, resume-from-step, and cached outputs.</p>
  </div>
  <div class="card">
    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.5rem;">
      <h3 style="margin: 0;">Org Brain</h3>
      <span class="badge-live">Live</span>
    </div>
    <p>Knowledge base per org: voice guidance, service descriptions, pricing context, company profile. Feeds every AI generation.</p>
  </div>
  <div class="card">
    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.5rem;">
      <h3 style="margin: 0;">Prospect Research</h3>
      <span class="badge-live">Live</span>
    </div>
    <p>Auto-scrapes prospect websites, extracts industry/services/tone profile, caches results. Never blocks the pipeline on failure.</p>
  </div>
  <div class="card">
    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.5rem;">
      <h3 style="margin: 0;">Deal Outcome Tracking</h3>
      <span class="badge-foundation">Foundation</span>
    </div>
    <p>Track won/lost/pending on proposals. Atomic update propagated to client intelligence deal history for future strategy.</p>
  </div>
</div>

<h3 style="font-size: 0.8rem; text-transform: uppercase; letter-spacing: 2px; color: var(--gold-dark); margin-bottom: 1rem;">Platform & Operations</h3>
<div class="grid-3" style="margin-bottom: 2rem;">
  <div class="card">
    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.5rem;">
      <h3 style="margin: 0;">Multi-Tenant Auth</h3>
      <span class="badge-live">Live</span>
    </div>
    <p>Supabase Auth with JWT cookies, Google OAuth, email/password, OTP. Role hierarchy: owner > admin > member > viewer.</p>
  </div>
  <div class="card">
    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.5rem;">
      <h3 style="margin: 0;">Stripe Billing</h3>
      <span class="badge-live">Live</span>
    </div>
    <p>4 tiers (free/starter/pro/enterprise). Checkout sessions, customer portal, webhook-driven plan updates, usage enforcement.</p>
  </div>
  <div class="card">
    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.5rem;">
      <h3 style="margin: 0;">Audit Logging</h3>
      <span class="badge-live">Live</span>
    </div>
    <p>Every action logged: user, org, action type, resource, IP, user agent. Fire-and-forget — never crashes the main operation.</p>
  </div>
  <div class="card">
    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.5rem;">
      <h3 style="margin: 0;">Rate Limiting</h3>
      <span class="badge-live">Live</span>
    </div>
    <p>Upstash Redis distributed rate limiting. Per-endpoint configs: AI generation (10/min), auth (10/min), standard (60/min).</p>
  </div>
  <div class="card">
    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.5rem;">
      <h3 style="margin: 0;">Error Tracking</h3>
      <span class="badge-live">Live</span>
    </div>
    <p>Sentry on client, server, and edge. Source maps, full traces, console log forwarding. User-friendly error messages only.</p>
  </div>
  <div class="card">
    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.5rem;">
      <h3 style="margin: 0;">Magic Onboarding</h3>
      <span class="badge-live">Live</span>
    </div>
    <p>AI-powered onboarding: scrapes your website, extracts company profile, generates org brain entries. Ready to generate in minutes.</p>
  </div>
</div>
