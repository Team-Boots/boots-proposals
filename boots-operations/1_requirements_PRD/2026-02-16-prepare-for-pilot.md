# Phase 7: Go-Live Sprint

> **Goal**: Fix what's broken, polish what's rough, SHIP IT.
> **Principle**: EASY. SIMPLE. FAST. If it doesn't block go-live or visibly hurt users, it waits.
> **Timeline**: This sprint. No feature creep.

---

## Tier 1: GO-LIVE BLOCKERS (Must fix before launch)

### 7A-1: Pricing total auto-calculate [PROD-BUG-1]
**Problem**: User changes line item prices but total doesn't update. Wastes an AI generation on free tier.
**Fix**: Add `useEffect` or `useMemo` that recalculates total when line items change in ProposalWizard pricing step.
**Test**: Change a line item amount → total updates instantly.

### 7A-2: "Save Failed" error after publish [PROD-BUG-2]
**Problem**: After publishing, user sees "Save Failed" error.
**Fix**: Investigate — likely auto-save firing after publish changes state. Suppress save attempts on published proposals or handle gracefully.
**Test**: Publish a proposal → no error message.

### 7A-3: Post-publish redirect [PROD-BUG-3]
**Problem**: After publishing, preview opens to "Next Steps" tab instead of going to dashboard.
**Fix**: After successful publish, redirect to `/proposals` (or `/contracts`, `/reports` depending on type).
**Test**: Publish → lands on proposals list, not stuck in editor.

### 7A-4: Stripe webhook → plan update working [PROD-BUG-5 continued]
**Status**: Webhook endpoint created (we_1T1YxPDRODEXrmSWmdmasBqg), event resent.
**Verify**: Billing page shows Starter, not Free. If not, debug webhook handler.
**Test**: Subscribe via Stripe → billing page shows new plan within 30 seconds.

---

## Tier 2: QUICK WINS (High impact, < 1 hour each)

### 7B-1: Darker backgrounds for contrast [COSMETIC-ENHANCEMENT-1 + 4]
**Problem**: Screens are too light, boxes don't pop. Proposal report background too light.
**Fix**: Update background colors in layout/page components. Use `bg-gray-100` or `bg-slate-50` for page backgrounds instead of white.
**Scope**: Portal layout background + proposal preview/report backgrounds.

### 7B-2: Replace robot icon [COSMETIC-ENHANCEMENT-5]
**Problem**: Robot icon on "Answer a few questions" option looks unprofessional.
**Fix**: Replace with `MessageSquare`, `Sparkles`, or `PenTool` from lucide-react.

### 7B-3: Problem screen layout cleanup [COSMETIC-ENHANCEMENT-3]
**Problem**: UI is crowded and hard to read.
**Fix**: Add more spacing/padding, reduce text density, cleaner card layout.

### 7B-4: Update org limits after plan change
**Problem**: When plan upgrades from Free to Starter, limits (max_members, max_proposals, etc.) should update.
**Fix**: Webhook handler should update `organizations.max_members`, `max_proposals`, etc. based on tier-limits when plan changes.
**Test**: Upgrade to Starter → billing page shows 25 AI proposals/month, 3 team members.

---

## Tier 3: POST-LAUNCH (Ship after go-live, not blockers)

These are real features that need proper design. NOT for this sprint:

- **Template library** [PROD-BUG-4 + COSMETIC-ENHANCEMENT-2] — Pre-built template gallery, PandaDoc-style. Phase 8.
- **Team member management** [PROD-BUG-8 extension] — Settings > Team page with invite/CRUD. Phase 8.
- **Report builder rework** [PROD-BUG-7] — Make reports work like proposal generator. Phase 8.
- **Summary cards management** [PROD-BUG-6] — CRUD for dropdown options. Phase 8.
- **Custom branding upload** [PROD-BUG-8] — Logo upload for Professional tier. Phase 8.
- **AI Conversational Guide** [COSMETIC-ENHANCEMENT-6] — THE killer feature. Needs its own PRD. Phase 9.
- **Comprehensive tier transition tests** — Full test suite for Free→Starter→Pro→Enterprise. Phase 8.

---

## Not Bugs (Can close)

- **PROD-BUG-9**: Stripe CLI websocket errors — normal `stripe listen` keepalive timeouts. Not a production issue.
- **Stripe checkout doesn't auto-close**: It does redirect after payment. The Stripe hosted page stays open in browser tab — user is redirected to `/settings/billing?success=true`. This is standard Stripe behavior.

---

## Execution Plan

**Batch 1 (Go-Live Blockers)**: 7A-1, 7A-2, 7A-3, 7A-4 — sequential, test each
**Batch 2 (Quick Wins)**: 7B-1, 7B-2, 7B-3, 7B-4 — can parallelize with agent team
**Commit after each batch passes all tests**

---

## Test Requirements

Each fix needs:
1. At least one automated test
2. Manual verification on production after deploy
3. BUG_TRACKER updated

Current test count: 385 (316 app + 69 worker)
