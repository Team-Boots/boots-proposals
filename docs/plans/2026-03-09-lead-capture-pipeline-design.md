# Lead Capture Pipeline — Design Document

**Date:** 2026-03-09
**Author:** Damara + Claude
**Status:** Draft — awaiting approval

## Problem

Visitors chat with Boots on the landing page, share their website, get insights — then disappear. The extracted business profile dies in `localStorage`. There is no lead capture, no notification, no way to follow up. Marketing and sales infrastructure is the #1 blocker to growth.

## Goal

Turn the landing page SalesChat into a lead capture funnel that:
1. Captures visitor contact info (name, email) during the chat conversation
2. Persists leads into the existing `clients` table (`status = 'lead'`)
3. Stores rich company intelligence in `prospect_intelligence`
4. Sends a real follow-up email with insights + consult link (via Resend)
5. Makes leads visible in the portal dashboard at `/clients`
6. Offers a "Book a Consult" CTA linking to Google Calendar
7. Requires zero changes to existing database schema, RLS policies, or auth flow

## Architecture Decision: Why Not a Separate System

The proposal system already has:
- `clients` table with `status = 'lead'` CHECK constraint
- `prospect_intelligence` table with JSONB profile storage
- `/api/public/scan-website` endpoint (public, rate-limited, SSRF-protected)
- SalesChat component that already extracts business profiles
- Analytics dashboard that already tracks engagement
- `/generate` page that already does deep website research

Building a bridge to boots-command-center would add complexity (two Supabase projects, webhooks, two deploys). Instead, we use what exists.

**boots-command-center remains a separate tool** — for Reddit scraping, multi-channel outreach, campaign management. It's a future Pro tier upsell, not part of this pipeline.

## Security Model: Service Role Usage

The `clients` table requires `org_id NOT NULL` and RLS enforces `active_org_id() + has_role('member')`. Unauthenticated visitors cannot write to it directly.

**Solution:** Use `supabaseAdmin()` (service role) in a new server-side API route.

**Why this is safe:**
- The service role key is a server-side environment variable only
- Never exposed to the browser (not `NEXT_PUBLIC_*`)
- The API route controls exactly what gets written — callers cannot choose table, org, or fields
- This is the same pattern already used in production by:
  - `POST /api/track` (page view tracking)
  - `POST /api/public/waitlist` (waitlist signups)
  - `POST /api/public/chat` (sales chat)
- The route validates all input (email format, URL format, rate limiting)
- The caller can only trigger a narrow, predefined insert into one org

**What we are NOT doing:**
- No new RLS policies allowing unauthenticated writes
- No `NEXT_PUBLIC_*` exposure of any keys
- No caller-controlled org_id or table selection

## Lead Capture Flow

### Chat Conversation (5 exchanges)

Every promise in this flow is backed by a real action. No fake sketches, no phantom emails.

```
Exchange 1 — Boots: "What does your business do? Drop your website and I'll take a look."
             User: "landscapingpros.com"
             → triggers /api/public/scan-website
             → extracts: companyName, industry, services, location

Exchange 2 — Boots shares REAL insights from the scan — not a fake proposal sketch.
             "Jake's Landscaping — you're doing residential and commercial in Naperville.
              Your site has strong service pages but no case studies or pricing tiers.
              A proposal with before/after galleries and tiered packages would help
              homeowners say yes faster. What's your name?"
             User: "Jake Miller"

Exchange 3 — Boots: "Jake, I can send you a breakdown of what a proposal system
             would look like for LandscapingPros. Best email?"
             User: "jake@landscapingpros.com"
             → POST /api/public/leads (name, email, website, profile)
             → Lead persisted to clients table + prospect_intelligence
             → Resend fires REAL follow-up email:
               From: boots@agentboots.ai
               Subject: "Ideas for LandscapingPros"
               Body: Key scan insights + Book a Consult link + Start Free link

Exchange 4 — Boots: "Sent! Check your inbox. You can also book a free
             consult or start building right now."
             → Show dual CTA:
               - "Book a Free Consult" → Google Calendar redirect
               - "Start Free — Build Your First Proposal" → /signup

Exchange 5 — Buffer if user continues chatting
             → Hard cap, show CTAs again
```

**Key design decisions:**
- Every promise is real: scan insights are from actual data, email actually sends
- Capture happens at exchange 3 (after name + email collected)
- Phone is NOT requested — reduces friction, email is enough for follow-up
- The chat feels like a conversation, not a form
- Profile extraction happens at exchange 1 (website scan)
- Lead is saved AND emailed server-side before showing CTAs

### Data Flow

```
Browser (SalesChat)
  ├── Exchange 1: POST /api/public/scan-website → BusinessProfile
  ├── Exchange 3: POST /api/public/leads
  │     ├── Input: { name, email, website_url, profile }
  │     ├── Validation: email format, rate limit, URL format
  │     ├── supabaseAdmin().from('clients').insert({
  │     │     org_id: BOOTS_LEAD_ORG_ID,  // server-side env var
  │     │     name, email, website_url,
  │     │     service_category: profile.industry,
  │     │     status: 'lead',
  │     │     notes: `Source: landing page chat | ${profile.companyName}`
  │     │   })
  │     ├── supabaseAdmin().from('prospect_intelligence').upsert({
  │     │     org_id: BOOTS_LEAD_ORG_ID,
  │     │     prospect_name: profile.companyName,
  │     │     website_url,
  │     │     profile: { ...extractedProfile, contact: { name, email } }
  │     │   })
  │     ├── resend.emails.send({
  │     │     from: 'Boots <boots@agentboots.ai>',
  │     │     to: email,
  │     │     subject: `Ideas for ${profile.companyName}`,
  │     │     html: leadFollowUpTemplate(name, profile, calendarLink)
  │     │   })
  │     └── Response: { success: true, lead_id }
  └── Exchange 4: Show CTAs
        ├── "Book a Consult" → https://calendar.app.google/PfTBMouEBSmeRJLP9
        └── "Start Free" → /signup?lead_id={lead_id}
```

### Org ID Strategy

All leads flow into Damara's org (`BOOTS_LEAD_ORG_ID` env var). This:
- Keeps leads visible in the portal at `/clients` (filtered by status = 'lead')
- Leverages existing RLS — only Damara's org members see the leads
- Requires no schema changes
- If a lead signs up later, their data can be migrated to their own org

## Changes Required

### New Files

1. **`POST /api/public/leads/route.ts`** — Lead capture endpoint
   - Validates: email (regex), name (non-empty), website_url (optional URL format)
   - Rate limit: `RATE_LIMITS.salesChat` (10/min per IP)
   - Deduplicates: upsert by email within the leads org (update if exists)
   - Writes to: `clients` (status='lead') + `prospect_intelligence` (profile JSONB)
   - Sends follow-up email via Resend with scan insights + consult link
   - Returns: `{ success, lead_id }`

2. **`lib/lead-email-template.ts`** — HTML email template for lead follow-up
   - Personalized with lead name and company insights from scan
   - Includes: Book a Consult (Google Calendar link) + Start Free (signup link)
   - Clean, on-brand design (navy/gold, matches landing page)

### New Dependency

3. **`resend`** — npm package for sending transactional emails
   - Already used in boots-command-center, proven working
   - Same Resend account, new domain: `agentboots.ai` (DNS verification in progress)

### Modified Files

4. **`components/landing/SalesChat.tsx`** — Add lead capture to chat flow
   - Increase `MAX_USER_EXCHANGES` from 3 to 5
   - Track extracted profile in component state (already partially done via localStorage)
   - After collecting name + email, POST to `/api/public/leads`
   - Show dual CTA after lead capture: Book Consult + Start Free
   - Add Google Calendar redirect link

5. **`lib/boots-system-prompt.ts`** — Update sales chat AI prompt
   - Guide the AI to ask for name, then email, naturally within conversation
   - Don't ask for phone (reduces friction)
   - After lead info collected, confirm email was sent (it really was)
   - Pivot to value insight + CTAs

### Environment Variables (Vercel, server-side only)

6. **`BOOTS_LEAD_ORG_ID`** — Damara's org UUID
7. **`RESEND_API_KEY`** — Resend API key for sending lead follow-up emails

### No Changes To

- Database schema (clients table, prospect_intelligence table)
- RLS policies
- Middleware / auth flow
- Existing API routes
- Client-side Supabase usage
- Build configuration

## Email Follow-Up (Resend Integration)

### How It Works

Resend is already configured as Supabase's SMTP provider for auth emails (signup confirmation, password reset). This design adds Resend as a **direct API integration** for sending custom transactional emails from the leads endpoint.

- **Domain:** `agentboots.ai` (DNS verification in progress as of 2026-03-09)
- **From address:** `boots@agentboots.ai` (or `Boots <boots@agentboots.ai>`)
- **Package:** `resend` npm package (same as boots-command-center)
- **API key:** `RESEND_API_KEY` env var (Vercel, server-side only)

### Email Content

The follow-up email is personalized with real data from the website scan:

```
Subject: Ideas for [CompanyName]

Hi [Name],

Thanks for chatting with Boots! Here's what I noticed about [CompanyName]:

- You're in [industry] offering [services]
- [1-2 specific insights from the scan, e.g. "no case studies on your site",
  "strong service pages but no pricing visibility"]
- Businesses like yours close more deals with professional,
  branded proposals that clients can review on any device.

Ready to see how it works?

[Book a Free Consult →]  (Google Calendar link)
[Start Free →]           (signup link)

— Boots
```

### Failure Handling

If Resend fails (DNS not verified yet, rate limit, API error):
- Lead is still saved to database (capture is the priority)
- Email failure is logged but does NOT block the response
- SalesChat shows CTAs regardless of email success
- No error shown to the visitor

## Portal Visibility

Leads appear automatically in the existing portal:
- **`/clients`** — leads show up with `status = 'lead'` badge
- **Filter by status** — if not already available, add a status filter dropdown
- **Prospect intelligence** — clicking a lead client shows their extracted profile

### Future: Lead-Specific Dashboard

Not in scope now, but later:
- `/clients?status=lead` dedicated view
- Lead scoring (based on company size, industry, engagement)
- Admin notification when new lead arrives
- Auto-enrich via `/generate` (deep website research)
- Conversion tracking: lead → signup → paying customer

## Book a Consult

Simple redirect for now:
- CTA button in SalesChat after lead capture
- Links to: `https://calendar.app.google/PfTBMouEBSmeRJLP9`
- No integration needed — Google Calendar handles scheduling
- Future: embed Cal.com or Calendly widget, track bookings in CRM

## Risk Mitigation

| Risk | Likelihood | Impact | Mitigation |
|------|-----------|--------|------------|
| Spam lead creation | Medium | Low | Rate limit 10/min/IP, email validation, optional hCaptcha later |
| Service role key exposure | Very Low | Critical | Server-side only, same pattern as 3 existing endpoints |
| Client table pollution | Low | Low | `status='lead'` separates from real clients; easy to filter/archive |
| Landing page chat regression | Low | Medium | Only changing exchange limit + adding one fetch call |
| Cost (Claude API for scans) | Low | Low | Website scan already exists; no new API calls added |
| Resend email failure | Low | Low | Email is fire-and-forget; lead capture succeeds regardless |
| Resend DNS not verified | Temporary | Low | Email silently fails; lead still captured; CTAs still shown |
| Lead data privacy (GDPR) | Medium | Medium | Add retention policy later; leads can request deletion |

## Success Criteria

1. A visitor can chat with Boots, share their website, provide name + email
2. That lead appears in `/clients` with status = 'lead' within seconds
3. Prospect intelligence shows extracted company profile
4. Visitor receives a REAL follow-up email with insights and consult link
5. Visitor sees "Book a Consult" CTA linking to Google Calendar
6. If Resend DNS isn't verified yet, everything still works (email just doesn't send)
7. Zero disruption to existing proposal/contract/report workflows
8. No changes to database schema or RLS policies

## Implementation & QA — Agent Team

This feature ships through the standard agent workflow:

### Ace (Lead Engineer)
- Implements all code changes: leads API route, email template, SalesChat modifications, system prompt update
- Opens session with: what we're building, why, what could break, smoke test plan
- Coordinates Jerry and Tom after each implementation chunk

### Jerry (Test Writer)
- **`POST /api/public/leads`** — Unit tests covering:
  - Valid lead creation (happy path: name + email + profile → 200 + lead in DB)
  - Email validation (reject malformed emails)
  - Rate limiting (11th request in 1 minute → 429)
  - Deduplication (same email twice → upsert, not duplicate)
  - Missing required fields → 400
  - Resend failure doesn't block lead capture (mock Resend to throw, verify lead still saved)
- **`lib/lead-email-template.ts`** — Snapshot test for email HTML output
- **`SalesChat.tsx`** — Integration tests:
  - Chat flow reaches exchange 3 and triggers lead capture POST
  - CTAs render after lead capture (Book Consult + Start Free)
  - Chat caps at 5 exchanges with CTA re-display

### Tom (QA Runner)
- Runs full suite: `npm run lint && npm run typecheck && npm test && npm run build`
- Smoke tests:
  - Landing page loads, chat opens, website scan works (no regression)
  - `/clients` page shows leads with status badge
  - Public proposal/contract/report URLs still work (`/p/`, `/c/`, `/r/`)
  - Existing auth flow unaffected (signup, login, dashboard)
- Deployment target check: Vercel only (no Fly.io or Supabase migration changes)

### Security Reviewer
- Reviews the leads API route for: input validation, rate limiting, service role key isolation
- Confirms no `NEXT_PUBLIC_*` exposure of secrets
- Validates that callers cannot manipulate org_id, table, or fields

## Future Upsell Path (boots-command-center → Pro Tier)

This pipeline captures leads into the proposal system for Damara's use now. Later:
- Pro tier ($79/mo) includes CRM features from boots-command-center
- Lead scraping (Reddit, Twitter), multi-channel outreach, campaign management
- Transitions from Damara-only tool to customer-facing feature
- Data model: each org gets their own leads pipeline (already works via org_id)
