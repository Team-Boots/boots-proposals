# Boots Portal — Proposal-to-Signature Redesign Handoff

**For:** Claude Code, working in `Team-Boots/boots-proposals`
**From:** Visual design spec live preview (https://claude.ai/design/p/019dfea2-2a13-78db-9a4e-37ab6525ca9e?file=index.html)
**Goal:** Re-implement the seller, buyer, and admin surfaces around the proposal lifecycle. **Visual redesign + IA reorganization only — no API, schema, or auth changes.**

---

## 0. Read this first — assumptions to verify before touching code

The design preview was built in JSX for iteration speed. **You are NOT to assume the production codebase is JSX.** Before writing any code:

1. Run `ls components/` and `ls app/` — inspect actual file extensions.
2. If the repo is `.tsx`, every component you produce is `.tsx` with proper prop interfaces. If `.jsx`, match that. **Do not convert files between extensions as part of this work.**
3. If you find a mix, follow the dominant pattern in the folder you're editing.
4. Do not introduce a new state library, router, or styling system. Use what's there (Tailwind + CSS variables in `app/globals.css`).
5. The `Proposal`, `Client`, and related types in `lib/types.ts` (or wherever they live — find them) are the contract. Components receive the same props they do today; only the JSX inside changes.

If any of the above is unclear after inspection, **stop and ask before proceeding.**

---

## 1. The reframe — why this redesign exists

The current portal scatters proposal lifecycle across disconnected pages (Proposals list, Clients page, separate signing/payment flows, settings buried). The redesign collapses it into **three distinct surfaces, by audience**:

### A. Seller surface — one continuous lifecycle
The seller (Damara) sees every proposal as a single story progressing through these stages, in this order:

```
Generated → Reviewed → Sent → Viewed → Signed → Invoice/Deposit → Onboarding
```

Every seller screen exposes this lifecycle. The Pipeline groups proposals by stage. The Proposal Detail page shows a stepper across the top so the seller always knows "where is this deal." There is no separate "signing page" or "deposit page" in the seller view — those are stages of one document.

### B. Buyer surface — separate, public, no portal chrome
What the prospect (Greg) gets when he opens a share link. Distinct visual treatment from the seller portal. Includes: read view, comment threads, sign step, pay-deposit step, closed-won handoff. **Lives at public routes, not behind portal auth.**

### C. Admin & settings surface — separate
Onboarding checklist, brand kit, templates, pricing & payments (Stripe), team & roles, Boots Brain training, integrations, billing. Settings does NOT live inside the proposal lifecycle.

**Do not blur these three surfaces.** Buyer chrome must never appear in the seller view; seller chrome must never appear at a public buyer URL.

---

## 2. The visual spec

Live preview: `<paste the index.html URL here when you run it>`

The preview contains five canvas sections. Map each to your repo:

| Canvas section | Maps to repo route(s) |
|---|---|
| ① Seller workspace — Pipeline | `app/proposals/page.tsx` (or equivalent list route) |
| ① Seller workspace — Proposal detail | `app/proposals/[id]/page.tsx` |
| ② Buyer experience — Public viewer | `app/(public)/p/[shareId]/page.tsx` (or current public route) |
| ② Buyer experience — Sign / Pay / Done | Steps within the same public route |
| ③ RFP compliance matrix | New route — propose `app/proposals/[id]/compliance/page.tsx` |
| ④ Admin onboarding | `app/admin/onboarding/page.tsx` |
| ④ Pricing & payments settings | `app/settings/payments/page.tsx` (verify path) |
| ⑤ Lifecycle stepper variants | New shared component — `components/lifecycle/LifecycleStepper.tsx` |

Inspect the actual repo file tree before naming anything. Use existing route conventions.

---

## 3. Design tokens — pinned, do not invent

All colors, spacing, type, and shadows come from the existing `app/globals.css` / brand config. The preview uses a copy of these tokens (`boots-tokens.css`) as the source of truth. Key values:

- `--navy: #152134` (primary brand)
- `--gold: #F7B844` (accent / CTA)
- `--gold-dark: #D4901A`
- `--teal: #4ECDC4` (success)
- `--coral: #FF6B6B` (warning/error)
- `--apple-gray: #ecedf0` (page background)
- Font: Inter (already imported in repo)
- Mono: JetBrains Mono

If a value you need is missing from existing tokens, **stop and ask** — do not invent a new shade.

---

## 4. New shared components to build

These don't exist in the repo today. Create them once, use everywhere:

1. `components/lifecycle/LifecycleStepper.tsx` — the 7-stage stepper. Three visual variants (linear chevron, kanban tiles, vertical timeline). Default = linear. Props: `currentStage`, `timestamps`, `variant`.
2. `components/lifecycle/StagePill.tsx` — the colored status pill (Draft, In review, Sent, Viewed, Changes requested, Signed, Deposit pending, Onboarding).
3. `components/proposals/RiskFlag.tsx` — the inline "Boots Brain flagged" callout with action buttons.
4. `components/proposals/ActivityFeed.tsx` — right-rail timeline used in proposal detail and client detail.
5. `components/buyer/SignBlock.tsx` — the sign + pay flow as a multi-step contained component.
6. `components/rfp/ComplianceMatrix.tsx` — the RFP requirements table.

---

## 5. What to redesign vs. leave alone

**Redesign (visual + structural):**
- Pipeline / proposals list page
- Proposal detail page
- Public buyer view + sign/pay/done flow
- Admin onboarding
- Pricing & payments settings
- Add new RFP compliance matrix route

**Leave completely alone:**
- All API routes (`app/api/**`)
- Auth flow (`app/auth/**`, middleware)
- Database schema, Supabase queries, server actions
- The agent/Brain backend (`AgentConversationFeed.tsx` internals — you may restyle the wrapper, do not change how it streams)
- `.env.example`, build config, package.json deps (unless adding a single tightly-scoped dep with explicit approval)
- Marketing site (`components/marketing/**`)

---

## 6. Working agreement — how to actually execute this

**Do this work in 6 PRs, in this order.** Each PR ships one screen and is independently mergeable.

1. **PR 1 — `LifecycleStepper` shared component + tokens audit.** No screen changes. Just the component, its three variants, and a Storybook/route-only preview if the repo has one. Verify all needed tokens already exist.
2. **PR 2 — Pipeline page redesign.** Replace the proposals list with the lifecycle-grouped pipeline. KPI strip, stage groups, RFP/live filters.
3. **PR 3 — Proposal detail redesign.** Lifecycle stepper at top, three-column layout (sections left, document center, activity+AI right), risk flags inline.
4. **PR 4 — Buyer public view + sign/pay/done.** Public route only. Distinct visual treatment.
5. **PR 5 — RFP compliance matrix.** New route, new component.
6. **PR 6 — Admin onboarding + pricing/payments settings.**

For each PR:
- Branch from `main`: `git checkout -b redesign/<screen>`
- Screenshot the page before any edits, save to `docs/redesign/before-<screen>.png`
- Make changes
- Screenshot after, save to `docs/redesign/after-<screen>.png`
- In the PR description, paste both screenshots side by side and link the corresponding canvas section in the visual spec
- Run `pnpm build && pnpm lint` clean before requesting review
- Open the PR with title `redesign(<surface>): <screen>`

**Do not combine PRs. Do not skip the screenshot step.**

---

## 7. Forbidden moves

- ❌ Renaming files just because (`Proposals.tsx` → `Pipeline.tsx`) without confirming downstream imports
- ❌ Changing TypeScript types or Zod schemas during a "redesign"
- ❌ Adding a new CSS-in-JS library, animation library, or component library
- ❌ Touching files outside the screen you're working on in a given PR
- ❌ Inventing new color or spacing values
- ❌ Replacing existing icons wholesale (the repo uses Lucide — keep using Lucide; the preview also uses Lucide)
- ❌ "While I was here, I also refactored…" — no opportunistic refactors
- ❌ Assuming the repo is JSX. It is likely `.tsx`. Verify before writing.

---

## 8. Acceptance criteria

A redesigned screen is done when:

- [ ] Visual matches the corresponding artboard in the spec (compare side-by-side screenshots)
- [ ] All colors come from existing CSS variables — `grep` proves no new hex codes were added
- [ ] All props/data shapes are unchanged from the previous version of the file
- [ ] `pnpm build` is clean
- [ ] `pnpm lint` is clean
- [ ] The seller lifecycle order is correct everywhere it appears: Generated → Reviewed → Sent → Viewed → Signed → Invoice/Deposit → Onboarding
- [ ] Buyer surface contains zero portal nav chrome
- [ ] Admin/settings surface contains zero proposal lifecycle UI
- [ ] No imports from `app/api/*` were added or changed
- [ ] PR description has before/after screenshots

---

## 9. First action

Before opening PR 1, run and report back:
1. The output of `ls -la app/ components/ lib/`
2. The output of `cat package.json | grep -E '"(react|next|tailwind|typescript)"'`
3. The first 50 lines of `app/globals.css` (to confirm token names)
4. Whether files are `.tsx` or `.jsx`

Then propose your branch name and the diff plan for PR 1 — do not start coding until I confirm.
