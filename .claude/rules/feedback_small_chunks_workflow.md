---
name: small-chunks-workflow
description: Damara wants to work in small chunks — one feature at a time, branch/PR/commit discipline
type: feedback
---

Work in small, focused chunks. One feature or fix per branch, per PR, per commit cycle. Do not batch multiple changes into a single session or PR.

**Why:** The March 16 incident involved merging multiple PRs rapidly in a single session (dependency pinning, CI changes, build fixes, e2e tests) which made it hard to isolate root cause when things broke. Damara explicitly committed to branch/PR/commit discipline going forward.

**How to apply:**
1. One logical change per branch
2. Verify each change works before moving to the next
3. Never rush multiple PRs through in sequence without verifying each one in production
4. If a fix requires touching a shared utility (like lib/supabase.ts), consider the blast radius across all callers before changing
