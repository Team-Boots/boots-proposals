# What Broke the Brain Pipeline (and Why the Spinner Got Stuck)

**Date**: February 25, 2026
**Status**: Fixed and deployed

---

## What Happened

You hit "Generate with Boots," the spinner started, and it never stopped. No error message, no proposal — just the spinning dots forever. Meanwhile the brain service on Fly.io was actually crashing and moving on, but the website never got the memo.

## The Root Cause (Plain English)

Think of the brain pipeline like a relay race with 4 runners (Researcher, Strategist, Writer, Reviewer). After each runner finishes their leg, a scorekeeper is supposed to update the scoreboard so the audience (you, watching the spinner) knows what's happening.

**The scorekeeper had a typo on their clipboard.** Every time they tried to update the scoreboard, the system rejected the update because of one bad word in the form. The scorekeeper wrote `now()` (with parentheses) instead of `now` — and the database treated it like a typo and threw the whole update away.

So:
1. Runner 1 (Researcher) finishes — scorekeeper tries to update, rejected
2. The whole race crashes because the scorekeeper error wasn't handled
3. The system marks the race as "failed" in one place (the proposals table)
4. But the scoreboard the audience is watching (agent_runs table) never gets updated
5. The website only checks the scoreboard, not the backup "failed" marker
6. **Result: the audience stares at a blank scoreboard forever**

## Why It Worked Yesterday

It likely worked on runs where the first database insert succeeded (creating the scoreboard entry). The bug only hit on the UPDATE calls that came after. If a run happened to complete fast enough or in a specific sequence, the typo might not have been reached before the pipeline finished. But on any run where multiple progress updates were needed — which is every normal run — it broke.

## What We Fixed (5 Things)

1. **Removed the typo** — took the bad `now()` out of the scorekeeper's clipboard
2. **Made the error handler bulletproof** — even if the scorekeeper fails, the "failed" marker still gets written to the backup location
3. **Made the website check both places** — now the spinner checks the scoreboard AND the backup marker, so it always resolves
4. **Fixed a database rule** — Magic Onboarding was trying to save a "company profile" but the database didn't have that category on its approved list
5. **Better error messages** — when the AI agents return garbled output, we now capture what they actually said so we can debug it

## The Takeaway

This was a one-character bug (`now()` vs `now`) that cascaded into three layers of failure. The original code, the error handling, and the frontend all had gaps that turned a small typo into a completely stuck experience. Now all three layers are patched.
