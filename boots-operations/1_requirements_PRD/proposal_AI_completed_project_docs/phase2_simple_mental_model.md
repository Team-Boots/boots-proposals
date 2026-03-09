# Simple Mental Model 
Think in planes:

✈️ Control Plane (Vercel)
    •    UI
    •    Auth
    •    Validation
    •    Job orchestration
    •    Status + cancellation

🏗 Execution Plane (Worker)
    •    AI calls
    •    Document parsing
    •    Chunking
    •    Retries
    •    Cost tracking
    •    Kill switches

When something explodes, you want to know which plane failed.

That’s operational clarity.


#Claudes new plan after phase 1 disaster

# Phase 2.1+2.2: Docker Worker for 60-Second Proposals                                                                                                                
        2                                                                                                                                                                       
        3 ## Context                                                                                                                                                          
        4                                                                                                                                                                       
        5 The core product promise is: **Upload a PDF → get a professional proposal in 60 seconds.** This currently breaks in production because Vercel Hobby plan enforc     
          es a 10-second function timeout, but Claude API calls take 30-60+ seconds. Phase 1 shipped workarounds (streaming, maxDuration config) that don't actually fix        
          the problem on Hobby.                                                                                                                                               
        6                                                                                                                                                                     
        7 The fix: Move all Claude API work off Vercel into a Docker worker. Vercel stays as the Control Plane (UI, auth, job creation). The worker becomes the Execution
           Plane (Claude calls, document processing). The frontend swaps from streaming fetch to a create-job-then-poll pattern. The existing progress UI stays exactly as-is.
        8
        9 **Nothing changes for the user visually.** Same hero page, same gold spinner, same loading steps. The backend just works now.
       10
       11 ---
       12
       13 ## Step 1: Migration 007 — Jobs table + kill switches
       14
       15 **File:** `supabase/migrations/007_jobs_and_kill_switches.sql`
       16
       17 Create `jobs` table:
       18 ```
       19 - id (uuid, PK, default gen_random_uuid())
       20 - org_id (uuid, FK → organizations, NOT NULL)
       21 - created_by (uuid, FK → auth.users, NOT NULL)
       22 - job_type (text, NOT NULL) — 'generate_proposal' | 'parse_readme'
       23 - status (text, NOT NULL, default 'queued') — 'queued' | 'running' | 'completed' | 'failed' | 'cancelled'
       24 - payload (jsonb, NOT NULL) — input data (notes, readme text, etc.)
       25 - result (jsonb) — output data (proposal JSON)
       26 - error (text) — error message if failed
       27 - estimated_tokens (integer)
       28 - actual_tokens (integer)
       29 - estimated_cost_cents (integer)
       30 - actual_cost_cents (integer)
       31 - claimed_at (timestamptz)
       32 - completed_at (timestamptz)
       33 - created_at / updated_at (timestamptz, with trigger)
       34 ```
       35
       36 Add `ai_enabled` boolean (default true) to `organizations` table.
       37
       38 Create `system_settings` table:
       39 ```
       40 - key (text, PK)
       41 - value (jsonb, NOT NULL)
       42 - updated_at (timestamptz)
       43 ```
       44 Insert row: `key = 'ai_kill_switch'`, `value = '{"enabled": false}'`.
       45
       46 RLS on `jobs`:
       47 - Authenticated users can INSERT where `org_id = active_org_id()`
       48 - Authenticated users can SELECT where `org_id = active_org_id()`
       49 - Authenticated users can UPDATE `status` to 'cancelled' where `org_id = active_org_id()`
       50 - Service role (worker) bypasses RLS via `supabaseAdmin()`
       51
       52 RLS on `system_settings`:
       53 - SELECT for authenticated (read kill switch status)
       54 - No INSERT/UPDATE/DELETE for non-service-role
       55
       56 Create `claim_next_job()` RPC function:
       57 ```sql
       58 CREATE OR REPLACE FUNCTION claim_next_job(p_job_types text[] DEFAULT ARRAY['generate_proposal', 'parse_readme'])
       59 RETURNS uuid AS $$
       60 DECLARE v_job_id uuid;
       61 BEGIN
       62   SELECT id INTO v_job_id FROM jobs
       63   WHERE status = 'queued' AND job_type = ANY(p_job_types)
       64   ORDER BY created_at ASC
       65   LIMIT 1
       66   FOR UPDATE SKIP LOCKED;
       67
       68   IF v_job_id IS NOT NULL THEN
       69     UPDATE jobs SET status = 'running', claimed_at = now(), updated_at = now()
       70     WHERE id = v_job_id;
       71   END IF;
       72
       73   RETURN v_job_id;
       74 END;
       75 $$ LANGUAGE plpgsql SECURITY DEFINER;
       76 ```
       77
       78 **Existing RLS is NOT modified.** Migration 004's `active_org_id()` and `has_role()` helpers remain untouched.
       79
       80 ---
       81
       82 ## Step 2: API routes for job lifecycle
       83
       84 ### 2a: `app/api/jobs/route.ts` — Create a job (POST)
       85
       86 - `requireSession()` for auth (reuse existing pattern from `lib/auth-helpers.ts`)
       87 - Validate `job_type` is 'generate_proposal' or 'parse_readme'
       88 - Validate payload has required fields (`notes` for proposal, `readme` for parse)
       89 - Check org kill switch: query `organizations` for `ai_enabled`
       90 - Check global kill switch: query `system_settings` for `ai_kill_switch`
       91 - Insert into `jobs` table via `createSupabaseServer()` (respects RLS)
       92 - Return `{ id, status: 'queued' }` — **instant response, no timeout risk**
       93
       94 ### 2b: `app/api/jobs/[id]/route.ts` — Poll job status (GET)
       95
       96 - `requireSession()` for auth
       97 - Select job by id (RLS ensures org scoping)
       98 - Return `{ id, status, result, error }`
       99 - When `status === 'completed'`, `result` contains the proposal JSON
      100
      101 ### 2c: `app/api/jobs/[id]/cancel/route.ts` — Cancel a job (POST)
      102
      103 - `requireSession()` for auth
      104 - Update job `status = 'cancelled'` where status in ('queued', 'running')
      105 - Worker checks for cancellation cooperatively
      106
      107 ---
      108
      109 ## Step 3: Worker directory structure
      110
      111 Create `worker/` at project root (NOT monorepo, NOT apps/worker):
      112
      113 ```
      114 worker/
      115   src/
      116     index.ts              # Entrypoint: poll loop + graceful shutdown
      117     config.ts             # Env validation (SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, ANTHROPIC_API_KEY)
      118     db.ts                 # Supabase admin client (service role, bypasses RLS)
      119     jobs.ts               # claim, updateStatus, writeResult, writeError helpers
      120     kill-switch.ts        # Check global + org + job-level cancellation
      121     handlers/
      122       generate-proposal.ts  # SYSTEM_PROMPT + Claude call (moved from app/api/generate-proposal/route.ts)
      123       parse-readme.ts       # SYSTEM_PROMPT + Claude call (moved from app/api/parse-readme/route.ts)
      124     logger.ts             # Structured console logging with job_id context
      125   package.json
      126   tsconfig.json
      127   Dockerfile
      128   .dockerignore
      129   .env.example
      130 ```
      131
      132 ### 3a: `worker/src/index.ts` — Poll loop
      133
      134 ```
      135 while (!shuttingDown) {
      136   const jobId = await claimNextJob()
      137   if (!jobId) { await sleep(2000); continue; }
      138
      139   try {
      140     if (await isKillSwitchActive(jobId)) { markCancelled(jobId); continue; }
      141     const job = await getJob(jobId)
      142     const handler = routeHandler(job.job_type)
      143     const result = await handler(job, checkCancellation)
      144     await writeResult(jobId, result)
      145   } catch (err) {
      146     await writeError(jobId, err)
      147   }
      148 }
      149 ```
      150
      151 - Graceful shutdown on SIGTERM/SIGINT
      152 - `sleep(2000)` between empty polls (not hammering DB)
      153 - Single-threaded for MVP (one job at a time)
      154
      155 ### 3b: `worker/src/handlers/generate-proposal.ts`
      156
      157 - Copy `SYSTEM_PROMPT` from `app/api/generate-proposal/route.ts` (lines 8-98)
      158 - Copy BRAND constants needed (hardcoded for MVP, not shared package)
      159 - Use `@anthropic-ai/sdk` directly (no streaming needed — worker has no timeout)
      160 - `client.messages.create()` (not `.stream()`)
      161 - Parse JSON from response, validate, return
      162 - Check `isJobCancelled()` before Claude call
      163
      164 ### 3c: `worker/src/handlers/parse-readme.ts`
      165
      166 - Copy `SYSTEM_PROMPT` from `app/api/parse-readme/route.ts` (lines 8-96)
      167 - Same pattern as generate-proposal handler
      168 - Check `isJobCancelled()` before Claude call
      169
      170 ### 3d: `worker/src/kill-switch.ts`
      171
      172 Three checks:
      173 1. **Global**: `SELECT value FROM system_settings WHERE key = 'ai_kill_switch'` → if `enabled === true`, refuse
      174 2. **Org**: `SELECT ai_enabled FROM organizations WHERE id = $orgId` → if `false`, refuse
      175 3. **Job**: `SELECT status FROM jobs WHERE id = $jobId` → if `cancelled`, abort
      176
      177 ### 3e: `worker/package.json`
      178
      179 Dependencies: `@anthropic-ai/sdk`, `@supabase/supabase-js`, `zod`
      180 Scripts: `build` (tsc), `start` (node dist/index.js), `dev` (tsx src/index.ts)
      181
      182 ### 3f: `worker/Dockerfile`
      183
      184 ```dockerfile
      185 FROM node:20-alpine
      186 WORKDIR /app
      187 COPY package*.json ./
      188 RUN npm ci --production
      189 COPY dist/ ./dist/
      190 CMD ["node", "dist/index.js"]
      191 ```
      192
      193 ### 3g: `docker-compose.yml` (project root)
      194
      195 ```yaml
      196 services:
      197   worker:
      198     build: ./worker
      199     env_file: ./worker/.env
      200     restart: unless-stopped
      201 ```
      202
      203 ---
      204
      205 ## Step 4: Modify existing API routes
      206
      207 ### 4a: `app/api/generate-proposal/route.ts` — Becomes job creator
      208
      209 Replace entire file (~192 lines → ~40 lines):
      210 - `requireSession()` for auth
      211 - Validate `notes` from body
      212 - Check kill switches
      213 - Insert job with `job_type: 'generate_proposal'`, `payload: { notes }`
      214 - Return `{ id, status: 'queued' }`
      215
      216 The `SYSTEM_PROMPT` is removed from this file (it lives in the worker now).
      217
      218 ### 4b: `app/api/parse-readme/route.ts` — Becomes job creator
      219
      220 Replace entire file (~150 lines → ~40 lines):
      221 - `requireSession()` for auth
      222 - Validate `readme` from body
      223 - Check kill switches
      224 - Insert job with `job_type: 'parse_readme'`, `payload: { readme }`
      225 - Return `{ id, status: 'queued' }`
      226
      227 ---
      228
      229 ## Step 5: Frontend changes
      230
      231 ### 5a: `lib/jobs.ts` — New polling utility
      232
      233 ```typescript
      234 export async function pollJobUntilDone(jobId: string, intervalMs = 1500, maxMs = 120000): Promise<{ result?: any; error?: string }> {
      235   const deadline = Date.now() + maxMs;
      236   while (Date.now() < deadline) {
      237     const res = await fetch(`/api/jobs/${jobId}`);
      238     const job = await res.json();
      239     if (job.status === 'completed') return { result: job.result };
      240     if (job.status === 'failed') return { error: job.error || 'Job failed' };
      241     if (job.status === 'cancelled') return { error: 'Job was cancelled' };
      242     await new Promise(r => setTimeout(r, intervalMs));
      243   }
      244   return { error: 'Job timed out' };
      245 }
      246 ```
      247
      248 ### 5b: `components/ProposalEditor.tsx` — Replace fetch functions
      249
      250 **`fetchGenerateProposal()` (lines 272-303)** — Replace with:
      251 ```typescript
      252 async function fetchGenerateProposal(inputNotes: string): Promise<Record<string, unknown> | null> {
      253   const createRes = await fetch('/api/generate-proposal', {
      254     method: 'POST',
      255     headers: { 'Content-Type': 'application/json' },
      256     body: JSON.stringify({ notes: inputNotes }),
      257   });
      258   if (!createRes.ok) {
      259     const err = await createRes.json().catch(() => ({ error: 'Request failed' }));
      260     alert(`Generate error: ${err.error}`);
      261     return null;
      262   }
      263   const { id } = await createRes.json();
      264   const { result, error } = await pollJobUntilDone(id);
      265   if (error) { alert(`Generate error: ${error}`); return null; }
      266   return result;
      267 }
      268 ```
      269
      270 **`handleParseReadme()` (lines 240-269)** — Replace fetch with:
      271 ```typescript
      272 const res = await fetch('/api/parse-readme', {
      273   method: 'POST',
      274   headers: { 'Content-Type': 'application/json' },
      275   body: JSON.stringify({ readme }),
      276 });
      277 if (!res.ok) { /* same error handling */ return; }
      278 const { id } = await res.json();
      279 const { result, error } = await pollJobUntilDone(id);
      280 if (error) { alert(`Parse error: ${error}`); return; }
      281 // result is the parsed proposal data — merge same as before
      282 ```
      283
      284 **Everything else stays identical:**
      285 - `LOADING_STEPS` array (line 26-31) — no change
      286 - `isProcessing` flag (line 109) — no change
      287 - Loading overlay with gold spinner (lines 953-969) — no change
      288 - `loadingStep` timer (lines 125-134) — no change
      289 - `processFile()` (lines 326-377) — no change (still calls extract-text on Vercel first, then fetchGenerateProposal)
      290
      291 ---
      292
      293 ## Step 6: Housekeeping
      294
      295 ### 6a: `.gitignore` — Add worker entries
      296 ```
      297 worker/node_modules
      298 worker/dist
      299 ```
      300
      301 ### 6b: `vercel.json` — Remove maxDuration for job-creator routes
      302 Remove `maxDuration: 60` from `generate-proposal` and `parse-readme` (they now return instantly). Keep `maxDuration: 60` on `extract-text` and `generate-contra
          ct` (those still do real work on Vercel for now).
      303
      304 ---
      305
      306 ## Files Summary
      307
      308 **New files (11):**
      309 1. `supabase/migrations/007_jobs_and_kill_switches.sql`
      310 2. `app/api/jobs/route.ts`
      311 3. `app/api/jobs/[id]/route.ts`
      312 4. `app/api/jobs/[id]/cancel/route.ts`
      313 5. `lib/jobs.ts`
      314 6. `worker/src/index.ts`
      315 7. `worker/src/config.ts`
      316 8. `worker/src/db.ts`
      317 9. `worker/src/jobs.ts`
      318 10. `worker/src/kill-switch.ts`
      319 11. `worker/src/handlers/generate-proposal.ts`
      320 12. `worker/src/handlers/parse-readme.ts`
      321 13. `worker/src/logger.ts`
      322 14. `worker/package.json`
      323 15. `worker/tsconfig.json`
      324 16. `worker/Dockerfile`
      325 17. `worker/.dockerignore`
      326 18. `worker/.env.example`
      327 19. `docker-compose.yml`
      328
      329 **Modified files (4):**
      330 1. `app/api/generate-proposal/route.ts` — 192 lines → ~40 lines (job creator)
      331 2. `app/api/parse-readme/route.ts` — 150 lines → ~40 lines (job creator)
      332 3. `components/ProposalEditor.tsx` — Replace `fetchGenerateProposal` and `handleParseReadme` internals only
      333 4. `.gitignore` — Add worker entries
      334 5. `vercel.json` — Remove maxDuration for 2 routes
      335
      336 **NOT modified (existing RLS, auth, UI stays intact):**
      337 - `supabase/migrations/001-006` — untouched
      338 - `lib/auth-helpers.ts` — reused as-is
      339 - `lib/supabase.ts` — reused as-is
      340 - `app/api/extract-text/route.ts` — stays on Vercel
      341 - `app/api/generate-contract/route.ts` — deferred to Phase 2.2.5
      342 - All UI components, styling, progress overlay — zero changes
      343
      344 ---
      345
      346 ## Execution Order
      347
      348 ```
      349 1. Migration 007 (database foundation)
      350 2. Worker package setup (package.json, tsconfig, config, db, logger)
      351 3. Worker core (jobs.ts, kill-switch.ts, index.ts)
      352 4. Worker handlers (generate-proposal.ts, parse-readme.ts)
      353 5. API routes (POST /api/jobs, GET /api/jobs/[id], POST /api/jobs/[id]/cancel)
      354 6. Modify generate-proposal route (job creator)
      355 7. Modify parse-readme route (job creator)
      356 8. Frontend polling utility (lib/jobs.ts)
      357 9. Frontend changes (ProposalEditor.tsx)
      358 10. Docker files (Dockerfile, docker-compose.yml)
      359 11. Housekeeping (.gitignore, vercel.json)
      360 ```
      361
      362 Steps 2-4 can happen in parallel. Steps 5-7 can happen in parallel. Steps 8-9 are sequential.
      363
      364 ---
      365
      366 ## Verification
      367
      368 1. **Apply migration**: `supabase db push` or run SQL directly
      369 2. **Start worker locally**: `cd worker && npm install && npm run dev`
      370 3. **Start Next.js**: `npm run dev` (in project root)
      371 4. **Test end-to-end**: Upload a PDF → verify job created in `jobs` table → verify worker claims and processes → verify result written → verify frontend displa
          ys proposal
      372 5. **Test kill switch**: Set `ai_enabled = false` on org → verify job creation is refused
      373 6. **Test cancellation**: Create job → cancel before worker claims → verify status is 'cancelled'
      374 7. **Test error handling**: Send invalid payload → verify proper error in UI
      375 8. **Run existing tests**: `npm run test` to verify no regressions

⏺ The plan is written. Here's the summary:
                                                       
  6 steps, ~19 new files, 5 modified files, zero UI changes.
                                                                                                                                                                                
  The core flow: Migration creates jobs table + kill switches → API routes become thin job creators that return instantly → Docker worker polls for jobs, calls Claude API with
  no timeout constraints → frontend polls job status instead of reading a stream → same gold spinner, same loading steps, same 60-second experience.                            
                                                                                                                                                                              
  Existing RLS, auth, and all UI components are completely untouched.                                                                                                         

────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 Ready to code?                                        

 Here is Claude's plan:                                                                                                                                                         
╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 Phase 2.1+2.2: Docker Worker for 60-Second Proposals                                                                                                                           
                                                                                                                                                                              
 Context                                                                                                                                                                      

 The core product promise is: Upload a PDF → get a professional proposal in 60 seconds. This currently breaks in production because Vercel Hobby plan enforces a 10-second
 function timeout, but Claude API calls take 30-60+ seconds. Phase 1 shipped workarounds (streaming, maxDuration config) that don't actually fix the problem on Hobby.

 The fix: Move all Claude API work off Vercel into a Docker worker. Vercel stays as the Control Plane (UI, auth, job creation). The worker becomes the Execution Plane (Claude
 calls, document processing). The frontend swaps from streaming fetch to a create-job-then-poll pattern. The existing progress UI stays exactly as-is.

 Nothing changes for the user visually. Same hero page, same gold spinner, same loading steps. The backend just works now.

 ---
 Step 1: Migration 007 — Jobs table + kill switches

 File: supabase/migrations/007_jobs_and_kill_switches.sql

 Create jobs table:
 - id (uuid, PK, default gen_random_uuid())
 - org_id (uuid, FK → organizations, NOT NULL)
 - created_by (uuid, FK → auth.users, NOT NULL)
 - job_type (text, NOT NULL) — 'generate_proposal' | 'parse_readme'
 - status (text, NOT NULL, default 'queued') — 'queued' | 'running' | 'completed' | 'failed' | 'cancelled'
 - payload (jsonb, NOT NULL) — input data (notes, readme text, etc.)
 - result (jsonb) — output data (proposal JSON)
 - error (text) — error message if failed
 - estimated_tokens (integer)
 - actual_tokens (integer)
 - estimated_cost_cents (integer)
 - actual_cost_cents (integer)
 - claimed_at (timestamptz)
 - completed_at (timestamptz)
 - created_at / updated_at (timestamptz, with trigger)

 Add ai_enabled boolean (default true) to organizations table.

 Create system_settings table:
 - key (text, PK)
 - value (jsonb, NOT NULL)
 - updated_at (timestamptz)
 Insert row: key = 'ai_kill_switch', value = '{"enabled": false}'.

 RLS on jobs:
 - Authenticated users can INSERT where org_id = active_org_id()
 - Authenticated users can SELECT where org_id = active_org_id()
 - Authenticated users can UPDATE status to 'cancelled' where org_id = active_org_id()
 - Service role (worker) bypasses RLS via supabaseAdmin()

 RLS on system_settings:
 - SELECT for authenticated (read kill switch status)
 - No INSERT/UPDATE/DELETE for non-service-role

 Create claim_next_job() RPC function:
 CREATE OR REPLACE FUNCTION claim_next_job(p_job_types text[] DEFAULT ARRAY['generate_proposal', 'parse_readme'])
 RETURNS uuid AS $$
 DECLARE v_job_id uuid;
 BEGIN
   SELECT id INTO v_job_id FROM jobs
   WHERE status = 'queued' AND job_type = ANY(p_job_types)
   ORDER BY created_at ASC
   LIMIT 1
   FOR UPDATE SKIP LOCKED;

   IF v_job_id IS NOT NULL THEN
     UPDATE jobs SET status = 'running', claimed_at = now(), updated_at = now()
     WHERE id = v_job_id;
   END IF;

   RETURN v_job_id;
 END;
 $$ LANGUAGE plpgsql SECURITY DEFINER;

 Existing RLS is NOT modified. Migration 004's active_org_id() and has_role() helpers remain untouched.

 ---
 Step 2: API routes for job lifecycle

 2a: app/api/jobs/route.ts — Create a job (POST)

 - requireSession() for auth (reuse existing pattern from lib/auth-helpers.ts)
 - Validate job_type is 'generate_proposal' or 'parse_readme'
 - Validate payload has required fields (notes for proposal, readme for parse)
 - Check org kill switch: query organizations for ai_enabled
 - Check global kill switch: query system_settings for ai_kill_switch
 - Insert into jobs table via createSupabaseServer() (respects RLS)
 - Return { id, status: 'queued' } — instant response, no timeout risk

 2b: app/api/jobs/[id]/route.ts — Poll job status (GET)

 - requireSession() for auth
 - Select job by id (RLS ensures org scoping)
 - Return { id, status, result, error }
 - When status === 'completed', result contains the proposal JSON

 2c: app/api/jobs/[id]/cancel/route.ts — Cancel a job (POST)

 - requireSession() for auth
 - Update job status = 'cancelled' where status in ('queued', 'running')
 - Worker checks for cancellation cooperatively

 ---
 Step 3: Worker directory structure

 Create worker/ at project root (NOT monorepo, NOT apps/worker):

 worker/
   src/
     index.ts              # Entrypoint: poll loop + graceful shutdown
     config.ts             # Env validation (SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, ANTHROPIC_API_KEY)
     db.ts                 # Supabase admin client (service role, bypasses RLS)
     jobs.ts               # claim, updateStatus, writeResult, writeError helpers
     kill-switch.ts        # Check global + org + job-level cancellation
     handlers/
       generate-proposal.ts  # SYSTEM_PROMPT + Claude call (moved from app/api/generate-proposal/route.ts)
       parse-readme.ts       # SYSTEM_PROMPT + Claude call (moved from app/api/parse-readme/route.ts)
     logger.ts             # Structured console logging with job_id context
   package.json
   tsconfig.json
   Dockerfile
   .dockerignore
   .env.example

 3a: worker/src/index.ts — Poll loop

 while (!shuttingDown) {
   const jobId = await claimNextJob()
   if (!jobId) { await sleep(2000); continue; }

   try {
     if (await isKillSwitchActive(jobId)) { markCancelled(jobId); continue; }
     const job = await getJob(jobId)
     const handler = routeHandler(job.job_type)
     const result = await handler(job, checkCancellation)
     await writeResult(jobId, result)
   } catch (err) {
     await writeError(jobId, err)
   }
 }

 - Graceful shutdown on SIGTERM/SIGINT
 - sleep(2000) between empty polls (not hammering DB)
 - Single-threaded for MVP (one job at a time)

 3b: worker/src/handlers/generate-proposal.ts

 - Copy SYSTEM_PROMPT from app/api/generate-proposal/route.ts (lines 8-98)
 - Copy BRAND constants needed (hardcoded for MVP, not shared package)
 - Use @anthropic-ai/sdk directly (no streaming needed — worker has no timeout)
 - client.messages.create() (not .stream())
 - Parse JSON from response, validate, return
 - Check isJobCancelled() before Claude call

 3c: worker/src/handlers/parse-readme.ts

 - Copy SYSTEM_PROMPT from app/api/parse-readme/route.ts (lines 8-96)
 - Same pattern as generate-proposal handler
 - Check isJobCancelled() before Claude call

 3d: worker/src/kill-switch.ts

 Three checks:
 1. Global: SELECT value FROM system_settings WHERE key = 'ai_kill_switch' → if enabled === true, refuse
 2. Org: SELECT ai_enabled FROM organizations WHERE id = $orgId → if false, refuse
 3. Job: SELECT status FROM jobs WHERE id = $jobId → if cancelled, abort

 3e: worker/package.json

 Dependencies: @anthropic-ai/sdk, @supabase/supabase-js, zod
 Scripts: build (tsc), start (node dist/index.js), dev (tsx src/index.ts)

 3f: worker/Dockerfile

 FROM node:20-alpine
 WORKDIR /app
 COPY package*.json ./
 RUN npm ci --production
 COPY dist/ ./dist/
 CMD ["node", "dist/index.js"]

 3g: docker-compose.yml (project root)

 services:
   worker:
     build: ./worker
     env_file: ./worker/.env
     restart: unless-stopped

 ---
 Step 4: Modify existing API routes

 4a: app/api/generate-proposal/route.ts — Becomes job creator

 Replace entire file (~192 lines → ~40 lines):
 - requireSession() for auth
 - Validate notes from body
 - Check kill switches
 - Insert job with job_type: 'generate_proposal', payload: { notes }
 - Return { id, status: 'queued' }

 The SYSTEM_PROMPT is removed from this file (it lives in the worker now).

 4b: app/api/parse-readme/route.ts — Becomes job creator

 Replace entire file (~150 lines → ~40 lines):
 - requireSession() for auth
 - Validate readme from body
 - Check kill switches
 - Insert job with job_type: 'parse_readme', payload: { readme }
 - Return { id, status: 'queued' }

 ---
 Step 5: Frontend changes

 5a: lib/jobs.ts — New polling utility

 export async function pollJobUntilDone(jobId: string, intervalMs = 1500, maxMs = 120000): Promise<{ result?: any; error?: string }> {
   const deadline = Date.now() + maxMs;
   while (Date.now() < deadline) {
     const res = await fetch(`/api/jobs/${jobId}`);
     const job = await res.json();
     if (job.status === 'completed') return { result: job.result };
     if (job.status === 'failed') return { error: job.error || 'Job failed' };
     if (job.status === 'cancelled') return { error: 'Job was cancelled' };
     await new Promise(r => setTimeout(r, intervalMs));
   }
   return { error: 'Job timed out' };
 }

 5b: components/ProposalEditor.tsx — Replace fetch functions

 fetchGenerateProposal() (lines 272-303) — Replace with:
 async function fetchGenerateProposal(inputNotes: string): Promise<Record<string, unknown> | null> {
   const createRes = await fetch('/api/generate-proposal', {
     method: 'POST',
     headers: { 'Content-Type': 'application/json' },
     body: JSON.stringify({ notes: inputNotes }),
   });
   if (!createRes.ok) {
     const err = await createRes.json().catch(() => ({ error: 'Request failed' }));
     alert(`Generate error: ${err.error}`);
     return null;
   }
   const { id } = await createRes.json();
   const { result, error } = await pollJobUntilDone(id);
   if (error) { alert(`Generate error: ${error}`); return null; }
   return result;
 }

 handleParseReadme() (lines 240-269) — Replace fetch with:
 const res = await fetch('/api/parse-readme', {
   method: 'POST',
   headers: { 'Content-Type': 'application/json' },
   body: JSON.stringify({ readme }),
 });
 if (!res.ok) { /* same error handling */ return; }
 const { id } = await res.json();
 const { result, error } = await pollJobUntilDone(id);
 if (error) { alert(`Parse error: ${error}`); return; }
 // result is the parsed proposal data — merge same as before

 Everything else stays identical:
 - LOADING_STEPS array (line 26-31) — no change
 - isProcessing flag (line 109) — no change
 - Loading overlay with gold spinner (lines 953-969) — no change
 - loadingStep timer (lines 125-134) — no change
 - processFile() (lines 326-377) — no change (still calls extract-text on Vercel first, then fetchGenerateProposal)

 ---
 Step 6: Housekeeping

 6a: .gitignore — Add worker entries

 worker/node_modules
 worker/dist

 6b: vercel.json — Remove maxDuration for job-creator routes

 Remove maxDuration: 60 from generate-proposal and parse-readme (they now return instantly). Keep maxDuration: 60 on extract-text and generate-contract (those still do real
 work on Vercel for now).

 ---
 Files Summary

 New files (11):
 1. supabase/migrations/007_jobs_and_kill_switches.sql
 2. app/api/jobs/route.ts
 3. app/api/jobs/[id]/route.ts
 4. app/api/jobs/[id]/cancel/route.ts
 5. lib/jobs.ts
 6. worker/src/index.ts
 7. worker/src/config.ts
 8. worker/src/db.ts
 9. worker/src/jobs.ts
 10. worker/src/kill-switch.ts
 11. worker/src/handlers/generate-proposal.ts
 12. worker/src/handlers/parse-readme.ts
 13. worker/src/logger.ts
 14. worker/package.json
 15. worker/tsconfig.json
 16. worker/Dockerfile
 17. worker/.dockerignore
 18. worker/.env.example
 19. docker-compose.yml

 Modified files (4):
 1. app/api/generate-proposal/route.ts — 192 lines → ~40 lines (job creator)
 2. app/api/parse-readme/route.ts — 150 lines → ~40 lines (job creator)
 3. components/ProposalEditor.tsx — Replace fetchGenerateProposal and handleParseReadme internals only
 4. .gitignore — Add worker entries
 5. vercel.json — Remove maxDuration for 2 routes

 NOT modified (existing RLS, auth, UI stays intact):
 - supabase/migrations/001-006 — untouched
 - lib/auth-helpers.ts — reused as-is
 - lib/supabase.ts — reused as-is
 - app/api/extract-text/route.ts — stays on Vercel
 - app/api/generate-contract/route.ts — deferred to Phase 2.2.5
 - All UI components, styling, progress overlay — zero changes

 ---
 Execution Order

 1. Migration 007 (database foundation)
 2. Worker package setup (package.json, tsconfig, config, db, logger)
 3. Worker core (jobs.ts, kill-switch.ts, index.ts)
 4. Worker handlers (generate-proposal.ts, parse-readme.ts)
 5. API routes (POST /api/jobs, GET /api/jobs/[id], POST /api/jobs/[id]/cancel)
 6. Modify generate-proposal route (job creator)
 7. Modify parse-readme route (job creator)
 8. Frontend polling utility (lib/jobs.ts)
 9. Frontend changes (ProposalEditor.tsx)
 10. Docker files (Dockerfile, docker-compose.yml)
 11. Housekeeping (.gitignore, vercel.json)

 Steps 2-4 can happen in parallel. Steps 5-7 can happen in parallel. Steps 8-9 are sequential.

 ---
 Verification

 1. Apply migration: supabase db push or run SQL directly
 2. Start worker locally: cd worker && npm install && npm run dev
 3. Start Next.js: npm run dev (in project root)
 4. Test end-to-end: Upload a PDF → verify job created in jobs table → verify worker claims and processes → verify result written → verify frontend displays proposal
 5. Test kill switch: Set ai_enabled = false on org → verify job creation is refused
 6. Test cancellation: Create job → cancel before worker claims → verify status is 'cancelled'
 7. Test error handling: Send invalid payload → verify proper error in UI
 8. Run existing tests: npm run test to verify no regressions
