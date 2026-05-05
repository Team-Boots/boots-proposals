# Boots Operations Brain

**Status:** Ready for planning after code workspace is reviewed 
**Branch:** `feat/boots-operations-brain`

---

# Problem:  The boots portal currently feels split between two products:

1. The desktop screen feels like a traditional SaaS dashboard.
2. The “Boots AI Online” screen feels like a guided AI assistant.
3. The landing page mockup is visually stronger than the actual app screen.

The winning direction is to make the portal feel like a command center with Boots as the operator, not a generic proposal dashboard.  Your best UI is not a traditional dashboard.  It should be a guided workspace where Boots feels like an operator sitting beside the user.

The Portal should answer three questions immediately:

1. What do I have?
    Docs, notes, chat, blank.
2. What does Boots know?
    Brain readiness, service catalog, pricing, client context.
3. What is the next safest action?
    Upload, review extracted brief, fix missing info, generate, send.

That is how Boots Portal becomes meaningfully different from PandaDoc.

PandaDoc is a document workflow tool.

Boots Portal should feel like:

- An AI proposal operator with memory, judgment, and guardrails.

- “Boots is online, understands my business, and is ready to turn messy client context into a clean proposal.”

That means the first screen should not lead with navigation. It should lead with intent.

_____________________________________________________________________________________________________________

# New Features that require changes to UI 

1. Add Brain as a first-class nav item because that is our differentiation.  Current “Train the Brain” as a small blue banner is too easy to miss. That is not a side feature. That is the moat.  The current line is friendly, but it undersells the product. You want trust plus capability.  Should be:

Boots AI
Online

Hey Michelle — ready to build a proposal?
Start with what you already have. I’ll extract the details, flag what’s missing, and draft the proposal.

That is better than:

“Hey Michelle! Let’s build your proposal.”

__________________________

2.  Add a “Proposal Readiness” panel.  This is the biggest UI upgrade I’d make.  On the right side of desktop, add a vertical status card:
Proposal Readiness

Business Brain: 72% trained
Client Info: Missing
Service Catalog: Ready
Pricing Rules: Needs review
Legal Terms: Ready


This turns the portal from “document app” into “AI operating system.”

For mobile, this becomes a collapsible card under the hero.
__________________________


3. Replace the blue Train the Brain banner

Current banner:

Boots works best when it knows your business. Train the Brain to get smarter proposals.  This was a good idea, but weak placement.

Make it a richer component:

Train Boots Brain

Boots can write better proposals when it knows your services, pricing, tone, and past wins.

[Train Brain] [View what Boots knows]

Add small trust copy:  This sentence matters. It signals governance.

You approve what Boots remembers.

__________________________


4. Ideal home page layout:  Desktop


-------------------------------------------------
Dark Header
-------------------------------------------------

[Boots AI Online]

Hey Michelle — ready to build a proposal?
Start with what you already have.

-------------------------------------------------
| Upload Docs       | Paste Notes       |
| Chat with Boots   | Start Blank       |
-------------------------------------------------

Right Rail:
[Proposal Readiness]
[Train Boots Brain]
[Recent Proposals]

__________________________

5. Ideal home page layout:  Mobile

Boots AI Online

Hey Michelle — ready to build a proposal?

[Upload Docs]
[Paste Notes]
[Chat with Boots]
[Start Blank]

[Proposal Readiness]
[Train Boots Brain]
[Recent Proposals]
__________________________

6.  Visual design notes

What is working

Your colors are strong:

* dark navy header
* gold CTA
* white cards
* soft gray background
* friendly Boots icon

This already feels more premium than many early SaaS products.

__________________________


# Feature Improvements

What I would improve

1. Make the cards less generic

The current cards are clean but a little too “startup template.”

Add tiny metadata pills:

Upload Docs
Best for: meeting notes, briefs, RFPs
Output: structured intake + proposal draft

__________________________

2. Use one icon system

The screenshots mix:

* branded paw icon
* emoji-style document/chat icons
* outline SaaS icons

Pick one. I’d use custom line icons inside soft gold/green/blue squares.

No emoji in production UI. It cheapens the trust layer.

__________________________

3. Increase product specificity

Avoid vague lines like:

“Ready to build something great?”

Better:

“Ready to build a client-ready proposal?”

Specific beats cute here.

__________________________


4. Make “Online” meaningful

If Boots is “Online,” show what that means:

Boots AI Online
Ready to extract notes, draft proposals, and flag missing details.
_____________________________________________________________________________________________________________

# Design:  The Killer UI flow 

The flow I’d design after a user clicks Upload Docs:

Step 1: Upload
Upload client materials

Accepted:
Meeting notes, transcripts, PDFs, DOCX, RFPs, SOWs

[Drop files here]

-----------------------------------

Step 2: Extracted Deal Brief

Boots shows:

Client
Michelle Jackson

Project Goal
Build AI-powered proposal automation for service business.

Pain Points
- Manual proposal creation
- Lost time after sales calls
- Inconsistent scope details

Deliverables Detected
- Proposal portal
- Client memory
- Contract workflow

Missing Details
- Final pricing
- Timeline
- Approval terms

-----------------------------------

Step 3: Human approval

Review what Boots found

[Approve Intake] [Edit Details]


-----------------------------------

Step 4: Proposal draft

Draft created

Confidence: 84%
Risk flags: 2
Missing details: 3

[Review Proposal] [Ask Boots to Improve] [Send to Client Portal]


-----------------------------------

# Design 2:  The What Boots Knows Page:  

1. A memory page with transparent control.  This is trust building gold.

What Boots Knows About Your Business

Services
Pricing
Tone
Terms
Past Wins
Client Preferences

[Edit] [Forget] [Approve new memory]

----------------------------


2. Deal Brief before Proposal

Every generated proposal starts from a structured brief.

Deal Brief
This is the truth source Boots will use.

----------------------------

3. Proposal Risk Flags

Before sending:

Proposal Review

✅ Scope is clear
⚠ Timeline missing
⚠ Pricing not confirmed
✅ Client pain points included
✅ CTA included

----------------------------


4. Client Decision Page

Instead of just PDF export:

Client Portal

Review proposal
Select package
Ask a question
Approve
Pay deposit


----------------------------

5. Recent proposal intelligence

On the dashboard:

Recent Proposals

Drohan Real Estate — Viewed 3 times — Awaiting approval
Med Spa Launch — Client asked question — Needs reply
HVAC Automation — Draft incomplete — Missing pricing

----------------------------

6. Recommended naming

I’d avoid overly technical labels in the main UI.

Use this:
Instead of > Use

Agent to Proposal > Full-Service Draft

Train the Brain > Train Boots Brain

Chat to Proposal > Chat with Boots

Notes to Proposal > Paste Notes

Proposal Generator > Proposal Builder

AI Confidence > Proposal Readiness

Memory > What Boots Knows

----------------------------


A single guided flow:

1. Upload meeting notes inside Boots Conversational Chat that accepts transcript, DOCX, PDF, or pasted notes.
2. AI extracts:
    * client name
    * decision maker
    * pain points
    * requested services
    * budget hints
    * deadline
    * compliance risks
    * missing info
3. User sees an Intake Review Screen.
4. User approves or edits structured facts.
5. Boots generates as per design functionality that exists today (i.e.
    * proposal
    * scope of work
    * assumptions
    * pricing table)
    

## Why this matters:

Most SMBs do not wake up thinking, “I need prettier proposal templates.”

They think:

“I had a good sales call and now I need to get a professional proposal out before this lead goes cold.”

That is where Boots can be meaningfully better.

## Repo fit

We already have document parsing dependencies like mammoth for DOCX and unpdf for PDFs, plus Anthropic SDK and a background worker architecture.  The worker handles jobs like generate_proposal and extract_text, which is exactly the right foundation.  

⸻

### 2. Add “Proposal Confidence & Risk Review” before generation

This is Boots trust moat. 🛡️

PandaDoc helps users send documents. Boots should help users avoid sending bad ones.

## What to add

Before generating or sending, show a review panel: Check for -

1. Missing information (i.e. “No timeline found.”)

2. Scope ambiguity (i.e. “Client asked for automation, but deliverables are vague.”)

3. Pricing risk (i.e. “No budget signal detected.”)

4. Legal/compliance caution (i.e. “Contract language may require attorney review.”)

5. AI confidence (i.e. “High confidence on client pain points, low confidence on final timeline.”)

6. Human approval required (i.e. “Pricing changed from template. Approve before export.”)
---

## Why users switch

This makes Boots feel less like a document tool and more like an operator’s second brain.

The spicy truth: most AI proposal tools will generate confident garbage if the input is weak. Your product should say:

> “Hold up. This proposal is not ready yet.”

That is differentiated and very aligned with your brand.

# Repo fit:  

The README says the platform already includes retries, timeout handling, kill switch, and audit logging in the worker. Lean into that. Make governance visible in the UI, not buried in infrastructure.

### Alter client_intelligence table or create new to include:

1. company bio if not already exists in psychographics jsonb
2. perferred tone
3. pricing logic
4. standard terms
5. differentiators
6. proof points
7. case studies (pulls from website_url) 

Business memory

* company bio
* service catalog
* pricing logic
* preferred tone
* standard terms
* differentiators
* proof points
* case studies

Client memory

* past proposals
* prior objections
* accepted pricing
* communication history
* preferred deliverables
* last meeting notes

Proposal memory

* win/loss outcome
* revisions requested
* version history
* sections that performed well

Why users switch

The killer line:

“Boots does not just generate a document. It remembers how your business sells.”

PandaDoc is mostly a document workflow platform. Boots can become the sales knowledge layer for small businesses.

Repo fit

The README references onboarding intelligence extraction inside the AI brain service.  
That should become a first-class product feature: “Train Boots on your business once, then every proposal gets smarter.”

### 3. Add a branded client-facing portal, not just generated PDFs

This is where buyers feel the difference.

What to add

Every proposal should generate a secure client portal link with:

* executive summary
* scope
* pricing options
* timeline
* deliverables
* assumptions
* “ask a question” panel
* approval button
* downloadable PDF
* contract handoff
* payment/deposit link through Stripe

Why users switch

PandaDoc already has proposal viewing and signing, so Boots needs a cleaner, SMB-friendly experience:

“Your client does not get a static doc. They get a decision page.”

That matters because small businesses lose deals in the gap between “sent proposal” and “signed contract.”

Make it better than PandaDoc for SMBs

Add buyer-friendly CTAs:

* “Approve proposal”
* “Request a revision”
* “Ask a question”
* “Select package”
* “Pay deposit”
* “Schedule kickoff”

The proposal becomes a conversion workflow, not a file.

Repo fit

Stripe is already in dependencies.  
Auth/session gating and API routes are already part of the app structure.  
So this is an execution layer, not a total architecture rewrite.

⸻

### 4. Build industry-specific proposal intelligence, not generic templates

This is probably the best go-to-market move.

Do not market Boots as “AI proposal software.” Too generic.

Market it as:

“Proposal automation for businesses where every deal has messy context.”

Start with verticals where PandaDoc feels too generic

Strong targets:

Vertical

Why Boots can win

AI agencies / consultants = Complex scope, fast proposals, recurring custom work

med spas = Packages, compliance sensitivity, local SMB urgency

home services = Estimates, photos, site notes, urgency

real estate services = Client-facing trust, contracts, deal velocity

marketing agencies = Scope creep, retainers, package options

manufacturing / subcontractors = SOW clarity, assumptions, compliance, revisions


What to add

Each industry should have:

* intake schema
* proposal structure
* pricing model
* red-flag checks
* terminology
* example deliverables
* contract/SOW handoff
* default tone

Why users switch

PandaDoc gives users templates.

Boots should give them judgment.

The product promise becomes:

“Boots knows what a good med spa proposal looks like.”
“Boots knows what a subcontractor agreement needs to clarify.”
“Boots knows what an AI agency proposal must not overpromise.”

That is way stronger than “choose a template.”

