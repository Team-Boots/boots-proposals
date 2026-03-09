# PRD Status Report — 2026-03-08

**Audited by:** Claude (Ace) on behalf of Damara
**Scope:** All files in `boots-operations/1_requirements_PRD/` including `proposal_AI_completed_project_docs/`
**Method:** Cross-referenced each PRD against actual codebase, deployed features, and known bugs

---

## Executive Summary

| Category | Count |
|----------|-------|
| **Fully Complete** | 8 features |
| **Partially Complete** | 7 features |
| **Not Started / Planned Only** | 1 feature |
| **Archived / Reference Only** | 2 documents + 45 historical files |

**Overall platform completion: ~75%** — Core generation loop works end-to-end. Monetization (Stripe) and advanced AI (Brain frontend) are the biggest gaps blocking revenue.

---

## FULLY COMPLETE

### 1. AI Proposal Generation (`2026-02-13-ai-generation-engine.md`)
- Job queue: queued → running → completed/failed/cancelled
- 4 job types: `generate_proposal`, `generate_contract`, `extract_text`, `parse_readme`
- Worker on Fly.io polls `claim_next_job()` RPC
- Frontend polls `/api/jobs/[id]` at 1.5s intervals
- **Gap:** Cost tracking fields (`actual_tokens`, `actual_cost_cents`) never populated

### 2. AI Contract Generation
- Same engine as proposals, separate handler
- `worker/src/handlers/generate-contract.ts` (133 lines)

### 3. PDF Export (`2026-02-13-pdf-export.md`)
- Browser `window.print()` with `@media print` CSS
- Proposals, contracts, reports all have print stylesheets
- **Gap:** No server-side PDF, no watermark enforcement on free tier

### 4. Conversational AI — Boots Chat (`2026-02-16-conversational-ai-boots-design.md` + `plan.md`)
- Boots mascot with Builder + Support modes
- Chat API with Claude, persistent bubble on every page
- System prompt with personality, knowledge base, product info
- Sales mode added for landing page (2026-03-07)

### 5. Invite Code Gating (`2026-02-18-invite-code-gating.md`)
- `invite_codes` table with usage tracking
- Signup validation, code normalization, "Request Access" fallback
- 10+ test cases passing

### 6. Auto-Save + Version History (Phase 4A in `phase_4_prd`)
- `useAutoSave()` hook with 5s debounce
- `proposal_versions` table with restore
- Save type badges: auto/manual/publish

### 7. Guided Input Wizard (Phase 4B in `phase_4_prd`)
- 5-step wizard: Project Type → Client → Description → Budget/Timeline → Review
- 7 project types with context-aware placeholders

### 8. Dynamic Prompt Engine (Phase 4C in `phase_4_prd`)
- Section routing by project type
- Branding injection (company name, about, next steps)
- Conditional sections for tech vs non-tech projects

---

## PARTIALLY COMPLETE

### 9. Magic Onboarding (`2026-02-18-feature-magic-onboarding.md`)
**Done:** `MagicOnboarding.tsx` component, FastAPI backend, Supabase Realtime listeners
**Broken:** Schema mismatches between frontend and boots-brain, Jina Reader integration incomplete, not wired into signup flow
**Bug:** BUG-P6-03 (P0) — Needs redesign
**Estimate to finish:** Medium effort — schema alignment + flow integration

### 10. Generation UX Redesign (`GENERATION_UX_REDESIGN_PRD.md`)
**Done:** Phase A — Card selectors for `/proposals/new` and `/contracts/new`, simplified dashboard
**Not Done:** Phase B (Chat-to-Proposal/Contract), Phase C (Notes-to-Proposal/Contract via org_brain)
**Blocked by:** org_brain knowledge not consumed by standard generation path (BUG-P6-01)

### 10b. Branding System (Phase D in `GENERATION_UX_REDESIGN_PRD.md`)
**Done:**
- Settings > Branding page with logo upload, color pickers (primary/secondary/accent), watermark toggle
- Logo upload API (`app/api/org/logo/route.ts`) with Supabase Storage `logos` bucket
- DB migration for `published_branding` JSONB column on proposals + contracts
- All three renderers (`ProposalRenderer`, `ContractRenderer`, `ReportRenderer`) accept and apply `orgBranding` prop
- Preview pages (`/preview/[id]`, `/contract-preview/[id]`, `/report-preview/[id]`) fetch and pass branding
- Public links (`/p/[slug]`, `/c/[slug]`) use `published_branding` with org branding fallback
- Publish endpoints snapshot branding into `published_branding`
- Generation API routes pass `org_branding` to worker for prompt injection
- Onboarding builds initial branding from chat-collected business profile

**BUG FOUND & FIXED (2026-03-08):** `ProposalEditor`, `ContractEditor`, and `ReportEditor` — the main editing views where users spend 90% of their time — were **not passing `orgBranding` to renderers**. All three showed Boots defaults instead of user branding. Preview and public links worked correctly, but the editor view (the screen users stare at) showed "Boots On The Ground AI" branding. Fix applied to all three editors.

**Remaining gaps:**
- Colors not injected into AI generation prompts (`primaryColor`/`secondaryColor` in schema but not in prompt text)
- No branding-aware watermark enforcement by tier (Free/Starter always on — not enforced)

### 11. AI Brain Architecture (`2026-02-18-ai-brain-architecture.md`)
**Done:** Backend Tasks 1-7 — Python FastAPI `boots-brain` on Fly.io, LangGraph agent pipeline, DB tables (`org_brain`, `client_intelligence`, `agent_runs`), API routes
**Not Done:** Frontend Tasks 8-11 — AgentProgressDisplay, Brain Dump UI, page wiring, Realtime subscription
**Impact:** Brain generation exists but has no usable frontend — users can't access it

### 12. Stripe Billing (Phase 6 in `phase_6_prd`)
**Done:** All billing code — `lib/stripe.ts`, checkout/portal/webhook routes, `checkLimit()`, `lib/usage.ts`, 22 test cases
**Not Done:** No Stripe API keys in env, no products/prices created in Stripe, pricing page CTAs broken for authenticated users, frontend doesn't show upgrade prompts on `limit_reached`
**Impact:** Revenue collection is completely blocked — code is ready but not connected

### 13. Launch Hardening (`2026-02-18-launch-hardening.md`)
**Done:** In-memory rate limiting, Sentry integration (partial), security headers in vercel.json
**Not Done:** CSP header enforcement (Report-Only mode, missing domains), persistent rate limiting (resets on redeploy), file size validation, SSRF protection incomplete
**In Progress:** Phase 4 security hardening plan exists (`docs/plans/2026-03-04-phase4-*`)

### 14. Phase 5 — Observability & UX (`phase_5_prd`)
**Done:** Token tracking schema, admin AI usage dashboard, error classification in worker
**Not Done:** `actual_tokens` write path missing, session expiration during polling (BUG-007)
**Impact:** Can't track real AI costs, users get random 401s during generation

### 15. Onboarding Flow (`2026-02-11-user-onboarding.md`)
**Done:** Auto-provisioning (profile + org + membership), onboarding gate with chat-based setup, pre-signup profile hydration from landing page
**Broken:** New signup onboarding hangs (BUG from 2026-03-08), `setReady(true)` path issues
**In Progress:** Tests written today (`__tests__/unit/pages/onboarding.test.tsx`)

---

## NOT STARTED / PLANNED ONLY

### 16. Retire Node Worker (`2026-02-18-retire-node-worker.md`)
**Status:** Planned — no work done
**What it requires:** Migrate all job handlers from Node.js worker to Python boots-brain, 90-day deprecation timeline, parallel operation during transition
**Blocked by:** Brain frontend (Tasks 8-11) must be complete first
**Priority:** Low — current worker functions correctly

---

## REFERENCE / ARCHIVED DOCUMENTS

### 17. Go-Live Plan (`2026-02-18-golive-plan.md`)
**Status:** Historical reference — pilot launched Feb 2026
**Contains:** Pre-launch checklist (50+ items), support playbook, monitoring setup
**Not actionable:** One-time execution document, partially followed during pilot

### 18. Project Roadmap (`project_roadmap.md`)
**Status:** Original vision document — 4-phase transformation roadmap
**Value:** Context for how features were sequenced and why

### 19. Archived Docs (`proposal_AI_completed_project_docs/` — 45 files)
**Status:** Historical implementation docs from early development
**Contains:** Architecture plans, Docker configs, Phase 2 execution notes, Stripe checklists, wizard polish plans, brain pipeline root cause analysis, agent team SOPs
**Value:** Reference only — superseded by current PRDs and code

---

## Critical Bugs Blocking Completion

| Bug | Severity | Feature Affected | Status |
|-----|----------|-----------------|--------|
| BUG-P6-01 | P0 | `org_brain` knowledge ignored by generation | Open |
| BUG-P6-03 | P0 | Magic onboarding schema mismatch | Open |
| BUG-P6-05 | P0 | Kill switch needs test plan | Open |
| BUG-007 | Critical | Session expires during generation polling | Open |
| BUG-013 | P1 | `/privacy` and `/terms` blocked by middleware | Open |
| BUG-012 | P2 | Track PATCH never returns 404 | Open |
| Onboarding hang | P1 | New signups stuck on spinner | Tests written today |
| CSP missing domains | P2 | Stripe/fonts/Vercel blocked | Tests written today |
| No cancel button | P1 | 7+ min generation with no way out | Fix deployed today |
| Editor branding missing | P1 | ProposalEditor/ContractEditor/ReportEditor show Boots branding instead of user's | **Fixed 2026-03-08** |

---

## Revenue-Blocking Items (Priority Order)

1. **Stripe account connection** — Code is ready, needs API keys + product creation
2. **Pricing page CTA fix** — Authenticated users can't upgrade
3. **Frontend upgrade prompts** — `limit_reached` errors show nothing useful
4. **Onboarding fix** — New signups can't complete setup
5. **`/privacy` and `/terms` middleware bypass** — Legal pages inaccessible

---

## What's Actually Deployed and Working (Production)

1. Multi-tenant database with RLS (47 migrations)
2. Supabase Auth (email/password + Google OAuth)
3. Proposal + contract generation via job queue
4. Conversational AI chat (Boots, 2 modes + sales mode)
5. Invite code pilot access control
6. Auto-save with version history
7. Guided wizard for structured input
8. PDF export via browser print
9. Organization branding injection
10. Public shareable document views
11. Admin cost tracking dashboard
12. Background job worker on Fly.io
13. Conversational landing page with AI sales chat
14. Pre-signup profile capture + onboarding hydration
