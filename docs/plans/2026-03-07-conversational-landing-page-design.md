# Conversational Landing Page — Design Document

> **Date:** 2026-03-07
> **Status:** Approved
> **Author:** Ace (Lead Engineer) + Damara (Founder)
> **Branch:** TBD (will be created during implementation)

---

## Vision

Replace the static marketing landing page with a split-screen conversational experience. Visitors don't read about Boots — they talk to Boots. The conversation IS the landing page.

No competitor does this. The landing page itself becomes the product demo.

---

## Core Concept

**Split-screen command center:**
- **Left panel (white):** AI orchestration demo running in real-time — agents working with color-coded output
- **Right panel (navy):** Boots chat — conversational sales flow, no auth required

Boots leads the conversation, triggers demos on the left panel, answers every question about the product, and closes with a magic onboarding experience that pre-loads the visitor's business profile before they even sign up.

---

## Layout

### Desktop (lg+)

50/50 split screen, full viewport height.

**Left panel — "The Show"**
- White background
- Orchestration demo runs automatically, triggered by Boots from the chat
- Agents color-coded: Researcher (blue #60A5FA), Strategist (purple #A78BFA), Writer (green #34D399), Reviewer (gold #F7B844)
- Rotates through demo sequences: magic onboarding, proposal generation, enterprise controls
- Boots logo + "Boots On The Ground AI" branding at top

**Right panel — "The Conversation"**
- Navy background
- Boots avatar greets immediately on page load
- Full chat interface (input, message bubbles, cards)
- Conversational sales flow — no static copy

### Mobile

- Full-screen chat (right panel) as default view
- "Watch the magic" tab/toggle swaps to demo view (left panel)
- Desktop-first — wave 1 audience is primarily desktop users

---

## Chat Flow — New "sales" Mode

### No authentication required

Public endpoint at `/api/public/chat`. Rate-limited aggressively. Uses product knowledge base + sales-specific system prompt. No data writes to database (pre-signup data stored in localStorage).

### Conversation Flow

1. **Greeting**
   Boots avatar appears with: "Hey, I'm Boots. I help small businesses create proposals, contracts, and client intelligence in seconds. Want to see something cool?"

2. **Magic Onboarding Demo**
   "Paste your website URL."
   - Boots reads their site (public-facing parse, similar to existing readme extraction)
   - Left panel shows extraction happening in real-time (agents scanning)
   - Results displayed: services extracted, tone identified, differentiators found
   - "I just learned your business in 30 seconds. No forms. No setup guides."

3. **Magic Proposal Demo**
   "Now give me some quick notes about a project — a few sentences is all I need."
   - Left panel shows 4-agent pipeline running (Researcher → Strategist → Writer → Reviewer)
   - Boots shows a preview snippet of what the proposal would look like
   - Uses their extracted business context to personalize it

4. **Emotional Intelligence**
   Boots uses the extracted context to personalize the conversation:
   "I noticed you're a [industry] firm that emphasizes [differentiator]. That's exactly the kind of nuance I build into every proposal."

5. **Closer**
   "Sign up and everything I just learned is already saved. You're sending real proposals in 60 seconds."
   - Routes to signup
   - Pre-loaded profile data hydrated from localStorage into onboarding flow
   - Visitor skips the onboarding steps Boots already completed

### Conversational Handling

Boots answers any question without leaving the chat:
- "What does it cost?" → Styled pricing card in chat
- "How is this different from PandaDoc?" → Competitive positioning from brand strategy
- "Who built this?" → Founder credibility story (McDonald's, 25 years, enterprise background)
- "Is my data safe?" → Enterprise security features (RLS, audit logs, kill switch, roles)
- "Can I see a demo?" → Triggers orchestration demo on left panel

---

## Left Panel Demo Sequences

Three sequences Boots can trigger contextually:

### 1. Onboarding Extraction
```
[Researcher] Scanning website...
[Researcher] Found 4 services
[Researcher] Analyzing tone of voice...
[Strategist] Mapping service categories...
[Strategist] Identifying differentiators...
[Writer] Composing business profile...
[Reviewer] Profile verified.
✓ Business profile ready — 28 seconds
```

### 2. Proposal Generation
```
[Researcher] Analyzing client background...
[Researcher] Pulling industry benchmarks...
[Researcher] Context gathered.
[Strategist] Mapping value propositions...
[Strategist] Pricing model selected.
[Writer] Drafting executive summary...
[Writer] Writing scope of work...
[Writer] Building timeline & pricing...
[Writer] First draft complete.
[Reviewer] Checking consistency...
[Reviewer] Polishing language...
[Reviewer] Proposal approved.
✓ Proposal ready — 47 seconds
```

### 3. Enterprise Controls (new)
```
[System] Kill switch check: ✓ Active
[System] Org isolation verified: tenant_abc
[System] Role check: owner → full access
[Audit] Proposal generation logged
[Audit] Token usage recorded: 2,847 tokens
[Audit] Cost tracked: $0.12
[System] All governance checks passed
✓ Enterprise-grade controls active
```

---

## Below the Fold

One minimal static section for SEO and non-chatters:

- **Founder one-liner:** "Built by someone who's done it at scale. Priced for someone who hasn't."
- **4 stats:** 60s per proposal | $26K recovered yearly | 10hrs saved per week | $29/mo
- **Pricing preview:** Free + Starter cards (link to /pricing)
- **Final CTA:** "Start Free — No Credit Card"

---

## Technical Architecture

### New Files
- `app/(public)/page.tsx` — Complete rewrite (split-screen layout)
- `components/landing/SalesChat.tsx` — Sales-mode chat panel (wraps BootsChatPanel patterns)
- `components/landing/DemoOrchestrator.tsx` — Enhanced orchestration with multiple sequences
- `app/api/public/chat/route.ts` — Public chat endpoint (no auth)
- `lib/sales-system-prompt.ts` — Sales mode system prompt + product knowledge

### Modified Files
- `components/landing/LandingDemoOrchestration.tsx` — Extend with new demo sequences or replace with DemoOrchestrator
- `lib/boots-knowledge.ts` — May need sales-specific additions
- `middleware.ts` — Ensure `/api/public/chat` is whitelisted

### Reused Components
- `BootsChatCards.tsx` — Interactive card selections
- `BootsAvatarMark` from `BootsLogo.tsx` — Boots identity in chat
- `ScrollReveal.tsx` — For below-fold static section

### Preserved Components (not deleted)
- `CompetitorComparison.tsx` — May be useful elsewhere, keep in codebase
- `NumberedSection.tsx` — Used by other potential pages

### Public Chat API (`/api/public/chat`)
- No `requireSession()` — public access
- Aggressive rate limiting (10 requests/60s per IP)
- Uses Claude with sales system prompt + product knowledge base
- Accepts: `{ messages, context: { mode: 'sales' }, visitorId }`
- Returns: `{ message, cards?, demoTrigger?, extracted? }`
- `demoTrigger` field tells the left panel which sequence to play
- No database writes — all pre-signup data stays client-side (localStorage)

### Pre-Signup Data Flow
1. Boots extracts business profile from visitor's website URL
2. Data stored in `localStorage` under `boots_presignup_profile`
3. On signup completion, onboarding page checks localStorage
4. If profile exists, onboarding is pre-filled / skipped
5. localStorage cleared after successful hydration

### Website Scanning (Public)
- Reuse existing parse-readme logic but as a public endpoint or inline call
- Only reads publicly accessible URLs (no auth needed)
- Returns: services, tone, differentiators
- Rate limited separately from chat

---

## Brand Alignment

From the Brand Repositioning Strategy:

| Strategy Element | How It's Implemented |
|---|---|
| "Enterprise-grade AI. Small business price." | Boots tells this story conversationally |
| Founder credibility (McDonald's, 25 years) | Boots shares when asked "who built this?" |
| 4 platform capabilities | Boots demonstrates them live |
| "Why Boots Is Different" messaging | Boots answers with data isolation, AI control, audit trail, roles |
| Competitor positioning | Boots answers "how are you different?" with specific comparisons |
| Emotional intelligence | Boots uses extracted business context to personalize the entire conversation |
| Enterprise → SMB translation | All governance features explained in plain language by Boots |

---

## What Gets Removed from Landing Page

- Static hero with "Proposals in 60 seconds" headline
- Numbered sections (01 Orchestration, 02 Zero Setup, 03 Speed, 04 Your Business)
- Social proof section (Boots handles conversationally)
- Competitor comparison bars (Boots answers directly)
- "Watch it work" / "Start Free" dual CTA hero buttons
- "$26K on the table" pill badge

---

## Success Criteria

1. Visitor lands → Boots greets within 1 second
2. Visitor can paste URL → sees extracted business profile in <30s
3. Visitor can ask any product question → gets answer without leaving chat
4. Pre-signup profile data persists through signup flow
5. Left panel demos trigger contextually from chat conversation
6. Mobile users get full chat experience with demo toggle
7. Page loads fast — no heavy dependencies, chat streams responses
8. Public chat endpoint is rate-limited and cannot be abused

---

## Excluded from v1

- Voice/audio interaction
- Video demos
- Live human handoff from chat
- A/B testing framework
- Analytics on chat engagement (add post-launch)
- `/enterprise` separate route (post-pilot per brand strategy)
