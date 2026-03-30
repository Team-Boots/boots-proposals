---
title: "Enterprise Readiness"
description: "What exists today for enterprise deployments, and what's on the roadmap"
section: "enterprise"
order: 2
---

# Enterprise Readiness

What exists today for enterprise deployments, and what's on the roadmap.

<div class="grid-2" style="margin-bottom: 2.5rem;">
  <div>
    <h3 style="font-size: 0.8rem; text-transform: uppercase; letter-spacing: 2px; color: var(--teal); margin-bottom: 1rem;">What We Have</h3>
    <div style="display: flex; flex-direction: column; gap: 0.75rem;">
      <div class="card" style="border-left: 3px solid var(--teal); padding: 1rem 1.25rem;">
        <h3 style="font-size: 0.9rem;">Multi-Tenant Data Isolation</h3>
        <p>RLS on every table. Org data never crosses boundaries.</p>
      </div>
      <div class="card" style="border-left: 3px solid var(--teal); padding: 1rem 1.25rem;">
        <h3 style="font-size: 0.9rem;">Role-Based Access Control</h3>
        <p>4-tier hierarchy with per-route enforcement.</p>
      </div>
      <div class="card" style="border-left: 3px solid var(--teal); padding: 1rem 1.25rem;">
        <h3 style="font-size: 0.9rem;">Audit Logging</h3>
        <p>Every action captured: who, what, when, from where.</p>
      </div>
      <div class="card" style="border-left: 3px solid var(--teal); padding: 1rem 1.25rem;">
        <h3 style="font-size: 0.9rem;">Rate Limiting</h3>
        <p>Distributed, per-endpoint, IP-based via Upstash Redis.</p>
      </div>
      <div class="card" style="border-left: 3px solid var(--teal); padding: 1rem 1.25rem;">
        <h3 style="font-size: 0.9rem;">Kill Switches</h3>
        <p>3-level circuit breakers: global, per-org, per-job.</p>
      </div>
      <div class="card" style="border-left: 3px solid var(--teal); padding: 1rem 1.25rem;">
        <h3 style="font-size: 0.9rem;">Error Sanitization</h3>
        <p>No raw API errors reach users. Sentry captures everything.</p>
      </div>
    </div>
  </div>
  <div>
    <h3 style="font-size: 0.8rem; text-transform: uppercase; letter-spacing: 2px; color: var(--gray-400); margin-bottom: 1rem;">What's Missing</h3>
    <div style="display: flex; flex-direction: column; gap: 0.75rem;">
      <div class="card" style="border-left: 3px solid var(--gray-300); padding: 1rem 1.25rem;">
        <h3 style="font-size: 0.9rem; color: var(--gray-500);">SSO / SAML</h3>
        <p>Currently Google OAuth only. Enterprise SSO requires Supabase Pro.</p>
      </div>
      <div class="card" style="border-left: 3px solid var(--gray-300); padding: 1rem 1.25rem;">
        <h3 style="font-size: 0.9rem; color: var(--gray-500);">SOC 2 Compliance</h3>
        <p>Architecture supports it, but formal audit not yet conducted.</p>
      </div>
      <div class="card" style="border-left: 3px solid var(--gray-300); padding: 1rem 1.25rem;">
        <h3 style="font-size: 0.9rem; color: var(--gray-500);">API Access</h3>
        <p>No public API for integrations yet. All access via web UI.</p>
      </div>
      <div class="card" style="border-left: 3px solid var(--gray-300); padding: 1rem 1.25rem;">
        <h3 style="font-size: 0.9rem; color: var(--gray-500);">SLA Monitoring</h3>
        <p>Sentry for errors, but no uptime SLA or status page.</p>
      </div>
      <div class="card" style="border-left: 3px solid var(--gray-300); padding: 1rem 1.25rem;">
        <h3 style="font-size: 0.9rem; color: var(--gray-500);">Multi-Region</h3>
        <p>Single region (us-east). Multi-region requires Supabase + Fly.io config.</p>
      </div>
      <div class="card" style="border-left: 3px solid var(--gray-300); padding: 1rem 1.25rem;">
        <h3 style="font-size: 0.9rem; color: var(--gray-500);">Advanced Analytics</h3>
        <p>Basic AI usage dashboard. No win-rate analysis or pipeline metrics yet.</p>
      </div>
    </div>
  </div>
</div>
