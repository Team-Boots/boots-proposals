# Handoff — Landing Reposition PR #1 (Differentiator-First)

**Branch:** `feat/landing-reposition-intel-lead`
**Scope:** Reframe the top of the public homepage from "AI proposal generator" → "evidence-controlled
pre-sale intelligence operating system." One file changed: `app/(public)/page.tsx` (+142). No deps, no
DB/migration, no API, no protected files.

## Why

A code-level audit (verified to file:line) found Boots' single strongest, category-defining asset — the
**evidence-controlled client-intelligence layer** that researches the buyer before you write and gates every
finding behind human approval — was **100% built and 0% marketed**. The live homepage sold the narrow product
("AI drafts → you approve → buyer signs & pays"). This PR leads with the differentiator and tells the value
chain honestly.

Verified-built basis for the new copy:
- Per-finding approve/reject gate: `components/clients/ClientIntelFindingsPanel.tsx:440-462`
- Confidence thresholds (0.75 approval-required, 0.5 blocking) + low/med/high labels: `lib/intel/confidence.ts:31-32, 118-123`
- Source + evidence on every finding: `ClientIntelFindingsPanel.tsx:404-414`
- Only approved findings reach memory → only memory feeds generation: `lib/intel/finalize-run.ts:20-64`, `app/api/clients/[id]/memory/route.ts:46-53`
- Website extraction of profile/services/tone/differentiator: `boots-brain/agents/research_node.py:26-50`

## What shipped in PR #1

1. **Metadata** repositioned (title/description/keywords/OG/Twitter) → "Research Your Buyer Before You Pitch Them."
2. **Hero (Option B):** "Stop ~~guessing~~ about your buyer. Boots researches them — and **asks before it acts.**"
   Kept the existing red-strikethrough + gold-dark accent device and both CTAs (`/signup`, `/pricing`).
3. **Three new lead sections** (after hero, before DEMO):
   - "The intelligence layer that runs before the proposal" (navy; intro + extracted-category chips)
   - "Every finding has a source and a confidence score" (white; 3-col, low/med/high badge pills)
   - "You approve the intelligence. Only approved intel writes the proposal." (navy; 3-step gate)
4. **Honest "Coming soon" block** (before final CTA): contract e-sign & deposits, automated client onboarding,
   revenue & lifecycle analytics — all clearly labeled NOT live.

All sections reuse existing patterns: `ScrollReveal`, navy/white alternation, CSS-var tokens, the inline-SVG +
icon-circle grid, and the gray "coming soon" badge style from `ProposalCommandCenter.tsx:216-220`.

## Truthfulness guardrail (carried from the fact-check, verdict was "clean")

Sign + deposit is built **on proposals only** — contracts are create/publish/share. The hero's "signs and pays
on one link" refers to the proposal flow; contract e-sign/deposit is explicitly in the "Coming soon" block, not
implied as live.

## Honest analytics split (for PR #2 copy)

- **Have today:** engagement analytics (views/duration/sections/device) · AI-ops analytics (token consumption,
  cost per workflow, job counts) · Stripe revenue KPIs (MTD volume, payout, fees) · win/loss & signature counts.
- **Next (roadmap, not claimed live):** proposal-to-sign funnel · deposit conversion by type · revenue per
  client/source · time-to-close · renewal/obligation analytics · AI-quality-vs-human-edit rate.

## Verification

- Gates green locally: `npm run lint` (0) · `npm run typecheck` (0) · `npm test` (0) · `npm run build` (0, compiled in ~14s).
- Dogfood: open the **Vercel preview deploy** on the PR (or `npm run dev` → `http://localhost:3000`):
  - Hero shows Option B copy; both CTAs route.
  - 3 intelligence sections render directly under the hero (navy → white → navy), with scroll animations.
  - "Coming soon" block renders before the final CTA with the gray badge.
  - Mobile (≤768px): grids collapse to 1 col, no overflow.
  - View source: `<title>`/description reflect the new positioning.

## Follow-up — PR #2 (value chain + analytics honesty)

Rewrite the existing mid-page sections to the verified value chain: 7 paths · "see how buyers engage" (live
engagement analytics) · "signed & paid on one link" (scoped to proposals) · "know what your AI costs" (AI-ops),
plus the honest have-vs-next analytics framing. Left untouched in PR #1.
