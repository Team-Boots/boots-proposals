# 0B.3 — Copy honesty pass on chat & notes (`fix/clarify-chat-notes-flow-copy`)

**Date:** 2026-05-01
**Author:** Claude
**Scope:** ONLY the chat and notes guide tabs. Card relabels and templates microcopy belong in PR 5, not here.

---

## Context

Today the `/proposals/new/chat` Guide tab tells users an agent pipeline runs (Researcher → Strategist → Writer → Reviewer). It does not. The Boots tab on that page writes `sessionStorage` and routes to a static blank editor at `/new` — **no agent, no extractor, no in-chat client creation**. The Guide tab is therefore actively misleading. The notes Guide has no overt agent-pipeline claim, but its inline microcopy ("I'll find the details and build your proposal") softly implies one, and its structure does not match the chat Guide cadence the architecture doc commits to.

Per `~/.claude/plans/0b-proposal-flow-unified-DRAFT.md` §8, 0B.3 is a pure copy + small-UI pass on the chat and notes Guide tabs. No schema, no behavior change, no route change. The architecture doc explicitly calls out the lie at chat/page.tsx line 96 and asks for "an honest description of extractor + in-chat client creation" — i.e., the **Spine-3 future state**, not today's static-editor reality.

Damara confirmed this trade in the planning round: nothing is live, no real users, follow §3/§8 of the architecture doc verbatim. We are intentionally framing the copy for the world that ships in PR 6b (extractor) + Spine-3 (conversational dispatch). When PR 6b/Spine-3 land, this copy stops being forward-dated and becomes accurate. If those PRs slip, this file is the lever to retighten — not a hidden lie that survives by accident.

The intended outcome: a user opening the chat or notes Guide reads a description that matches what the four-card home (post-PR 5) and the Spine-3 conversational dispatch will actually do. No mention of Researcher/Strategist/Writer/Reviewer. No mention of mid-pipeline strategy approval. Honest about the Deal Brief recap step.

---

## Files to modify (exactly two)

### 1. `app/proposals/new/chat/page.tsx`

Edits are entirely inside the Guide-tab JSX block (lines 71–124). No imports, hooks, handlers, routing, or session-storage logic change.

- **Line 73 heading** — keep "How proposal generation works".
- **Lines 76–80 ("What Boots is going to build")** — keep as-is. Still accurate (describes the artifact, not the engine).
- **Lines 84–98 ("How it works in 3 phases")** — rewrite all three phase items:
  - **Phase 1 — Chat (lines 86–88).** Rewrite to: "Talk it through. Boots asks the right questions, sets up new clients automatically, and drafts when ready." (Maps to architecture doc §3 microcopy for the Chat with Boots card. Describes Spine-3 conversational dispatch.)
  - **Phase 2 — Confirm (lines 90–92).** Rewrite to describe the **Deal Brief recap**: "Boots shows you a Deal Brief — what it heard, what it pulled from your client intel, and what's still uncertain. You approve or edit before anything is drafted." (Maps to Spine-4. Replaces vague "recap card" with the named artifact.)
  - **Phase 3 — Build (lines 94–96).** Replace the agent-pipeline lie. Rewrite to: "Boots drafts your proposal from the approved brief, joining what you said with what it knows about the client. Lands in your editor for final polish." No Researcher/Strategist/Writer/Reviewer language. (Reflects the worker-driven `generate_proposal` job — `boots-proposal-worker`, not `boots-brain`.)
- **Lines 102–105 ("You stay in control the whole time")** — rewrite to drop the "Strategist drafts the angle" mid-pipeline-pause claim. New shape: "Boots pauses for the Deal Brief approval before drafting. No 60-second wait for something you didn't ask for. Every commit is your call."
- **Lines 108–112 ("Industry intelligence built in")** — minor tighten only. Keep the "business brain + industry context + pricing memory" framing; it's still accurate.

### 2. `app/proposals/new/notes/page.tsx`

Damara picked **"match chat treatment"** — restructure the notes Guide tab to use the same three-phase cadence so the two surfaces read consistently. Edits are inside the Guide-tab JSX block (lines 58–121) plus one line of inline microcopy in the Boots tab (line 129).

- **Line 60 heading** — keep "How Notes-to-Proposal works".
- **Lines 63–69 ("What to paste")** — keep. Accurate about input format.
- **Restructure lines 72–95** into a "How it works in 3 phases" block matching the chat page's cadence (same `<ul>` / pill-badge pattern):
  - **Phase 1 — Paste.** "Drop in meeting notes, an email thread, RFP text, or a brain dump. Boots reads it and extracts a Deal Brief — client, scope, timeline, budget, pain points, tone."
  - **Phase 2 — Confirm.** Same Deal Brief recap framing as the chat page (Spine-4): "Boots shows you the Deal Brief and what it pulled from your client intel before drafting. You approve or edit."
  - **Phase 3 — Build.** Same worker framing as chat: "Boots drafts your proposal from the approved brief and lands it in your editor."
- Roll the existing "What Boots is looking for" bullet list (lines 73–86) into Phase 1 as supporting detail — it's a useful enumeration, just under a phase header now.
- Keep "How much is too much?" (lines 89–94) and "Not sure if notes is the right surface?" (lines 97–110) sections.
- **Line 129 microcopy** — replace `"Paste your meeting notes, brain dump, or project description. I'll find the details and build your proposal."` with `"Paste your meeting notes, brain dump, or project description. Boots will extract a Deal Brief and draft from there."`

No changes to: imports, `handleGenerate`, sessionStorage write, route push to `/new`, tab toggle wiring, textarea behavior, word-count helper.

---

## Out of scope for 0B.3 (do NOT bundle)

These are real but belong in PR 5 or later, per the user's instruction and the architecture doc §8/§9 sequencing:

- `app/proposals/new/page.tsx` card relabels (Chat with Boots / Paste Notes / Upload Docs / Build Template) — **PR 5**.
- `app/templates/new/page.tsx` "Manual — not auto-generated" microcopy — **PR 5**.
- `app/generate/page.tsx` agent-pipeline language at lines 76 and 82–118 — survives until **Spine-2** repoints `boots-brain` from proposal sections to client intelligence. Touching it now would conflate phases.
- Catch-all input copy on `/proposals/new` — **PR 5**.

---

## Critical files to re-read at execution time

- `app/proposals/new/chat/page.tsx` — lines 71–124 (Guide tab JSX).
- `app/proposals/new/notes/page.tsx` — lines 58–121 (Guide tab JSX) and line 129 (Boots-tab microcopy).
- `~/.claude/plans/0b-proposal-flow-unified-DRAFT.md` §3 (card microcopy table) and §8 (what 0B.3 changes) — source of truth for the new wording.
- `__tests__/` — grep for any test asserting the literal strings `"Researcher pulls client context"`, `"agent pipeline runs"`, `"Strategist drafts the angle"`, or `"I'll find the details and build your proposal"` before editing. If a snapshot or assertion exists, update it in the same commit.

---

## Verification

```bash
git checkout main && git pull origin main
git checkout -b fix/clarify-chat-notes-flow-copy
# ...edits...
npm run lint && npm run typecheck && npm test && npm run build   # all four must pass
npm run dev
```

Manual checks (browser, signed in):

1. Visit `/proposals/new/chat`. Guide tab opens by default.
   - Confirm: no occurrence of the words **Researcher**, **Strategist**, **Writer agent**, **Reviewer**, **agent pipeline**, **mid-pipeline** anywhere on the page.
   - Confirm: Phase 2 names the **Deal Brief** explicitly.
   - Click "Boots AI" tab → `BootsChatPanel` still mounts; clicking through to generate still routes to `/new` with sessionStorage populated (no behavior change).
2. Visit `/proposals/new/notes`. Guide tab opens by default.
   - Confirm: three-phase block visible, matches chat cadence.
   - Confirm: Boots-tab greeting (line 129) reads the Deal Brief microcopy, not "I'll find the details and build your proposal".
   - Confirm: textarea + Generate Proposal button still work; word counter still updates; route to `/new` after submit unchanged.
3. Grep the codebase one more time post-edit:
   ```bash
   git grep -n "Researcher pulls\|Strategist\|agent pipeline runs\|mid-pipeline" app/proposals/new/
   ```
   Should return zero hits in `app/proposals/new/`. (Hits in `app/generate/` are expected and out of scope.)

End state: chat and notes Guide tabs describe the world Spine-3 + PR 6b will deliver. No code-path or behavior changes. PR opens with diff confined to those two files.
