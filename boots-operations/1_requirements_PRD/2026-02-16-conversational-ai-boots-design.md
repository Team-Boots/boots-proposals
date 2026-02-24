# Conversational AI Builder — Boots Character Design

**Date:** 2026-02-16
**Status:** Approved
**Author:** Claude + Human collaboration

## Overview

Replace the current wizard/upload/paste-notes hero with a conversational AI experience powered by "Boots" — the friendly AI builder dog mascot. Boots is a persistent chat assistant that serves two roles:

1. **Builder mode** — Conversationally gathers project info and generates proposals/contracts via the existing job queue
2. **Support mode** — Answers product questions, diagnoses issues, and escalates to human support when needed

This is the differentiator: PandaDoc/Proposify are template-first (fill in blanks). Boots is AI-first (tell me what you need, I'll build it). The conversational layer makes document creation feel effortless.

## Design Decisions

| Decision | Choice | Rationale |
|----------|--------|-----------|
| Entry point | Chat replaces wizard | Chat IS the experience. Wizard becomes hidden fallback. |
| Document types | Proposals + Contracts | Reports deferred (less mature, known bugs). |
| Chat style | Hybrid | Accepts freeform dumps AND asks smart follow-ups. Adapts to user style. |
| Preview during chat | Progressive summary card | Shows extracted fields growing in real-time. Full doc generates at end. |
| Availability | Persistent chat bubble | Bottom-right corner on every page. Context-aware mode switching. |
| Knowledge source | System prompt injection | Product knowledge baked into prompt. No extra infra (no RAG/Pinecone). |
| Character | Boots the builder dog | Orange AI hardhat, yellow vest, tool belt, work boots. Friendly builder buddy personality. |

## Architecture

### Zero Breaking Changes

The conversational AI is **purely additive**. Nothing in the existing system gets modified structurally.

```
EXISTING (UNTOUCHED)
├── ProposalEditor ← fetchGenerateProposal() ← Job Queue
├── ContractEditor ← fetchGenerateContract() ← Job Queue
├── Worker (Fly.io) ← Claude Sonnet 4.5
├── Database schema (no new tables)
├── Auth, billing, Stripe
└── All existing API routes

NEW (ADDITIVE)
├── BootsChatBubble (persistent, every page)
├── BootsChatPanel (slide-up chat panel)
├── BootsSummaryCard (growing context during builder mode)
├── /api/chat (new route — lightweight Claude calls)
├── boots-system-prompt.ts (personality + knowledge)
└── boots-knowledge.ts (compiled product info)
```

### Chat API Design

**Endpoint:** `POST /api/chat`

**Request:**
```json
{
  "messages": [
    { "role": "user", "content": "I need a proposal for a bakery website" }
  ],
  "context": {
    "page": "/proposals/new",
    "mode": "builder",
    "documentType": "proposal"
  }
}
```

**Response:**
```json
{
  "message": "A bakery website — love it! Who's the client? If they're already in your system I can pull them up.",
  "extracted": {
    "clientName": null,
    "projectType": "web_app",
    "services": [],
    "budget": null,
    "timeline": null,
    "description": "bakery website"
  },
  "mode": "builder",
  "action": null
}
```

**Key properties:**
- **Stateless** — Full conversation history sent each call (chat context is small)
- **Structured extraction** — Every response includes a JSON sidecar with extracted fields
- **Mode detection** — Infers builder vs support from page context and message content
- **Action triggers** — `"generate"` when ready to build, `"escalate"` for human handoff

### Mode Switching

| Context | Default Mode | Behavior |
|---------|-------------|----------|
| `/proposals/new` | Builder (proposal) | Gathers proposal info, offers generate |
| `/contracts/new` | Builder (contract) | Gathers contract info, offers generate |
| Any other page | Support | Answers questions, diagnoses issues |
| User asks "how do I...?" on any page | Support | Switches to support regardless of page |
| User says "I need a proposal" on any page | Builder | Switches to builder, navigates to creation |

### Chat State

- **Lives in React state** — No database persistence for chat messages
- **Resets on page refresh** — Boots starts fresh (documents are already auto-saved)
- **Summary card** — Client-side render of the `extracted` JSON from the latest response

## Boots Character Spec

### Avatar
- **Image:** `builder3.jpg` from Supabase Storage (already uploaded)
- **URL:** `https://gqqzaphchpedaczatonq.supabase.co/storage/v1/object/public/Images/builder3.jpg`
- **Display:** 48px circular in chat bubble, 64px in chat panel header
- **Style:** 3D Pixar-style construction dog — orange AI hardhat, yellow safety vest, tool belt, work boots

### Personality: Friendly Builder Buddy
- Casual, warm, uses construction metaphors naturally
- "Let's build this proposal!" / "I've got the blueprints ready"
- Encouraging but efficient — doesn't waste time
- Honest about limitations — "I'm not sure about that, let me connect you with the team"
- Never makes up features or capabilities

### Sample Dialogue

**Builder mode — proposal:**
```
Boots: "Hey! I'm Boots. Let's build a proposal together.
        Tell me about the project — or just drop in whatever
        details you have and I'll take it from there."

User:  "I need a proposal for Sarah's bakery, website redesign
        with online ordering, budget around 10k"

Boots: "Great scope! I've got most of what I need:

        Client: Sarah's Bakery
        Project: Web app — website redesign + online ordering
        Budget: ~$10K

        Any timeline in mind, or should I start building?"

User:  "build it"

Boots: "On it! Hammering out your proposal now..."
        → fires fetchGenerateProposal() → editor opens
```

**Support mode:**
```
User:  "How do I publish my proposal?"

Boots: "Easy! Open your proposal, then hit the 'Publish' button
        in the top-right corner. That'll generate a public share
        link you can send to your client. They can view it
        without needing an account."

User:  "The publish button isn't working"

Boots: "Let me help troubleshoot. Are you seeing an error message,
        or does the button just not respond when you click it?

        If this keeps giving you trouble, I can connect you with
        the team — email support@bootsagentai.com or call
        331-758-5224."
```

### Escalation Protocol

When Boots encounters something he can't resolve:
1. Attempt to diagnose (ask 1-2 clarifying questions)
2. If still stuck, offer handoff: "Want me to connect you with the team?"
3. Provide contact info: **support@bootsagentai.com** / **331-758-5224**
4. Offer to summarize the issue: "I can write up what we've discussed so you can share it"

## Knowledge Base (System Prompt)

Boots knows:

### Product Features
- Proposal, contract, and report generation via AI
- Multi-step wizard (legacy) and conversational builder (new)
- PDF/DOCX upload with text extraction
- Public share links (/p/slug, /c/slug, /r/slug)
- Template system (system + org templates)
- Client and service management
- Custom branding (company name, logo, about section, next steps)
- Auto-save with version history

### Pricing Tiers
- **Free:** 3 AI proposals/mo, 10 proposals, 5 contracts, 5 reports, 5 clients, 1 member
- **Starter:** 25 AI/mo, 100 proposals, 50 contracts/reports, 25 clients, 3 members
- **Professional:** Unlimited AI, unlimited docs/clients, 10 members, custom branding
- **Enterprise:** Everything unlimited, unlimited members

### Common Issues & Solutions
- "Save failed" → Refresh and try again, check internet connection
- "Session expired" → Log out and back in
- "Publish not working" → Check if proposal has content in all required sections
- "AI generation stuck" → Check job status, may be processing (30-60s normal)
- Billing questions → Direct to Settings > Billing or escalate to human

### Company Info
- **Company:** Boots On The Ground AI
- **Location:** Aurora, Illinois (Chicagoland)
- **Specialties:** AI solutions for small businesses — conversational AI, workflow automation, RAG systems
- **Support:** support@bootsagentai.com / 331-758-5224
- **Website:** www.bootsagentai.com

## New Files

| File | Purpose |
|------|---------|
| `components/BootsChatBubble.tsx` | Floating Boots avatar button, bottom-right corner |
| `components/BootsChatPanel.tsx` | Slide-up chat panel — message list, input, summary card |
| `components/BootsSummaryCard.tsx` | Growing context card during builder mode |
| `app/api/chat/route.ts` | Chat endpoint — Claude call with Boots system prompt |
| `lib/boots-system-prompt.ts` | Boots personality, modes, extraction instructions |
| `lib/boots-knowledge.ts` | Compiled product knowledge for system prompt |

## Files Modified (Minimal)

| File | Change |
|------|--------|
| `components/ProposalEditor.tsx` | Replace wizard hero with BootsChatPanel integration |
| `components/ContractEditor.tsx` | Same BootsChatPanel integration point |
| `app/layout.tsx` | Add `<BootsChatBubble />` to root layout |

## Files NOT Touched

- Worker (`worker/src/`) — zero changes
- Job queue / generation prompts — zero changes
- Database schema — no new tables or columns
- Auth system — zero changes
- Billing/Stripe — zero changes
- All existing API routes — zero changes

## Success Criteria

1. User can create a proposal through conversation in under 60 seconds
2. User can create a contract through conversation
3. Boots answers common product questions accurately
4. Boots escalates to human support when stuck
5. Existing wizard/upload/paste-notes still work as fallback
6. Zero regressions in existing tests (385 tests continue passing)
