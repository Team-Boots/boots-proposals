---
title: "Business Requirements"
description: "What the system must do, why it must do it, and the constraints that shaped every decision."
section: "business"
order: 2
---

## Business Requirements

What the system must do, why it must do it, and the constraints that shaped every decision.

<div class="grid-2">
  <div class="card">
    <h3>Multi-Tenant SaaS</h3>
    <p>Every organization's data is completely isolated. One codebase, one database, infinite tenants. Row-Level Security enforced at the database layer — not application code.</p>
  </div>
  <div class="card">
    <h3>AI That Matches Your Voice</h3>
    <p>Generated proposals must sound like the business, not like ChatGPT. The system ingests org knowledge (voice, services, pricing philosophy) and uses it in every generation.</p>
  </div>
  <div class="card">
    <h3>Intelligence That Compounds</h3>
    <p>Each proposal teaches the system. Client psychographics, deal outcomes, and strategy patterns are stored and retrieved via vector search for future proposals.</p>
  </div>
  <div class="card">
    <h3>Production-Grade Security</h3>
    <p>Auth with JWT cookies, RLS on every table, rate limiting on every endpoint, audit logging on every action. No shortcuts, no "we'll add that later."</p>
  </div>
  <div class="card">
    <h3>Tiered Billing</h3>
    <p>Free tier for trial, paid tiers with real limits. Stripe-powered checkout, webhook-driven plan updates, usage tracking per org.</p>
  </div>
  <div class="card">
    <h3>White-Label Ready</h3>
    <p>Each org can customize branding — colors, logo, proposal templates. The platform itself is white-labelable from a single config file.</p>
  </div>
</div>
