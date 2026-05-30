---
name: Apply new migration SQL before dev-server QA
description: When a PR adds a supabase/migrations/*.sql file, prompt Damara to run it in the Supabase SQL editor BEFORE her npm run dev walkthrough — dev hits remote Supabase, no CI between
type: feedback
originSessionId: d7cf0e8a-d835-48f3-b336-22d1fd32e232
---
When a session has new/uncommitted `supabase/migrations/*.sql` files AND the upcoming step is Damara's `npm run dev` QA, the **agent's first action** before saying "ok run dev now" is: surface the migration file path + the exact SQL block, and tell Damara to paste it into the Supabase SQL editor. Only then does QA make sense.

**Why:** On 2026-05-05 (Upload Docs PR #286) Damara hit a 500 from `/api/proposals/uploads` because `public.proposal_uploads` didn't exist on the remote dev DB (`gqqzaphchpedaczatonq`). The agent didn't pre-empt this; the persist route failed mid-QA, and the file was orphaned in Storage. Wasted ~5 minutes diagnosing.

**How to apply:** This applies to boots-proposals because `NEXT_PUBLIC_SUPABASE_URL` in `.env.local` points at the remote project, not a local stack — a new migration file on disk is invisible to the running app until the SQL has been executed against that remote DB. The MCP `apply_migration` is correctly blocked from auto-applying without explicit auth, so the path is: **agent shows the SQL → Damara runs it in Supabase SQL editor → QA proceeds**. Hits again at PR 2 (`extract_deal_brief` `jobs.job_type` CHECK update) and PR 5 (`clients.prospect` column).

**Workflow contract (clarified 2026-05-12, Phase 3 of pipeline redesign):**
1. Agent writes migration SQL to `supabase/migrations/<timestamp>_<name>.sql`.
2. Agent surfaces the SQL block + file path to Damara and STOPS. Do not continue with dependent code work in the same turn.
3. Damara runs the SQL in the Supabase editor against the remote dev DB and reports success.
4. Agent resumes — only after the success report — with the application code that depends on the new schema (dual-write, types, dependent migrations).

The stop point is non-negotiable. Pushing ahead with TypeScript code that references columns that don't yet exist on the remote DB produces typecheck-passes-but-runtime-fails outcomes, which is exactly the trap PR #286 fell into.
