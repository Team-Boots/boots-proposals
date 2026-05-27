---
name: no-silent-fallbacks
description: Never introduce silent fallbacks or placeholder values in server-side code paths — fail loudly on missing config
type: feedback
---

Never replace a runtime safety check (throw on missing env var) with a silent fallback (return placeholder value) to fix a build problem. Build-time and runtime are different environments with different requirements.

**Why:** On March 16, 2026, a placeholder fallback for missing Supabase env vars was introduced to fix CI prerender failures. When Vercel env vars later became corrupted, every API route silently connected to `https://placeholder.supabase.co` instead of crashing with a clear error. This caused hours of debugging and a production outage during pilot.

**How to apply:** When fixing build/CI failures related to env vars or config:
1. Identify whether the failing code path runs at build time or runtime
2. If build-time only (e.g., SSG prerender of client components), a placeholder/default is acceptable
3. If runtime (API routes, server components, admin clients), the code MUST throw with a clear error message
4. Never use a single shared getter for both — split into separate functions (e.g., `getBrowserSupabaseUrl` vs `requireSupabaseUrl`)
