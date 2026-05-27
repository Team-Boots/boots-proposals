---
name: Five Rituals — Code Transparency & Security
description: Five operational rituals that close the gap between rule and action, established 2026-05-13 after PR 4b V2 editor session shipped slop
type: feedback
originSessionId: 3361bf40-707c-47e8-a166-2b42e81226c2
---
After the PR 4b V2 editor session went off the rails (1500 lines across 13 files before any gate, made-up @dnd-kit version numbers, drip-pushed prep PR that retriggered security re-scan spam, premature ProposalRendererSwitch abstraction, asked Damara to install + dogfood non-compiling code), Damara and I established Five Rituals to fire at the moments rules get skipped. Full text lives in `~/.claude/CLAUDE.md` ("The Five Rituals" section) and `boots-proposals/CLAUDE.md`.

**The rituals:**

1. **Verify-Then-Recommend** — Every external claim (package version, API shape, schema column, RPC name) gets a verification command + citation BEFORE it hits Damara's screen. `npm view`, `ctx7`, `mcp__supabase__list_tables`, `grep`. Format: `@dnd-kit/sortable@8.0.0 (npm view, 2026-05-13)`.

2. **Three-File Batch Ceiling** — Max 3 new-or-modified code files between `npm run lint && npm run typecheck` runs. Doc files exempt. Hard overrides declared upfront, never silent.

3. **Pre-Gate Review Before Request-For-Action** — Launch `boots-pre-gate-reviewer` before asking Damara to install/dogfood/review/approve. Quote its verdict. Fix findings first, or surface as known blocker.

4. **Push-Frequency Budget** — One push per branch. Push triggers GitHub security re-scan that spams Damara even with zero new vulnerabilities. No "prep push" pattern.

5. **One Bundled Handoff Per Branch** — Handoff doc rides in the same commit as the code. No docs-only follow-up commits, no docs-only PRs.

Plus a **Transparency Surface** state block at every session resume/checkpoint (7 lines: Branch, Last gate, Uncommitted, Behind flag, Pushed, Open PR, Next blocker).

**Why:** Memory feedback files existed for every PR 4b failure mode, but they only load into context — they don't fire at the moment of action. Rituals are forcing functions that fire at the action site, not at the loading site. Damara is solo, her time is the scarcest resource, and broken slop costs her more than slow careful work.

**How to apply:**
- At session start: emit the 7-line Transparency Surface block immediately, no preamble.
- Before any factual claim about external state: run the verify command and cite the output.
- Every 3 modified code files (not docs): stop, run lint+typecheck, state result inline.
- Before any "please install/dogfood/approve" message: launch pre-gate-reviewer first.
- Default to one push per branch. Mid-branch pushes need an explicit reason.
- Handoff doc is part of the implementation commit, not a follow-up.

**Enforcement (2026-05-13):** norms only, no PreToolUse hook. Re-evaluate in two weeks. If drift is observable, escalate to a mechanical guardrail.

**Reference:** `docs/handoffs/pr-4b-v2-editor-incomplete-stop-and-verify.md` is the failure post-mortem that triggered this protocol.
