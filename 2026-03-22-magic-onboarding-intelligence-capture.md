# PRD: Magic Onboarding — Multi-Source Intelligence Capture

**Author:** Damara / Ace (Lead Engineer)
**Date:** 2026-03-22
**Status:** Draft — Awaiting Review
**Priority:** High
**Phase:** Phase 0 — Foundation (completes a broken core feature)

---

## Problem Statement

The magic onboarding — the secret sauce that makes Boots proposals intelligent from day one — is incomplete. After signup, the onboarding chat collects basic profile fields (company name, industry, services as simple strings) but:

1. **Never asks for a website URL** or any deep intelligence source
2. **Never triggers the website scraper** (`/api/brain/onboard`) that was built for this purpose
3. **Brain entries are shallow one-liners** instead of rich, professional descriptions
4. **The summary card confirmation flow is broken** (reportedly not rendering or completing properly)
5. The `MagicOnboarding.tsx` component (website scraper UI) exists but was **never wired into the post-signup flow**

As a result, new users get a basic setup instead of the deep business intelligence that was designed to power smart proposals from day one.

---

## Goal

After this work, a new user who signs up and completes onboarding will have their `org_brain` table populated with rich, intelligent entries derived from:

- Their **website content** (scraped silently behind the scenes), OR
- Their **LinkedIn About section** (pasted manually), OR
- Their **own description** of their business (conversational fallback)

The user never sees the magic happening. They chat with Boots, confirm a summary, and when they generate their first proposal — it sounds like them.

---

## Non-Goals

- No LinkedIn scraping (LinkedIn blocks non-browser clients; users paste text instead)
- No real-time scrape progress shown to user (invisible behind-the-scenes)
- No retry UI if scrape fails (conversational enrichment is the silent fallback)
- No changes to the landing page SalesChat or demo orchestration
- No new dependencies or packages

---

## Architecture

### What Exists Today (Built, Not Wired)

| Component | File | Status |
|---|---|---|
| Website scraper proxy | `app/api/brain/onboard/route.ts` | Working (SSRF protected, env vars guarded) |
| Python brain service | `boots-brain/main.py` | Working (Jina Reader + Claude Haiku extraction) |
| Scraper UI component | `components/MagicOnboarding.tsx` | Built but **orphaned** (never imported) |
| AI enrichment API | `app/api/brain/enrich/route.ts` | Working (generates rich descriptions from basic profile) |
| Onboarding chat | `components/BootsChatPanel.tsx` | Working but **incomplete** (no website/LinkedIn/manual step) |
| Onboarding page | `app/onboarding/page.tsx` | Working but **never calls brain/onboard** |
| Onboarding system prompt | `lib/boots-system-prompt.ts` | Working but **missing intelligence source step** |

### What Needs to Change

The onboarding conversation gains a new step (intelligence source), the onboarding page gains a fire-and-forget scrape call, and the enrichment API accepts additional context from LinkedIn/manual descriptions.

```
User Flow:
  Signup → /onboarding → Boots chat asks questions →
    → NEW: "What's the best way for me to learn about you?"
    → [Website URL | Paste LinkedIn | Tell me yourself]
    → Continue collecting services, tone, differentiator, pricing →
    → Summary card → User confirms →
    → BEHIND THE SCENES:
       1. Save branding (existing)
       2. /api/brain/enrich with profile + additionalContext (AWAIT ~5-10s)
       3. If websiteUrl: fire-and-forget /api/brain/onboard (DON'T AWAIT ~30s)
    → Redirect to dashboard
    → Website scrape writes deep entries to org_brain in background
```

---

## Intelligence Source Options

| Option | Card Label | What Happens | Depth |
|---|---|---|---|
| Website URL | "My website URL" | User drops link → stored → silent scrape after confirmation | Deepest — actual website copy, services, tone |
| LinkedIn paste | "Paste my LinkedIn" | User pastes About section → fed into enrichment as additionalContext | Medium — professional summary |
| Manual | "I'll tell you myself" | Boots asks "tell me about your business in your own words" → fed into enrichment | Baseline — always works |

**Why not scrape LinkedIn?** Jina Reader sends raw HTTP requests. LinkedIn requires JS rendering + auth cookies. Every attempt returns 403. Users paste their text directly instead — no TOS issues, always works.

---

## Conversation Flow

```
STEP 1 (greeting):
  "Hey {name}! I'm Boots, your AI proposal assistant. Let's get your system
   dialed in so your proposals sound like YOU from day one. What's your
   company or business name?"

STEP 2 (industry):
  "Great name! What industry are you in?" [industry cards]

STEP 3 (location):
  "Where are you based? City and state is perfect."

STEP 4 (intelligence source — NEW):
  "I want to learn everything about your business so I can write proposals
   in your voice. What's the best way for me to learn about you?"
  [cards: "My website URL" | "Paste my LinkedIn" | "I'll tell you myself"]

  → "My website URL": "Drop the link!"
    User enters URL → stored in extracted as websiteUrl → continue

  → "Paste my LinkedIn": "Paste your LinkedIn About section or summary
    and I'll extract what I need."
    User pastes text → stored in extracted as linkedInText → continue

  → "I'll tell you myself": "Love it — tell me about your business in
    your own words. What do you do and who do you do it for?"
    User describes business → stored as manualDescription → continue

STEP 5 (services):
  "What services do you offer? List your main ones."
  (May abbreviate if well-captured from URL/LinkedIn/manual)

STEP 6 (tone):
  "How would you describe your communication style with clients?"
  [tone cards]

STEP 7 (differentiator):
  "What sets you apart from competitors? Your secret sauce."

STEP 8 (pricing):
  "Do you want me to know your general pricing?"
  [cards: "Yes, let's set it up" | "Skip for now"]

STEP 9 (summary):
  "Here's your business profile!" [styled summary card]
  → User clicks "Looks good!" or "Let me edit"

STEP 10 (complete):
  "You're all set! Boots is setting up your system now..."
  → action:complete → fires behind-the-scenes magic → redirect to dashboard
```

---

## Security & Legal

| Concern | Mitigation |
|---|---|
| SSRF attacks via user-provided URL | Multi-layer protection already in place: URL format validation, private IP blocking, DNS rebinding defense, octal/hex notation detection |
| Scraping without consent | User explicitly provides their own URL — clear consent |
| Crawling beyond provided URL | Only the single URL is scraped, no link following or crawling |
| LinkedIn TOS | No scraping — users paste text manually |
| Data isolation | All org_brain entries are RLS-isolated per organization |
| Missing env vars | `requireEnv()` throws immediately if `BOOTS_BRAIN_URL` or `BRAIN_API_SECRET` are unset (fixed today, commit 0bc0e96) |

---

## Implementation Steps

### Step 1: Update onboarding system prompt

**File:** `lib/boots-system-prompt.ts` (lines 208-331)

- Insert STEP 4 (intelligence source) between location and services
- Add cards: "My website URL" | "Paste my LinkedIn" | "I'll tell you myself"
- Handle each path (URL input, LinkedIn paste, manual description)
- Add `websiteUrl`, `linkedInText`, `manualDescription` to `<extracted>` JSON schema
- Smart skip: abbreviate services step if enough detail captured from source
- Renumber remaining steps (5-10)

### Step 2: Add intelligence fields to BusinessProfile

**File:** `components/BootsChatPanel.tsx`

- Add `websiteUrl?: string`, `linkedInText?: string`, `manualDescription?: string` to `BusinessProfile` interface (line 38-46)
- Update `mergeOnboardingExtracted` (line 165) to capture these three fields
- Fields flow through `onOnboardingComplete` callback

### Step 3: Trigger silent website scrape + enhanced enrichment

**File:** `app/onboarding/page.tsx`

In `handleOnboardingComplete` (line 208):

```typescript
// 1. Save branding (existing)
await fetch('/api/org', { ... });

// 2. Fire-and-forget website scrape if URL provided
if (profile.websiteUrl) {
  fetch('/api/brain/onboard', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url: profile.websiteUrl }),
  }).catch(() => {
    // Silent failure — enrichment is the fallback
  });
}

// 3. Enrichment with additional context
const enrichBody = {
  ...profile,
  additionalContext: profile.linkedInText || profile.manualDescription || undefined,
};
const enrichRes = await fetch('/api/brain/enrich', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(enrichBody),
});

// 4. Fallback thin entries if enrichment failed (existing logic)
// 5. Cookie + redirect (existing)
```

### Step 4: Enhance enrichment API to accept additional context

**File:** `app/api/brain/enrich/route.ts`

- Accept optional `additionalContext` (string) in request body
- Append to `buildEnrichmentPrompt` as supplementary context section
- Truncate if excessively long (prevent token overflow)
- No validation change (field is optional, backward compatible)

### Step 5: Verify and fix summary card confirmation flow

**Files:** `components/BootsChatPanel.tsx` + `app/api/chat/route.ts` + `lib/boots-system-prompt.ts`

- Test `<summary>` tag parsing and styled card rendering
- Test "Looks good!" → `<extracted>{"action":"complete"}</extracted>`
- Test "Let me edit" → re-emits updated `<summary>` tag
- Debug and fix any issues found

### Step 6: Ensure brain service writes categorized entries

**File:** `boots-brain/main.py`

- Check if `_run_magic_onboarding_sync` writes categorized entries or just one `company_profile` blob
- If only one blob: split into `service`, `voice`, `company_profile` entries to match enrichment output

---

## Files to Modify

| File | Change | Est. Lines |
|---|---|---|
| `lib/boots-system-prompt.ts` | Add intelligence source step, update extracted schema | ~40 |
| `components/BootsChatPanel.tsx` | Add websiteUrl/linkedInText/manualDescription to BusinessProfile | ~10 |
| `app/onboarding/page.tsx` | Fire-and-forget scrape, pass additionalContext to enrich | ~15 |
| `app/api/brain/enrich/route.ts` | Accept and use additionalContext in prompt | ~10 |
| `boots-brain/main.py` | Split scraped profile into categorized entries (if needed) | ~20 |

---

## Test Plan

All tests must pass the CI gate: `npm run lint && npm run typecheck && npm test && npm run build`

### Unit Tests — Onboarding Page

**File:** `__tests__/unit/pages/onboarding.test.tsx` (extend existing 7 tests)

| ID | Test Case | What It Verifies |
|---|---|---|
| TC-ONB-08 | completing onboarding with websiteUrl fires `/api/brain/onboard` | fetch called with POST + URL body |
| TC-ONB-09 | completing onboarding without websiteUrl does NOT call `/api/brain/onboard` | fetch NOT called for brain/onboard |
| TC-ONB-10 | website scrape failure does not block redirect | mockFetch rejects for brain/onboard, router.push still called |
| TC-ONB-11 | additionalContext passed to `/api/brain/enrich` when linkedInText exists | enrich fetch body includes additionalContext |
| TC-ONB-12 | additionalContext passed from manualDescription when present | same for manualDescription |
| TC-ONB-13 | enrichment and scrape run in parallel, not sequentially | both fetches initiated before either resolves |

### Unit Tests — Brain Enrich API

**File:** `__tests__/unit/api/brain-enrich.test.ts` (extend existing 24 tests)

| ID | Test Case | What It Verifies |
|---|---|---|
| TC-ENR-25 | additionalContext included in Claude prompt when provided | mockCreate prompt contains LinkedIn text |
| TC-ENR-26 | enrichment works without additionalContext (backward compatible) | validBody without additionalContext returns 201 |
| TC-ENR-27 | additionalContext with empty string is ignored | prompt does NOT include empty section |
| TC-ENR-28 | additionalContext with very long text is truncated | prompt capped to prevent token overflow |

### Unit Tests — System Prompt (NEW)

**File:** `__tests__/unit/lib/boots-system-prompt.test.ts`

| ID | Test Case | What It Verifies |
|---|---|---|
| TC-SYS-01 | onboarding prompt includes intelligence source step | output contains "website" or "LinkedIn" cards |
| TC-SYS-02 | onboarding prompt includes websiteUrl in extracted schema | prompt contains `"websiteUrl"` |
| TC-SYS-03 | onboarding prompt includes linkedInText in extracted schema | prompt contains `"linkedInText"` |
| TC-SYS-04 | onboarding prompt includes manualDescription in extracted schema | prompt contains `"manualDescription"` |
| TC-SYS-05 | onboarding prompt includes summary step with `<summary>` tag | prompt contains `<summary>` instructions |
| TC-SYS-06 | onboarding prompt includes complete action instructions | prompt contains `"action":"complete"` |
| TC-SYS-07 | builder prompt unaffected by onboarding changes | builder mode output has no intelligence source step |
| TC-SYS-08 | support prompt unaffected by onboarding changes | support mode output has no intelligence source step |

### Unit Tests — BootsChatPanel (NEW)

**File:** `__tests__/unit/components/boots-chat-panel.test.tsx`

| ID | Test Case | What It Verifies |
|---|---|---|
| TC-BCP-01 | BusinessProfile type includes websiteUrl field | TypeScript compile — assign websiteUrl |
| TC-BCP-02 | BusinessProfile type includes linkedInText field | TypeScript compile — assign linkedInText |
| TC-BCP-03 | BusinessProfile type includes manualDescription field | TypeScript compile — assign manualDescription |
| TC-BCP-04 | onOnboardingComplete callback receives websiteUrl | simulate extracted with websiteUrl, verify callback |
| TC-BCP-05 | onOnboardingComplete callback receives linkedInText | simulate extracted with linkedInText, verify callback |

### Unit Tests — Brain Onboard SSRF

**File:** `__tests__/unit/api/brain-onboard-ssrf.test.ts` (extend existing 8 tests)

| ID | Test Case | What It Verifies |
|---|---|---|
| TC-SSRF-09 | LinkedIn URLs pass SSRF check (not internal network) | `https://linkedin.com/company/acme` is allowed through |

### E2E Smoke Tests

**File:** `e2e/smoke/13-onboarding-chat.spec.ts` (extend existing tests)

| ID | Test Case | What It Verifies |
|---|---|---|
| TC-E2E-ONB-10 | intelligence source cards appear during onboarding | card grid with "website" / "LinkedIn" text visible |
| TC-E2E-ONB-11 | chat API handles onboarding with URL context without 500 | POST `/api/chat` with URL in messages, status < 500 |
| TC-E2E-ONB-12 | enrich API accepts additionalContext without error | POST `/api/brain/enrich` with additionalContext, status < 500 |

### Test Summary

| Test File | New/Extended | Count |
|---|---|---|
| `__tests__/unit/pages/onboarding.test.tsx` | Extended | +6 |
| `__tests__/unit/api/brain-enrich.test.ts` | Extended | +4 |
| `__tests__/unit/lib/boots-system-prompt.test.ts` | **New** | +8 |
| `__tests__/unit/components/boots-chat-panel.test.tsx` | **New** | +5 |
| `__tests__/unit/api/brain-onboard-ssrf.test.ts` | Extended | +1 |
| `e2e/smoke/13-onboarding-chat.spec.ts` | Extended | +3 |
| **Total** | | **+27** |

---

## Gate Checklist

```bash
npm run lint          # ESLint --max-warnings=0
npm run typecheck     # tsc --noEmit (strict mode)
npm test              # Vitest — all unit/component tests (existing + 27 new)
npm run build         # Next.js production build
```

Post-deploy:
```bash
npm run test:e2e      # Playwright smoke tests against production
```

---

## Manual Verification

1. Sign up as new user → onboarding asks for intelligence source naturally
2. Provide website URL → complete → dashboard → check `org_brain` has enriched + scraped entries
3. Choose "Paste my LinkedIn" → paste text → complete → check enrichment used LinkedIn context
4. Choose "I'll tell you myself" → describe business → check enrichment used description
5. Skip intelligence source → basic conversation → check baseline enrichment works
6. Provide broken URL (expired cert) → complete → enrichment saves, scrape fails silently
7. Summary card renders correctly, edit flow works, confirmation triggers complete
8. Generate proposal after onboarding → brain context is rich and in the business's voice

---

## Rollback Plan

If this breaks onboarding:
1. Revert the system prompt changes (restores original conversation flow)
2. The existing onboarding flow still works as the baseline
3. No database migrations needed — all changes are application-level
4. Fire-and-forget scrape can be disabled by removing the fetch call in `onboarding/page.tsx`

---

## Open Questions

None — ready for implementation after Damara's review.
