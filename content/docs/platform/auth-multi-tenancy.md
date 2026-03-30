---
title: "Auth & Multi-Tenancy"
description: "Supabase Auth with JWT cookies, RLS-enforced tenant isolation, and a four-tier role hierarchy"
section: "platform"
order: 2
---

# Auth & Multi-Tenancy

Supabase Auth with JWT cookies, RLS-enforced tenant isolation, and a four-tier role hierarchy.

<div class="diagram" style="margin-bottom: 2rem;">
  <div class="diagram-title">Authentication Flow</div>
  <div class="h-flow">
    <div class="h-flow-node d-box-navy" style="background: var(--navy); color: white;">User Login</div>
    <div class="h-flow-arrow">→</div>
    <div class="h-flow-node">Supabase Auth<br><span style="font-size: 0.7rem; color: var(--gray-500);">JWT + Cookie</span></div>
    <div class="h-flow-arrow">→</div>
    <div class="h-flow-node">Middleware<br><span style="font-size: 0.7rem; color: var(--gray-500);">getUser()</span></div>
    <div class="h-flow-arrow">→</div>
    <div class="h-flow-node">Profile +<br>Org Lookup</div>
    <div class="h-flow-arrow">→</div>
    <div class="h-flow-node" style="border-color: var(--teal);">SessionContext<br><span style="font-size: 0.7rem; color: var(--gray-500);">userId, orgId, role</span></div>
    <div class="h-flow-arrow">→</div>
    <div class="h-flow-node" style="border-color: var(--teal);">RLS Filters<br><span style="font-size: 0.7rem; color: var(--gray-500);">by org_id</span></div>
  </div>
</div>

<div class="grid-2" style="margin-bottom: 2rem;">
  <div class="card">
    <h3>Three Supabase Client Types</h3>
    <table class="data-table" style="margin-top: 0.75rem;">
      <thead><tr><th>Client</th><th>Used By</th><th>RLS</th></tr></thead>
      <tbody>
        <tr><td><code>createBrowserClient()</code></td><td>React components</td><td>Enforced</td></tr>
        <tr><td><code>createSupabaseServer()</code></td><td>API routes, server components</td><td>Enforced</td></tr>
        <tr><td><code>supabaseAdmin()</code></td><td>Webhooks, migrations only</td><td>Bypassed</td></tr>
      </tbody>
    </table>
  </div>
  <div class="card">
    <h3>Role Hierarchy</h3>
    <table class="data-table" style="margin-top: 0.75rem;">
      <thead><tr><th>Role</th><th>Can Do</th></tr></thead>
      <tbody>
        <tr><td><strong>Owner</strong></td><td>Everything + delete org + manage billing</td></tr>
        <tr><td><strong>Admin</strong></td><td>Everything + manage team members</td></tr>
        <tr><td><strong>Member</strong></td><td>Create, edit, publish documents</td></tr>
        <tr><td><strong>Viewer</strong></td><td>Read-only access to all documents</td></tr>
      </tbody>
    </table>
  </div>
</div>

<div class="callout callout-teal">
  <strong>Defense in depth:</strong> Auth is checked at THREE layers. (1) Middleware validates JWT and blocks unauthenticated requests. (2) API routes call <code>requireSession()</code> and optionally <code>requireRole()</code>. (3) PostgreSQL RLS policies filter every query by org_id. Even if layers 1 and 2 fail, RLS prevents data leaks.
</div>
