# Boots Proposal System — Project Status

> **Last Updated:** 2026-03-01
> **Maintained By:** Damara (Founder) + Engineering Team
> **Purpose:** Single source of truth for what's done, what's in progress, and what's pending.
> **Current Focus:** Generation UX Redesign — consolidating creation flows, removing wizard

---

## How to Read This Document

- **DONE** = Shipped to production, verified working
- **PARTIAL** = Code exists but incomplete, broken, or not fully wired
- **IN PROGRESS** = Actively being worked on this sprint
- **PENDING** = Not started, planned for future
- **CUT** = Removed from scope or replaced by a different approach

---

## Platform Overview (What Boots Actually Is Today)

| Capability | Status | Notes |
|---|---|---|
| AI Proposal Generation | DONE | Conversational wizard + PDF/DOCX upload + meeting notes |
| AI Contract Generation | DONE | Same worker pipeline as proposals |
| AI Report Builder | DONE | Upload protocol, AI generates sections |
| AI Brain (boots-brain) | PARTIAL | Python service deployed on Fly.io, backend Tasks 1-7 done. Frontend Tasks 8-11 pending (modal, progress display, page wiring) |
| Enterprise Audit Logging | DONE | Migration 024, 4 event categories (kill switch, generation, auth, Stripe) |
| 3-Level Kill Switch | DONE | Global, org-level, job-level. Audit logged. |
| Multi-Tenant Org Architecture | DONE | RLS, role-based access, org scoping on all tables |
| Stripe Billing Pipeline | DONE | Checkout, webhook handler, plan limits enforced. Test mode. |
| Document Intelligence | DONE | PDF (unpdf) + DOCX (mammoth) text extraction |
| Invite-Code Gated Access | DONE | Signup requires valid invite code |
| Pilot Control Center | DONE | Admin dashboard, org management, launch limits |
| Conversational AI Chat | DONE | BootsChatPanel + system prompt + knowledge base |
| Public Shareable Views | DONE | /p/, /c/, /r/ routes for proposals, contracts, reports |
| Background Job Worker | DONE | Fly.io worker with poll loop, graceful shutdown, retry logic |
| Blog / Content Engine | DONE | SSG blog with markdown, sitemap, SEO |

---

## SaaS Roadmap Status (Original 4-Phase Plan)

### Phase 1: Foundation — 95% DONE

| # | Item | Status | Evidence |
|---|---|---|---|
| 1.1 | Multi-tenant DB tables (organizations, profiles, org_members, subscriptions, invoices, audit_log) | DONE | Migration 002 + 024 |
| 1.2 | RLS policies on all tables | DONE | Migration 004 + 021 (security hardening) |
| 1.3 | Supabase Auth (replacing JWT) | DONE | lib/supabase.ts, @supabase/ssr |
| 1.4 | auth-helpers.ts (requireSession, requireRole) | DONE | Return-based pattern, used in all API routes |
| 1.5 | middleware.ts (route protection) | DONE | PUBLIC_PATHS, PUBLIC_PREFIXES, auth redirects |
| 1.6 | All API routes org-scoped | DONE | requireSession() + ctx.orgId in every route |
| 1.7 | CI/CD GitHub Actions | DONE | deploy.yml (main push), pr.yml (PR checks) |
| 1.8 | Health check endpoint | DONE | /api/health — Supabase connectivity check |
| 1.9 | Sentry integration | DONE | Client, server, edge configs + worker sentry |
| 1.10 | Test infrastructure | DONE | vitest + 439 tests, __tests__/ directory |
| 1.11 | auto_provisioning triggers | DONE | Migration 005 — signup auto-creates profile + org + membership |

**Remaining:** Nothing blocking. Phase 1 is complete.

---

### Phase 2: SaaS Product — 85% DONE

| # | Item | Status | Evidence |
|---|---|---|---|
| 2.1 | Login page | DONE | app/(public)/login/page.tsx |
| 2.2 | Signup page | DONE | app/(public)/signup/page.tsx + invite code |
| 2.3 | Forgot password page | DONE | app/(public)/forgot-password/page.tsx |
| 2.4 | Reset password page | DONE | app/(public)/reset-password/page.tsx |
| 2.5 | Google OAuth | DONE | Login + signup + google-complete route |
| 2.6 | Onboarding wizard | PARTIAL | MagicOnboarding.tsx exists but broken (BUG-P6-03). Needs redesign. |
| 2.7 | Dashboard page | DONE | app/dashboard/page.tsx — 2 action cards (Create Proposal, Create Contract) |
| 2.8 | Settings: General/Account | DONE | app/settings/page.tsx |
| 2.9 | Settings: Branding | DONE | app/settings/branding/page.tsx |
| 2.10 | Settings: Billing | DONE | app/settings/billing/page.tsx |
| 2.11 | Settings: Team | DONE | app/settings/team/page.tsx |
| 2.12 | Settings: Brain | DONE | app/settings/brain/page.tsx |
| 2.13 | Landing page (public) | DONE | app/(public)/page.tsx — needs repositioning (see Brand Strategy) |
| 2.14 | Header navigation | DONE | PortalHeader.tsx — tabs for all sections |
| 2.15 | Org switcher (multi-org) | CUT | Single-org flow. Not needed for pilot. |
| 2.16 | BrandProvider / useBrand hook | CUT | Using static config/brand.ts instead. Works for current needs. |
| 2.17 | Mobile responsive | PARTIAL | Landing page responsive. Authenticated app is desktop-first. |
| 2.18 | Proposal templates (pre-built) | PENDING | Templates table was dropped (migration 016). Needs redesign per BUG-P5-04. |

**Remaining:**
- Fix magic onboarding (BUG-P6-03 — P0)
- Template library redesign
- Mobile responsive for authenticated pages

---

### Phase 3: Monetization & Growth — 65% DONE

| # | Item | Status | Evidence |
|---|---|---|---|
| 3.1 | Stripe checkout flow | DONE | /api/billing/checkout/route.ts |
| 3.2 | Stripe webhook handler | DONE | /api/webhooks/stripe/route.ts — 6 event types |
| 3.3 | Stripe customer portal | DONE | /api/billing/portal/route.ts |
| 3.4 | Plan limit enforcement | DONE | lib/check-limit.ts + lib/tier-limits.ts in all routes |
| 3.5 | Legal pages (/terms, /privacy) | DONE | In PUBLIC_PATHS |
| 3.6 | Audit logging | DONE | lib/audit-log.ts + worker/src/audit-log.ts |
| 3.7 | Rate limiting | PARTIAL | lib/rate-limit.ts — in-memory only, doesn't persist across Vercel instances |
| 3.8 | Security headers | DONE | vercel.json — X-Frame-Options, X-Content-Type-Options, Referrer-Policy, Permissions-Policy |
| 3.9 | Stripe live mode | PENDING | Test mode only. Need live products + webhook endpoint. |
| 3.10 | Email infrastructure (Resend) | PENDING | No email service integrated. Using Supabase built-in auth emails only. |
| 3.11 | Cookie consent banner | PENDING | Not built |
| 3.12 | Data export (GDPR) | PENDING | Not built |
| 3.13 | Account deletion (GDPR) | PENDING | Not built |
| 3.14 | PostHog analytics | PENDING | Not integrated |
| 3.15 | CSP header | PENDING | Other security headers exist but no Content-Security-Policy |

**Remaining:**
- Stripe live mode activation (need live products + keys)
- Email service (Resend) for transactional emails
- GDPR features (data export, account deletion)
- Cookie consent
- Analytics (PostHog or alternative)
- Rate limiting persistence (Redis or KV)

---

### Phase 4: Launch & Scale — 15% DONE

| # | Item | Status | Evidence |
|---|---|---|---|
| 4.1 | Blog / content engine | DONE | SSG blog, 4 posts published, sitemap |
| 4.2 | Custom domain | PARTIAL | pay.bootsagentai.com in Stripe. App still on boots-proposals.vercel.app |
| 4.3 | Vercel Pro upgrade | 
| 4.4 | Stripe live mode switch | PENDING | Blocked by 3.9 |
| 4.5 | Product Hunt launch | PENDING | |
| 4.6 | Comparison landing pages | PENDING | |
| 4.7 | Product demo video | PENDING | |
| 4.8 | Email list / waitlist | PARTIAL | Waitlist table exists (migration), landing page has signup |
| 4.9 | Referral program | PENDING | |
| 4.10 | Industry templates (top 5) | PENDING | Blocked by template redesign |

**Remaining:** Most launch execution items. Focus is pilot stability first.

---

## Features Built Beyond Original Roadmap

These were not in the original 4-phase plan but have been shipped:

| Feature | Status | PRD Location |
|---|---|---|
| Background Job Worker (Fly.io) | DONE | boots-operations/1_requirements_PRD/phase2_docker-based_architecture_execution_roadmap.md |
| 3-Level Kill Switch | DONE | boots-operations/1_requirements_PRD/phase2_agent_self_check_template_kill_switch_runbook.md |
| AI Brain (boots-brain) | PARTIAL | boots-operations/1_requirements_PRD/2026-02-18-ai-brain-architecture.md |
| Conversational AI / Chat | DONE | boots-operations/1_requirements_PRD/2026-02-16-conversational-ai-boots-plan.md |
| Proposal Wizard (multi-step) | CUT | Replaced by /proposals/new selector page (Phase A of Generation UX Redesign) |
| Generation UX Redesign (Phase A) | DONE | boots-operations/1_requirements_PRD/GENERATION_UX_REDESIGN_PRD.md — selector pages, wizard removed, dashboard simplified |
| Invite Code Gating | DONE | boots-operations/1_requirements_PRD/2026-02-18-invite-code-gating.md |
| Pilot Control Center | DONE | Migration 023 |
| Enterprise Audit Logging | DONE | docs/2026-02-28-ENTERPRISE-AUDIT-LOG-PRD.md |
| PDF/DOCX Text Extraction | DONE | boots-operations/1_requirements_PRD/2026-02-13-pdf-export.md |
| Token/Cost Tracking | DONE | boots-operations/1_requirements_PRD/2026-02-13-phase-5a-token-tracking.md |
| Error Classification (7 codes) | DONE | Part of Phase 5A |
| Client Intelligence Tables | PARTIAL | Schema exists (migration 017). Only populated via brain pipeline, not standard generation. See BUG-P6-01. |
| Brand Repositioning Strategy | IN PROGRESS | docs/BRAND_REPOSITIONING_STRATEGY.md |

---

## Active Bugs (Phase 6 Smoke Test — 2026-02-28)

| ID | Priority | Title | Status |
|---|---|---|---|
| BUG-P6-01 | P0 | client_intelligence not populated for standard generation path | Open — root cause identified (only brain pipeline writes, not Node worker) |
| BUG-P6-02 | P2 | Token tracking verification (estimated_* fields NULL) | Open |
| BUG-P6-03 | P0 | Magic onboarding broken, needs redesign | Open |
| BUG-P6-04 | P2 | signup_daily table missing test user record | Open |
| BUG-P6-05 | P0 | Kill switch needs test plan + policy engine evolution | Open |
| BUG-P6-06 | P2 | New enterprise blog post added | Cosmetic |
| BUG-P6-07 | P0 | PRD file cleanup — source of truth needed | This document |

Full bug history: `SAAS_BUG_TRACKER.md` (root level)

---

## PRD & Document Index

### Directory Structure
```
boots-operations/
├── 0_market_research_demand/   — Market analysis, pricing, competitive research
├── 1_requirements_PRD/         — Active PRDs and this status doc
├── 3_testing/                  — Testing strategy and screenshots
├── 4_deployment/               — Active deployment checklists
├── 5_lessons_learned/          — Phase retrospectives
├── 6_onboarding_new_clients/   — Client onboarding guide
├── proposalAI_completed_project_docs/  — Archived completed PRDs
docs/                           — Active strategy docs, QA reports, agreements
SAAS_BUG_TRACKER.md             — Bug tracker (root level)
```

### Active PRDs (In Progress or Referenced)
| Document | Location | Status |
|---|---|---|
| Project Status (this doc) | boots-operations/1_requirements_PRD/PROJECT_STATUS.md | Active — source of truth |
| Generation UX Redesign PRD | boots-operations/1_requirements_PRD/GENERATION_UX_REDESIGN_PRD.md | Phase A done, Phases B-C pending |
| Enterprise Audit Log PRD | docs/2026-02-28-ENTERPRISE-AUDIT-LOG-PRD.md | Complete (shipped) |
| Brand Repositioning Strategy | docs/BRAND_REPOSITIONING_STRATEGY.md | Approved, implementation pending |
| AI Brain Architecture | boots-operations/1_requirements_PRD/2026-02-18-ai-brain-architecture.md | Partial (Tasks 8-11 pending) |
| AI Brain Architecture Design | boots-operations/1_requirements_PRD/2026-02-18-ai-brain-architecture-design.md | Partial (same) |
| Magic Onboarding Feature | boots-operations/1_requirements_PRD/2026-02-18-feature-magic-onboarding.md | Needs redesign (BUG-P6-03) |
| AI Generation Engine | boots-operations/1_requirements_PRD/2026-02-13-ai-generation-engine.md | Core engine reference doc |
| PDF Export | boots-operations/1_requirements_PRD/2026-02-13-pdf-export.md | May need updates |
| Conversational AI Design | boots-operations/1_requirements_PRD/2026-02-16-conversational-ai-boots-design.md | Active feature |
| Conversational AI Plan | boots-operations/1_requirements_PRD/2026-02-16-conversational-ai-boots-plan.md | Active feature |
| Invite Code Gating | boots-operations/1_requirements_PRD/2026-02-18-invite-code-gating.md | Active feature, may need updates |
| Invite Code Gating Design | boots-operations/1_requirements_PRD/2026-02-18-invite-code-gating-design.md | Same |
| Launch Hardening | boots-operations/1_requirements_PRD/2026-02-18-launch-hardening.md | Relevant for go-live |
| Go-Live Plan | boots-operations/1_requirements_PRD/2026-02-18-golive-plan.md | Relevant for go-live |
| Retire Node Worker | boots-operations/1_requirements_PRD/2026-02-18-retire-node-worker.md | Future — brain replacing worker |
| Prepare for Pilot | boots-operations/1_requirements_PRD/2026-02-16-prepare-for-pilot.md | Current phase |
| User Onboarding | boots-operations/1_requirements_PRD/2026-02-11-user-onboarding.md | Related to onboarding redesign |
| Phase 4 PRD | boots-operations/1_requirements_PRD/phase_4_prd_AI_quality_moat_retention_flywheel.md | Future roadmap items |
| Phase 5 PRD | boots-operations/1_requirements_PRD/phase_5_prd_observability_ux_fixes_test_hardening.md | Some items still pending |
| Phase 6 PRD | boots-operations/1_requirements_PRD/phase_6_prd_stripe_integration_limit_enforcing_bug_fixes.md | Stripe live mode pending |
| Kill Switch Runbook | boots-operations/1_requirements_PRD/phase_2_agent_self_check_template_kill_switch_runbook.md | Active ops runbook |

### Infrastructure & Operations
| Document | Location |
|---|---|
| Testing Strategy | boots-operations/3_testing/TESTING_STRATEGY.md |
| Testing Strategy Guide | boots-operations/3_testing/TESTING_STRATEGY_GUIDE.md |
| Pre-Pilot Launch Checklist | boots-operations/4_deployment/022226-prepilot-launch-checklist.md |
| Alert & Monitoring Setup | boots-operations/4_deployment/021826-alert-monitoring-setup.md |
| Partnership Agreement | docs/2026-02-24-CLAUDE_BOOTS_PARTNERSHIP_AGREEMENT.md |
| Competitive Research | boots-operations/0_market_research_demand/COMPETITIVE_RESEARCH.md |
| Pricing Strategy | boots-operations/0_market_research_demand/PRICING_STRATEGY.md |
| Project Context | boots-operations/0_market_research_demand/project-context.md |
| Phase 1 Lessons Learned | boots-operations/5_lessons_learned/PHASE1_LESSONS_LEARNED.md |
| Client Onboarding Guide | boots-operations/6_onboarding_new_clients/onboard-new-client-implementation-guide.md |

### Archived (Completed — in proposalAI_completed_project_docs/)
All completed PRDs, design docs, and deployment checklists have been moved to
`boots-operations/proposalAI_completed_project_docs/`. These are retained for
historical reference but are no longer active.

### Superseded (Still in repo, should be archived)
| Document | Location | Why |
|---|---|---|
| plan_enhancements-issues.md | boots-operations/1_requirements_PRD/ | Phase 1 bug list — all items in SAAS_BUG_TRACKER.md |
| project_roadmap.md | boots-operations/1_requirements_PRD/ | Never updated. Replaced by PROJECT_STATUS.md |

---

## Database: 47 Migrations Applied

All migrations are tracked in Supabase. Latest: `enhance_audit_log` (2026-02-28).

Key migrations:
- 001-011: Core tables (proposals, contracts, reports, clients, services, templates, page_views, storage)
- 002: Multi-tenancy (organizations, profiles, org_members, subscriptions, invoices, audit_log)
- 004: RLS policies
- 007: Jobs + kill switches
- 015: Invite codes
- 017-020: AI Brain schema (org_brain, client_intelligence, agent_runs)
- 021: Security hardening
- 023: Pilot control
- 024: Enhanced audit log

---

## What's Next (Pilot Phase Priorities)

### This Sprint (Generation UX Redesign)
1. ~~Phase A: Selector pages + wizard removal + dashboard simplification~~ **DONE (2026-03-01)**
2. Phase B: Chat-to-Proposal / Chat-to-Contract (implement stub pages)
3. Phase C: Notes-to-Proposal / Notes-to-Contract (implement stub pages)

### Next Sprint (Stability + Security)
4. Fix BUG-P6-01: client_intelligence not populated on standard generation
5. Fix BUG-P6-03: Magic onboarding redesign
6. Plan kill switch testing (BUG-P6-05)
7. Verify token tracking accuracy (BUG-P6-02)

### Backlog (Post-Pilot)
8. Landing page repositioning (hero badge + subheadline per Brand Strategy)
9. AI Brain frontend (Tasks 8-11)
10. Template library redesign
11. Stripe live mode activation
12. Email service (Resend)
13. GDPR features (data export, account deletion)
14. Mobile responsive for authenticated pages
15. Rate limiting persistence
16. Analytics (PostHog)

---

*This document replaces `project_roadmap.md` as the active status tracker. The original roadmap is preserved as historical reference.*
