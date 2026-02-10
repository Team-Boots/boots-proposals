This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).


##Agent-Team##

  How to kick it off

  When you come back, just say something like:

  "Let's start building Phase 1. I've set up [X, Y, Z]. Spin up the builder team."

  I'll read the SAAS_ROADMAP.md and SAAS_ARCHITECTURE.md, create the team with tasks from the roadmap, and
   spawn builders with the exact specs from the planning docs. Each agent gets pointed at the specific
  section of the architecture doc they're implementing.

  Tips for smooth execution

  - Commit between phases. After each phase, we commit, deploy to preview, and you verify before moving
  on.
  - Tests validate each phase. Phase 1 ends with RLS isolation tests passing. Phase 2 ends with E2E signup
   flow. Phase 3 ends with Stripe webhook tests. No moving forward with failing tests.
  - Agents use plan mode if you want. I can spawn them requiring your approval before they write code, or
  in bypassPermissions mode if you trust the specs and want speed.
  - One phase at a time keeps the blast radius small. If something breaks in Phase 1, we fix it before
  building Phase 2 on top of it.

  Go take your break. When you're back, we build.

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.


#What we already built
 - Proposals (full CRUD + editor + renderer + public view)                                                         
  - Contracts (full CRUD + editor + renderer + public view)                                                         
  - Clients management                                                                                              
  - Services management                                                                                             
  - Proposal → Contract pipeline (one-click convert)                                          
  - Template library (save/load for proposals + contracts)
  - AI proposal writer (from meeting notes)
  - Document upload (PDF/DOCX/TXT → auto-extract text)
  - Supabase Storage (uploaded docs persist)
  - View tracking (page view counts on dashboard)
  - Brand config (white-label ready)


Future Enhancements:

  - Proposal → Contract Pipeline — One-click button on a signed proposal that auto-generates a matching
  contract with scope, pricing, timeline, and client already populated. No re-typing.
  - AI Proposal Writer — Beyond README parsing. A conversational flow: paste meeting notes, a voice
  transcript, or just bullet points and Claude drafts the full proposal. "Discovery call → polished proposal
   in 60 seconds."
  - View Tracking — Pixel/beacon on public /p/ and /c/ pages. Know exactly when a client opens your
  proposal, how many times, and how long they spent. Game-changer for follow-up timing.
  - Server-Side PDF Generation — Puppeteer on an edge function to generate actual .pdf files with a download
   link. No more "Export PDF" → browser print dialog.
  - Template Library — Save any proposal or contract as a reusable template. "Med Spa Standard", "Contractor
   MVP", "Enterprise Full Build". New proposal in 2 clicks.

  Revenue Generators (premium add-ons)

  - E-Signatures — Canvas-based signature capture right on the /c/[slug] page. Client signs digitally,
  status auto-updates to "signed", timestamp recorded. No DocuSign needed.
  - Invoice Generator — Based on contract milestones (50/25/25), auto-generate invoices with payment links.
  Track paid/unpaid. The contract already defines the terms — just execute them.
  - Client Portal — Give each client a login where they see their proposals, contracts, invoices, and
  project status in one branded dashboard.
  - Payment Integration — Stripe checkout links embedded in invoices. Client clicks "Pay Deposit" → money
  hits your account → status auto-updates.
  - Change Order Workflow — Your contract already references change orders in Section 7. Build the actual
  system: create change order → client approves on their portal → scope/pricing/timeline auto-updates.

  "Nobody Else Has This" Tier

  - Deal Pipeline/CRM-lite — Kanban board: Lead → Proposal Sent → Viewed → Contract Sent → Signed → Active →
   Completed. With the view tracking data feeding it automatically.
  - AI Follow-Up Drafts — "Client viewed proposal 3 times but hasn't responded in 5 days" → Claude drafts a
  personalized follow-up email based on which sections they spent the most time on.
  - Version Diffing — Track every edit to a proposal/contract. Show clients "here's what changed since v1.0"
   with highlighted diffs. Professional and transparent.
  - Recurring Contract Renewals — Maintenance contracts auto-generate renewal notices 30 days before expiry.

  The killer combo is Proposal → Contract → Invoice → Payment as one seamless pipeline. Right now you have
  the first two pieces. Add invoicing + Stripe and you've got an end-to-end business ops platform that most
  agencies would pay $200-500/mo for.
