# Boots Proposals

**Boots On The Ground AI — Founder, AI Applied Software Engineer · 25 years experience building enterprise agentic AI systems**

[bootsagentai.com](https://bootsagentai.com)

This is a Proposal Operations System where Boots extracts context, builds a structured Proposal and moves the buyer through a client decision page requiring human approval. 
Everything here is written to be used at the keyboard: plain English first, commands you can copy, and the judgment calls made explicit — what to build first, what to refuse, and how to prove it works before it ships.

The rule underneath all of it: **The wedge is intelligence before the document exists: meeting notes to deal brief, deal brief to proposal, proposal to client decision flow**

## 1. Objectives
- Convert messy inputs such as meeting notes, RFPs, SOWs, DOCX, PDFs, and chats into structured deal intelligence.
- Generate proposals only after an approved Deal Brief.
- Maintain transparent business and client memory controlled by the user.
- Surface missing data, risk, and confidence before sending anything to a client.
- Create a secure client-facing decision page with approval, revision request, question, package selection, and deposit actions.


## 2. Product Principles

- No blind generation:  Proposal generation must require an approved Deal Brief unless the user explicitly starts blanks.
- Human-in-the-loop:    Users review extracted facts, proposal content, risk flags, and client send actions.
- Visible uncertainty:  Show missing details, confidence, and recommendations clearly.
- Transparent memory:   Users can view, approve, edit, and delete what Boots remembers.
- Next safest action:   Every screen must tell the user what to do next.


## 3. Phased Build Plan
PR1:  Database migration + shared Typescript types
PR2:  Proposal start screen
PR3:  Deal Brief review screen
PR4:  API scaffolding
PR5:  Worker jobs: extract_text, generate_deal_brief, generate_proposal
PR6:  Brain memory page
PR7:  Client portal decision page
PR8:  Audit timeline + recent proposal intelligence

## 4. API Route Scaffolding

Route | Purpose

- /app/api/proposals/start/route.ts              | POST: create proposal start record, store text/input, queue extraction job unless start_blank.

- /app/api/deal-brief/[id]/update/route.ts       | POST: update structured deal brief fields after user review.

- /app/api/deal-brief/[id]/approve/route.ts      | POST: set approved_at/approved_by, write event, queue proposal generation.

- /app/api/proposals/[id]/generate/route.ts      | POST: verify approved Deal Brief exists, queue generate_proposal job.

- /app/api/proposals/[id]/client-action/route.ts | POST: validate client action, insert action and proposal event, trigger owner notification if needed.

## 5. Product Positioning 

Boots Proposals is the system that understands the deal before the document exists.  PandaDoc and other proposal systems help users send documents.  Boots helps users understand the deal, shape the offer, reduce proposal risk, and move the buyer to a decision.

## About

I'm Damara Carlentine, founder of Boots On The Ground AI, LLC (Woman-Owned Small Business certified). 25 years building enterprise systems, most recently AI: I led backend technology for McHire, the conversational AI hiring platform used across 14,000 McDonald's restaurants (application time 20 minutes → 2), and built a production conversational AI teammate for quick-service restaurant managers as a solo operator — 107 merged PRs and 48 migrations in seven weeks, directing AI coding tools under written specs and human review before anything went live. Registered AWS Partner (APN) · Registered Tier 1 Partner, Claude Partner Network.

I direct agents 80/20 and own the judgment. This repo is the public shelf of how.

## License

Content is licensed under [CC BY 4.0](LICENSE) — use it, share it, build on it; keep the attribution attached.

---

*Boots On The Ground AI · [bootsagentai.com](https://bootsagentai.com)*
