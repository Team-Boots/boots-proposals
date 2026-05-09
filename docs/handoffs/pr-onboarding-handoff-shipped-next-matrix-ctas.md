# Handoff — PR E (Onboarding Handoff) shipped, next is PR F (Matrix CTAs)

**Date:** 2026-05-08
**Branch:** `feat/onboarding-handoff`
**Author:** Claude (handoff bundled into same commit as implementation, per `feedback_handoff_no_separate_ci.md`)
**Redesign track:** `docs/architecture/ui-redesign.md` + `docs/architecture/proposal-to-signature-revenue-workflow-prd.md` + `docs/architecture/05-onboarding-handoff-prd.md`

## Where we are

- PR 1–5 (lifecycle stepper → RFP matrix), Data PR A (RFP requirements + buyer sign), PR B (Pricing & Payments settings), PR B-prime (Stripe Connect onboarding), and PR D (Deposit capture via destination charges) all merged: #293 / #294 / #296 / #298 / #299 / #300 / #301 / #302 / #303 / #304.
- **PR E (this PR) — Onboarding handoff "We're on, welcome aboard" closed-won screen.** The buyer-side Done step now renders a company-first headline, a deposit-cleared pill (when paid), a "What happens next" timeline, and a Download Signed PDF button that polls until the worker has rendered and stored the signed artifact.
- PR F ← NEXT — Matrix CTAs (Submit Response / Export CSV / ⋯). Carry-forward from PR D handoff.
- PR G — Admin onboarding setup checklist.
- Buyer client portal — separate PR. Damara is writing the PRD; the Done step's CTA omits a portal link entirely until that PR lands (no dead-end stub).

## What just shipped this PR (E)

### Three migrations, applied together

- `20260514000000_add_proposals_signed_pdf.sql` — adds `proposals.signed_pdf_storage_key text` (nullable). Populated by the worker after a successful render.
- `20260514000001_add_signed_pdfs_bucket.sql` — creates the private `signed-pdfs` Storage bucket and four per-operation RLS policies (SELECT / INSERT / UPDATE / DELETE) scoped on `(storage.foldername(name))[1] = active_org_id()::text`. Pattern matches the most recent `client-assets` bucket migration (April 2026), not the older `logos` `FOR ALL` shape.
- `20260514000002_add_render_signed_pdf_job_type.sql` — extends `jobs.job_type` CHECK with `render_signed_pdf` and adds the same to the `claim_next_job` RPC default `p_job_types` array. The worker calls `claim_next_job` with no args, so without the default-array extension the job would sit in `status='queued'` forever.

Schema playbook co-edited in same PR (CLAUDE.md mandate): new column documented under `proposals`, with the bucket convention inline.

### Worker

- **`worker/package.json`** — added `pdfkit@0.15.2` (CJS-native, ~3MB) and `@types/pdfkit@0.13.5`. Both exact-pinned per CLAUDE.md.
- **`worker/src/handlers/render-signed-pdf.ts` (new, ~230 lines)** — fetches the proposal + org + (optional) client + signature image bytes from Supabase, renders a Letter-size PDF via PDFKit (header → parties → investment summary → signature block with embedded PNG → footer attribution), uploads to `signed-pdfs/{org_id}/{proposal_id}.pdf` with `upsert: true`, then writes `proposals.signed_pdf_storage_key`. On upload-then-DB-update failure, the storage object is rolled back so we don't leave orphaned PDFs.
- **`worker/src/jobs.ts`** — `'render_signed_pdf'` added to the `Job.job_type` union (matches the DB CHECK constraint).
- **`worker/src/index.ts`** — dispatch case + handler import.

### App

- **`app/api/public/proposals/[slug]/sign/route.ts` (extended)** — fire-and-forget enqueue of `render_signed_pdf` after the existing audit log write. The sign route runs unauthenticated (no buyer-side user UUID), so the job's `created_by` attribution is filled by querying `org_members` for an owner of the proposal's org (falls back to any member). If no member exists, the enqueue is logged as a warn and skipped — the buyer's signature still records successfully, the PDF can be backfilled later. **The `signer_name` value is passed in the job payload, NOT persisted to a column.** The audit-log entry was already capturing it; we add a copy in the job payload because the worker reads payload, not audit logs.
- **`app/api/public/proposals/[slug]/signed-pdf/route.ts` (new)** — public GET endpoint. Returns `{ ready: false }` while `signed_pdf_storage_key` is null, or `{ ready: true, url, expires_in: 300 }` once populated. The signed URL has a 5-minute TTL — short enough that a leaked URL doesn't grant lasting access, long enough for the buyer to click "Download." Refuses with 409 if the proposal isn't signed (defense against poking render state for unsigned proposals).
- **`app/p/[slug]/page.tsx` (extended)** — query expanded to LEFT JOIN `clients(company)`. New `buyerCompanyName` priority cascade: `clients.company` → `proposals.client_name` → `proposals.prepared_for` → `'your team'` fallback. Threaded through to `<SignBlock>`.

### UI

- **`components/buyer/DoneStep.tsx` (new)** — replaces the inline 50-line Done step that lived in `SignBlock.tsx`. Headline: "We're on — welcome aboard, {buyerCompanyName}." Signer attribution line ("Signed by {signerName} · {date}"), deposit-cleared pill (when `depositPaidAt` set), 4-step "What happens next" timeline (Within 1 hour, Today, Day 1, Week 1), and a polling Download button.
- **Polling state machine in DoneStep:** mounts in `checking` state, polls `/api/public/proposals/[slug]/signed-pdf` every 2.5s. Transitions to `ready` (button enabled, opens signed URL in new tab) on success, `pending` (button disabled with "Preparing your signed copy…" + spinner) while still rendering, `timeout` after 90s (shows "Refresh in a few minutes"), or `error` (network failure / 4xx / 5xx). Uses a `cancelled` flag in cleanup to avoid setState-after-unmount.
- **`components/buyer/SignBlock.tsx`** — inline Done block replaced with `<DoneStep />`. Added `buyerCompanyName` prop. Local state `signerName` (the form input) is passed through so the attribution line renders for buyers who just signed in this session; on a fresh page reload after signing, the attribution line gracefully omits because we don't denormalize signer_name to a column.

### Decisions baked into PR E (don't re-litigate)

- **PDFKit over `@react-pdf/renderer`.** Both produce functionally identical PDFs for our use case. PDFKit wins because: it's CommonJS-native (no ESM/CJS bridge — the same shape as the `isomorphic-dompurify` outage from PR #307 a week ago), no React peer dependency on the worker, ~3MB install vs ~12MB+, single-doc legal artifact doesn't benefit from React-PDF's component composability, and Stripe ships its own invoice PDFs with PDFKit. Worker container stays on `node:20-alpine` + 256MB RAM with no Dockerfile change.
- **Render at sign time, store, serve via signed URL — NOT render-on-demand.** The signed PDF is a legal-evidence artifact that should reflect the *exact* state of the proposal at signature, not whatever the proposal row contains when a buyer happens to click Download. Rendering once and storing also eliminates Puppeteer/render cold-start risk on the buyer-facing path.
- **Private bucket + 5-min signed URL — NOT public bucket.** Public Supabase Storage URLs don't expire and grant permanent access if leaked. The signed PDF contains the buyer's signature image, full pricing, deposit amount — sensitive enough that link leak via email forward / screenshot / browser sync is the realistic threat. Signed URLs with TTL bound the exposure window.
- **Bucket policies follow the four-policy `client-assets` shape, not the single `FOR ALL` `logos` shape.** Cleaner USING vs WITH CHECK semantics, matches your most recent precedent (April 2026) for storage RLS.
- **`signer_name` lives in the job payload + audit log, NOT on a `proposals` column.** Adding a column would mean a fourth migration and another playbook entry for one piece of buyer-supplied text that the worker only needs once. Job payloads are immutable after enqueue, so retries get the same value. Future denormalization to a column is easy if a seller-side dashboard ever needs "Signed by Greg" without joining audit logs.
- **Done-step headline uses buyer COMPANY name, not buyer FIRST name.** Per Damara's call: companies delegate signing to whoever has signing authority (often COO/CFO, not the buyer using the product), so personalizing the headline on a person's name creates the wrong vibe. Industry precedent (PandaDoc, Proposify, Better Proposals, Stripe Atlas) — they all personalize on company. Person name still appears in the small attribution line under the headline, where it's appropriate as legal record.
- **No "Open client portal" CTA in PR E.** The mockup suggested one, but the portal itself is a separate PR (PRD in progress). Adding a stub link to a non-existent destination would create a dead-end for buyers. Once the portal PR lands, the CTA gets added back here.
- **Fire-and-forget enqueue.** If the job insert fails (DB hiccup, no org member found, whatever), the sign route still returns 200 with the signature recorded. The buyer sees "Preparing your signed copy…" → eventually the 90s timeout → "Refresh in a few minutes" message. Degraded but not broken. An ops-side backfill can render historical signed proposals if needed.
- **`created_by` attribution = org owner's `profile_id`.** The sign route runs unauthenticated. `jobs.created_by` is NOT NULL. Querying `org_members` for an owner of the proposal's org gives a meaningful UUID for audit purposes ("the org owner's worker, kicked off by a buyer's sign action"). Falls back to any member if no owner found. Better than a system-user sentinel UUID we'd have to invent.
- **PDF layout: typed name + date BEFORE the signature image.** Real signed documents (DocuSign, HelloSign) put the typed signer/date above the visual signature. Bonus: if the signature image fails to embed (corrupt PNG, missing buffer), the typed record still stands as a valid signature block.
- **Explicit (x, y) image placement + 90px box + 24px bottom padding.** PDFKit's `doc.image()` doesn't auto-advance `doc.y` like `doc.text()` does, and the `fit:` option's cursor side-effects are unreliable. Pinning the image with explicit coordinates and manually setting `doc.y = sigTopY + 90 + 24` after gives deterministic layout. The asymmetric error costs (overlap = looks broken, extra whitespace = invisible) justify generous reserved vertical space.

### Out-of-scope items NOT touched in PR E

- **Buyer client portal.** Separate PR. PRD in progress.
- **Stripe Invoice email** for the "I'll pay later" path (carry-forward from PR D).
- **Refund UI in the Boots app.** Sellers refund via Stripe dashboard.
- **Pixel-perfect Custom Card / ACH method-tab UI** matching the design mockup.
- **Platform fee** (`application_fee_amount` field on the Stripe PI).
- **Multi-page PDFs.** Today's render assumes one Letter page; PDFKit handles overflow via `addPage()` if we ever need it. Not needed for the structured 1-pager we ship.
- **Backfill historical signed proposals.** Existing pilot proposals signed before PR E have `signed_pdf_storage_key = NULL`. A future ops script can render them if needed.
- **`signed_pdf_sha256` tamper-detection column.** `document_signatures` has it; `proposals` does not. YAGNI for the proposal flow today.
- **Dashboard for sellers to download their org's signed PDFs.** The bucket RLS allows it; the UI doesn't expose it yet. Future polish.
- **API version bump to `2026-03-25.dahlia`** (carry-forward from PR D).

## What's next — PR F (Matrix CTAs)

**Branch:** `feat/matrix-ctas` (off fresh `main` after PR E merges).
**PRD:** `docs/architecture/proposal-to-signature-revenue-workflow-prd.md` (Matrix section).
**Mockup:** TBD — Damara to point at the right design pin.

### Code shape (preview only — implement in PR F)

- The compliance/RFP matrix sidebar card on `/proposals/[id]` currently has only the Regenerate CTA. PR F adds Submit Response / Export CSV / ⋯ overflow menu.
- Submit Response wires the matrix into a delivery flow (likely re-uses the existing publish path).
- Export CSV is a worker-free direct generation route returning `text/csv`.
- ⋯ overflow holds rarely-used actions (re-pull source links, mark for review, etc.).

### Open questions for Damara before PR F

- Is "Submit Response" the same as "publish" or is it a distinct flow with its own audit action?
- CSV columns: just the matrix grid, or include attachments / source URLs?
- Where does the matrix CTA cluster live — sidebar card (current location) or main toolbar?

## Standing rules respected

- `feedback_apply_migration_before_qa.md` — all three migrations surfaced and applied by Damara via Supabase SQL editor BEFORE I wrote code that read the new columns or job_type. Confirmed mid-session (each migration applied with explicit "sql ran successfully").
- `feedback_handoff_no_separate_ci.md` — this handoff bundled into the implementation commit.
- `feedback_test_before_pr.md` — agent ran `npm run lint && npm run typecheck && npm test && npm run build` (all four green; 1009 main-app tests + 199 worker tests passing). PR not opened until Damara walked the dev server end-to-end through the full sign → pay → done → download flow with a real Stripe charge and confirmed the rendered PDF.
- `feedback_dep_bump_regressions.md` — `pdfkit@0.15.2` + `@types/pdfkit@0.13.5` added with explicit Damara approval after I flagged the `@react-pdf/renderer` ESM/CJS risk and proposed PDFKit as an alternative. Both exact-pinned.
- `feedback_cost_aware_bundling.md` — buyer client portal explicitly deferred to its own PR. PR F (Matrix CTAs) deferred. PR E contains exactly what its plan said it would.
- `feedback_exercise_expertise.md` — three "open questions" from the plan (signer_name location, PDF rendering engine, portal CTA) all decided by engineering judgment with rationale documented above. Damara confirmed each before implementation.
- `feedback_verify_no_waste.md` — verified `org_members.profile_id` (not `user_id`) before writing the enqueue; verified `RATE_LIMITS.tracking` (not `trackingBeacon`) before catching the typecheck error; verified `@react-pdf/renderer` ESM-only nature BEFORE shipping the install.
- `feedback_lib_swap_framing.md` — when proposing the React-PDF → PDFKit swap, led with "same PDF output, different engine" not "rip out X, add Y."
- `feedback_agent_runs_gate_checks.md` — Damara walked the dev server; agent ran lint+typecheck+test+build itself before commit.
- CLAUDE.md "schema source of truth" — playbook co-edit landed in same PR.
- CLAUDE.md "Always check for existing patterns" — bucket policy follows `client-assets` shape; sign route's enqueue mirrors `extract-deal-brief` pattern; new handler follows `generate-contract` shape.
- CLAUDE.md "Never install new packages without asking" — `pdfkit` install paused for explicit approval. After ESM curveball discovered post-`@react-pdf/renderer` install, second pause for the engine swap.
- Project memory `project_esm_require_outage.md` — the recent outage steered the PDFKit decision. Documented in the decisions section so future sessions don't try React-PDF again without recognizing the trade-off.

## Carry-forwards from PR E to flag in PR F / future

- **The "(Boots AI)" parenthetical in PREPARED BY** comes from `organizations.branding.companyName` storing the value with the parenthetical inside it. Easy to clean up in org settings UI; not a render bug.
- **Worker auto-deploy on merge.** The Fly worker is currently scaled to 0 (Damara scaled it down before applying migration #3 to avoid the prod-worker-claims-dev-jobs failure mode from `project_upload_docs_pr2.md`). Merging the PR will trigger PR #308's auto-deploy workflow, which redeploys the worker with the new image and the new `pdfkit` dep. **Do not bring the worker back manually before merge** — the workflow handles it.
- **Vercel `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`** must be set in production env (carry-forward from PR D — flag again here in case it slipped through).
- **Schema playbook drift on the four columns from PR B / PR B-prime** still not fixed. Could fold into PR F's playbook co-edit or a docs-only cleanup PR.
- **`signer_name` is in the audit log + job payload but NOT on a column.** If a future PR (e.g., a seller-side "recently signed" dashboard) needs to surface "Signed by Greg" without joining audit logs, that's where we'd add the column with a backfill.
- **No e2e Playwright coverage for the Done step's polling Download button.** Manual QA covered the happy path. A future PR could add a Playwright test that mocks the signed-pdf endpoint to test pending → ready transitions.
- **CLAUDE.md has an unrelated `Approved worker packages` addition** sitting in your working tree as of this PR's commit. Not bundled into PR E (it's tangential and CLAUDE.md is on the protected-files list). Ship it as its own commit when ready.
