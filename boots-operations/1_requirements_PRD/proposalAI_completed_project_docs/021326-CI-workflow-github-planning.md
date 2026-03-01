# CI Workflow Document - GITHUB DEPLOYMENT BEST PRACTICES

Current Setup
deploy.yml (Ghost Schema Deploy Pipeline)
Triggered on push to main when these paths change:
supabase/migrations/**
boots-brain/**
app/**
components/**
lib/\*\*
Job Purpose What it deploys  
sync-types Generate TypeScript types from Supabase None
check-brain-changes Path filter for boots-brain None
deploy-brain Deploy Python brain service boots-brain (Fly.io) only

##pr.yml – Runs npm ci and npm run build on PRs.

#Gaps and Misconfigurations

1. Node worker (boots-proposal-worker) not in CI
   -Current state: The Node worker in worker/ is not part of any workflow:
   -worker/ is not in paths, so worker/-only pushes do not trigger the deploy workflow.
   -There is no deploy step for boots-proposal-worker.
   -Impact: Changes to generate-proposal, extract-text, or parse-readme require manual deploys.

   -Fix: Add worker/\*\* to paths and a job to deploy the worker (e.g. cd worker && flyctl deploy --remote-only) when worker/ changes.

2. Path coverage for worker/
   -Current state: worker/ is not in on.push.paths, so pushes that only touch worker/ do not run the deploy pipeline.
   -Impact: No types sync and no deploy for worker-only changes.
   -Fix: Include worker/\*\* in the paths filter.

3. Other paths not in paths
   -Excluded: middleware.ts, next.config.ts, package.json, scripts/, etc.
   -Impact: Changes to these only trigger CI if another listed path also changes; otherwise the pipeline does not run at all.
   -Assessment: Acceptable if Vercel’s GitHub integration deploys on every push to main and you are fine with no types sync on these changes.

4. Supabase migrations
   -Current state: Migrations are not run by CI; comment says they are applied via Supabase MCP.
   -Impact: If someone pushes code that expects a migration before that migration is applied, you can get schema mismatches.
   -Mitigation: Keep a strict process: apply migrations first (via MCP or dashboard), then merge code. Types from CI reflect the live DB, not pending migrations.

5. PR pipeline: no tests
   -Current state: PR pipeline runs npm ci and npm run build, but not npm test.
   -Impact: Broken tests can land on main.
   -Fix: Add npm test (and optionally cd boots-brain && pytest if you want Python tests in PRs).

6. Required GitHub secrets
   Supabase: SUPABASE_ACCESS_TOKEN, SUPABASE_DB_PASSWORD, SUPABASE_PROJECT_ID
   Fly.io: FLY_API_TOKEN
   Both Supabase and Fly tokens must be set for the relevant GitHub repo.

#System Communication

System Deploys Via Needs
Vercel (Next.js) GitHub integration on push Env vars in Vercel (including BOOTS_BRAIN_URL, BRAIN_API_SECRET)
Supabase Manual / MCP Project config, migrations, redirect URLs
boots-brain (Fly.io) CI when boots-brain/\*\* changes FLY_API_TOKEN, secrets via sync-secrets.sh
boots-proposal-worker (Fly.io) Manual only Same secrets, but no CI deploy

##Recommended changes
-Add a deploy step for the Node worker in CI when worker/ changes.
-Add worker/\*\* to the deploy workflow’s paths.
-Add npm test to the PR workflow.
-Document clearly that migrations must be applied before merging code that depends on them.
-inIf you want, I can propose concrete workflow edits (patches for deploy.yml and pr.yml) to implement these changes.

#Summary of Changes

##1. CI pipeline

###deploy.yml
-Added worker/** to the paths filter so worker changes trigger CI.
-Included middleware.ts, next.config.ts, package.json, and package-lock.json in paths.
-Introduced check-changes job to detect changes in both boots-brain/ and worker/.
-Added deploy-worker job to deploy boots-proposal-worker when worker/** changes.
-Renamed check-brain-changes to check-changes and wired it to both deploy jobs.

###pr.yml
Added npm test -- --run so tests run on every PR.

##2. Deployment guide (docs/DEPLOYMENT_GUIDE.md)

-Product overview (purpose, features, stack).
-Architecture overview (Vercel, Supabase, boots-brain, boots-proposal-worker, Stripe).
-Pre-pilot checklist (GitHub secrets, Supabase, Google OAuth, Vercel env vars, Fly.io, Stripe, invite codes).
-Go-live checklist in order (infra → secrets → deploy → verification).
-Deployment practices (migrations first, type sync, no manual schema edits, etc.).
-“When you make a change” reference table.
-CI/CD pipeline description (PR and Deploy flows).
-Post-launch checks.

##3. Pre-pilot checklist (go-live-prep/PRE_PILOT_CHECKLIST.md)

-Short checklist for config verification.
-Smoke test steps.
-Sign-off section.

##4. Docs update (docs/README.md)

-Linked to DEPLOYMENT_GUIDE.md and updated deployment notes.
-Note: Some tests in proposals-onboarding.test.tsx fail because PortalHeader is not fully mocked. That can cause the PR pipeline to fail until those tests or mocks are fixed. If you’d like, I can help update those tests next.

#Auth, Pilot Invites, and Magic Onboarding Fix Plan

1. Google OAuth Fix (401 invalid_client / "OAuth client was not found")

Root cause: The error indicates the OAuth client in Supabase does not match a valid client in Google Cloud Console. This is a configuration issue, not an application code bug.

Required steps (manual, in Supabase and Google Cloud Console):

A. Google Cloud Console

Go to Google Cloud Console > APIs & Services > Credentials

Create OAuth 2.0 Client ID (or verify existing one):

Application type: Web application

Name: e.g. Boots Proposals Web

Authorized JavaScript origins:
https://boots-proposals.vercel.app
http://localhost:3000 (for local dev)

Authorized redirect URIs:

Get from Supabase Dashboard: Auth > Providers > Google — copy the callback URL shown there (format: https://<project-ref>.supabase.co/auth/v1/callback)
Add this exact URL to Google Cloud Console
Copy the Client ID and Client Secret

B. Supabase Dashboard

Go to Authentication > Providers > Google
Enable Google provider
Paste Client ID and Client Secret from Google Cloud
Redirect URLs (Supabase): Authentication > URL Configuration
Site URL: https://boots-proposals.vercel.app
Add to Redirect URLs: https://boots-proposals.vercel.app/auth/callback

C. Optional code safeguard

If some Google Workspace orgs block sign-in, add explicit email scope in app/(public)/login/page.tsx:

options: {
redirectTo: `${window.location.origin}/auth/callback`,
scopes: 'https://www.googleapis.com/auth/userinfo.email',
},

2. Pilot Invite Codes — Fix and Public Launch Prep

Current state:
Email signup: invite code validated in app/api/auth/signup/route.ts (atomic claim + signup)
Google signup: OAuth callback → /signup/complete → user enters code → POST /api/auth/google-complete
Invite codes live in invite_codes table (BOOTS-PILOT-001 through 010); single-use

Tasks:
Task

Description

Verify Google flow

Ensure /signup/complete is reachable after Google callback. Add /signup/complete to PUBLIC_PATHS if users without session ever land there (e.g. callback failure). Current flow: session is set before redirect — no change needed unless edge cases found.
Add more codes
Document: run SQL in Supabase to add BOOTS-PILOT-011+ as needed (see go-live-prep/021826-complete-priority-0-invite-code-gating-summary.md)
Public launch toggle
Add env var NEXT_PUBLIC_REQUIRE_INVITE_CODE (default: true). When false: signup and Google-complete skip invite validation; login unchanged. Implement in signup route and google-complete route.

Flow diagram:

flowchart TB
subgraph EmailSignup [Email Signup]
A1[Signup Form] --> A2{Invite Required?}
A2 -->|Yes| A3[Validate code in signup API]
A2 -->|No| A4[Skip validation]
A3 --> A5[Create account]
A4 --> A5
end
subgraph GoogleSignup [Google Signup]
G1[OAuth Callback] --> G2{Has invite?}
G2 -->|No| G3[Redirect to /signup/complete]
G2 -->|Yes| G4[/proposals]
G3 --> G5[Enter code, POST google-complete]
G5 --> G4
end

3. Magic Onboarding (Website Scrape → Org Brain)

Current architecture:
components/MagicOnboarding.tsx: shown on /proposals when completed_onboarding is false
app/api/brain/onboard/route.ts: proxies to boots-brain
boots-brain/main.py: /onboard_company — Jina Reader scrape + Claude Haiku extraction → org_brain + agent_runs
Realtime subscriptions on agent_runs and org_brain drive live UI updates

Tasks:

Task
Description
Env verification
Ensure BOOTS_BRAIN_URL (default: https://boots-brain.fly.dev) and BRAIN_API_SECRET are set in Vercel production. Sync script should mirror these to Fly.io.
Error handling

If /api/brain/onboard returns 502 (brain unreachable), MagicOnboarding.tsx already shows "Failed to start scan". Add retry button and clearer messaging: "Brain service starting — retry in 30s."

Jina Reader fallback
Jina Reader (https://r.jina.ai/{url}) may rate-limit or fail. Consider adding a user-facing message when HTTP != 200: "This website couldn't be scraped. Try a different URL or enter details manually."
Skip option

Verify "Skip for now" in MagicOnboarding correctly sets completed_onboarding via PATCH /api/org and dismisses the modal.

Test flow
E2E: new user → /proposals → MagicOnboarding → enter URL → scan → review → save → brain populated.

#Summary of Files to Change

File Change
app/(public)/login/page.tsx
(Optional) Add email scope to Google OAuth options
app/api/auth/signup/route.ts

When NEXT_PUBLIC_REQUIRE_INVITE_CODE=false, skip invite validation
app/api/auth/google-complete/route.ts
When invite not required, auto-succeed for new Google users
components/MagicOnboarding.ts
Improve 502/retry messaging; ensure skip flow works

go-live-prep/
Add doc: INVITE_GATING_PUBLIC_LAUNCH.md with env toggle instructions
Implementation Order
Google OAuth — Configuration in Supabase + Google Cloud (manual, no code). Test login.
Pilot invites — Add NEXT_PUBLIC_REQUIRE_INVITE_CODE toggle and document; verify existing flow.
Magic onboarding — Verify env vars, improve error UX, regression test.
