# Handoff — Upload Docs PR 1 ready to open (post-#285)

**Date:** 2026-05-05
**Branch:** `feat/upload-docs-shell` (rebased on `origin/main` at `efe321e`)
**Plan file:** `/Users/agentboots/.claude/plans/claude-read-docs-architecture-prd-upload-snoopy-cray.md`
**Engineering plan in repo:** `docs/architecture/upload-docs-implementation-plan.md`
**PRD in repo:** `docs/architecture/PRD-upload-docs.md`

---

## Where things stand

The Upload Docs feature is broken into 5 sequential PRs (engineering plan §3). **PR 1 — `feat/upload-docs-shell`** is fully implemented locally and ready to commit-push-PR. Steps 2-4 of the user flow are placeholder mocks per the plan; only Step 1 (dropzone → presign → PUT to Supabase Storage → persist `proposal_uploads` row) does real work in PR 1.

The chore PR (#285) merged successfully and removed the `docs/design/` design-prototype folders that were breaking ESLint on every PR.

The local-only commit `89c6056` ("added new docs for next features") that originally introduced those design prototypes has been abandoned — its only meaningful content (the PRD and implementation plan) is preserved as untracked files at `docs/architecture/PRD-upload-docs.md` and `docs/architecture/upload-docs-implementation-plan.md`, and is part of what PR 1 will commit.

## What's verified locally

- `npm run typecheck` — clean
- `npm test __tests__/upload-docs/api.test.ts` — 12/12 passing
- `npm run build` — clean; three new routes registered:
  - `ƒ /proposals/new/upload`
  - `ƒ /api/proposals/uploads`
  - `ƒ /api/proposals/uploads/presign`
- `npm run lint` — fails locally **only** because of untracked leftovers in `docs/design/completed-client-screen-redesign/*.jsx` from the old working tree. Those files are not staged and won't reach CI. **One pre-PR cleanup step**: Damara should `rm -rf docs/design/completed-client-screen-redesign docs/design/.DS_Store` — this was blocked from being done by Claude per the destructive-command rule.

## What lives in the working tree (waiting to be staged)

**Modified (one file):**
- `docs/architecture/supabase-schema-playbook.md` — adds `proposal_uploads` section

**Untracked (PR 1 surface):**
- `supabase/migrations/20260505000000_add_proposal_uploads.sql` — table + 4 RLS policies (mirrors `clients` pattern: SELECT org-only, INSERT/UPDATE/DELETE require `has_role('member')`); 25 MB CHECK; index on `(org_id, upload_session_id)`.
- `docs/architecture/PRD-upload-docs.md`, `docs/architecture/upload-docs-implementation-plan.md`
- `lib/upload-docs/types.ts` — shared types (PresignRequest/Response, PersistRequest/Response, MIME allowlist, 25 MB cap)
- `app/api/proposals/uploads/presign/route.ts` — `requireRole('owner','admin','member')`, rate-limited 60/min/IP, MIME + ext + size + UUIDv4 validation, filename sanitization, returns `{ signedUrl, token, storageKey }`. Storage path is `{org_id}/proposals/{session}/{file}` (org_id MUST be the first folder segment to satisfy bucket RLS).
- `app/api/proposals/uploads/route.ts` — persists `proposal_uploads` row; defense-in-depth check that `storageKey` starts with `{ctx.orgId}/proposals/{uploadSessionId}/`.
- `app/proposals/new/upload/page.tsx` — server component, session + flag gate.
- `app/proposals/new/upload/UploadClient.tsx` — 4-step state machine. Step 1 does real upload (presign → PUT → persist). Steps 2-4 are placeholders that auto-advance / accept clicks per the plan.
- `components/upload/Dropzone.tsx` — native HTML5 drag-and-drop, no `react-dropzone` dep.
- `components/upload/FileList.tsx`, `components/upload/SampleFilesModal.tsx`, `components/upload/StepIndicator.tsx`
- `public/upload-samples/{acme-dental,eola-tap,glow-med-spa}/*.txt` — 5 sample files. **Note**: all `.txt` despite the prototype originally advertising `.pdf`/`.docx`. Real text content with `.pdf` extension wouldn't parse in PR 2; rather than ship demoware that lies, extensions match content. PR 2 can swap in real PDFs/DOCX before extraction is wired.
- `__tests__/upload-docs/api.test.ts` — 12 tests covering auth gate, rate limit, validation paths (UUID, size, MIME, extension), filename sanitization (path traversal), happy paths for both routes, cross-org rejection on persist, and DB-failure 500.

## Key locked decisions worth preserving

| Decision | Choice | Why |
|---|---|---|
| Storage path | `client-assets/{org_id}/proposals/{upload_session_id}/{filename}` | Bucket RLS (`storage.foldername(name))[1] = active_org_id()::text`) requires org_id as segment 1. The plan's original `client-assets/proposals/{org_id}/...` would have failed every upload with 403. |
| RLS gating on writes | `(org_id = active_org_id()) AND has_role('member')` | Mirrors `clients` table; blocks viewer-tier users. Plan glossed over this. |
| `upload_session_id` provenance | Client-generated UUIDv4 in React state | Lets multiple presigns fire in parallel without serial roundtrip on first file. |
| Rate limit | 60/min/IP on presign | Multi-file drops fire 5–10 calls in parallel; 60 is burst-not-abuse. |
| Sample files | `.txt` only | Honest ext-content match; PR 2 swaps for parseable PDFs/DOCX. |

## Next steps (start of next session)

1. **Read the plan file first**: `/Users/agentboots/.claude/plans/claude-read-docs-architecture-prd-upload-snoopy-cray.md` (PR 1 plan) and `docs/architecture/upload-docs-implementation-plan.md` (full 5-PR roadmap).

2. **Pre-PR cleanup** (Damara to do once, gated by destructive-command rule):
   ```
   rm -rf docs/design/completed-client-screen-redesign docs/design/.DS_Store
   ```
   This drops the leftover untracked design noise and gives a clean `npm run lint`.

3. **Local QA** (per `feedback_test_before_pr` memory — do this before opening the PR):
   - Set `NEXT_PUBLIC_BOOTS_UPLOAD_DOCS_ENABLED=true` in `.env.local`
   - `npm run dev`
   - Click Upload Docs card on `/proposals/new` → drop a file (or use sample bundle)
   - Verify file lands at `client-assets/{org_id}/proposals/{session}/...` in Supabase Storage
   - Verify a `proposal_uploads` row exists with correct columns
   - Click **Extract with Boots** → 4-second mocked Step 2 → mocked Step 3 → click Approve → mocked Step 4 → click "Start a new upload" returns to Step 1

4. **Run all four checks** to confirm green:
   ```
   npm run lint && npm run typecheck && npm test && npm run build
   ```

5. **Stage explicitly** (never `git add .` per CLAUDE.md):
   ```
   git add \
     supabase/migrations/20260505000000_add_proposal_uploads.sql \
     docs/architecture/supabase-schema-playbook.md \
     docs/architecture/PRD-upload-docs.md \
     docs/architecture/upload-docs-implementation-plan.md \
     lib/upload-docs/types.ts \
     app/api/proposals/uploads/presign/route.ts \
     app/api/proposals/uploads/route.ts \
     app/proposals/new/upload/page.tsx \
     app/proposals/new/upload/UploadClient.tsx \
     components/upload/Dropzone.tsx \
     components/upload/FileList.tsx \
     components/upload/SampleFilesModal.tsx \
     components/upload/StepIndicator.tsx \
     public/upload-samples \
     __tests__/upload-docs/api.test.ts
   ```

6. **Commit, push, open PR** with title `feat: upload docs shell + presign/persist (PR 1 of 5)`. Use the test plan from the implementation plan §3 PR 1.

7. **After PR 1 merges**: flip Vercel **Preview** env to `NEXT_PUBLIC_BOOTS_UPLOAD_DOCS_ENABLED=true` (per implementation plan §2 flag-flip cadence). Production stays off until PR 3.

## What's NOT in PR 1 (don't drift into these)

- PR 2 — `feat/extract-deal-brief-worker` (real extraction, brief grid)
- PR 3 — `feat/upload-docs-from-brief` (real proposals row + `generate_proposal`)
- PR 4 — `feat/job-events-realtime` (replace scripted narration with Realtime)
- PR 5 — `feat/upload-docs-prospect-dispatch` (auto-create `clients.prospect=true` + dispatch `client_intel_run`)
