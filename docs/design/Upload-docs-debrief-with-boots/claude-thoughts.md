# PRD — Upload Docs Flow (Boots Portal)

**Status:** Ready for engineering
**Owner:** Damara
**Branch (suggested):** `feat/upload-docs-flow`
**Related architecture docs:** `proposal-flow-unified.md` §3, §4, §6 · `2026-04-29-operations-brain.md` "Killer UI flow"
**Visual reference:** `Upload Docs.html` (interactive prototype in this project)

---
Here's the full picture:                                                                   
                                                                                             
  Spine Status                       
                                                                                             
  ┌─────────────────────────────────┬────────────────────────────────────────────────────┐   
  │              Spine              │                       Status                       │
  ├─────────────────────────────────┼────────────────────────────────────────────────────┤   
  │ Phase 0 DB hardening            │ ✅ Done                                            │ 
  ├─────────────────────────────────┼────────────────────────────────────────────────────┤
  │ Phase 1 UI (Brain, command      │ ✅ Done                                            │   
  │ center, proposals two-pane)     │                                                    │   
  ├─────────────────────────────────┼────────────────────────────────────────────────────┤   
  │ Spine-1 — read-only client      │ ✅ Done (PR #256)                                  │   
  │ intel dossier                   │                                                    │ 
  ├─────────────────────────────────┼────────────────────────────────────────────────────┤   
  │ Spine-2 — full client intel     │ ✅ Done, plus May 3 polish (approve/reject writing │ 
  │ pipeline (migration + 6 worker  │  to memory, confidence pill, stage chip)           │   
  │ handlers + HITL UI)             │                                                    │ 
  ├─────────────────────────────────┼────────────────────────────────────────────────────┤
  │ Spine-3 — conversational client │ 🔶 Code written, all checks green, never           │ 
  │  dispatch (chat → auto-create   │ committed. Branch:                                 │   
  │ client → research)              │ feat/conversational-client-dispatch                │
  ├─────────────────────────────────┼────────────────────────────────────────────────────┤   
  │ Spine-4 — Deal Brief review +   │ ❌ Not started                                     │ 
  │ confidence %                    │                                                    │   
  ├─────────────────────────────────┼────────────────────────────────────────────────────┤ 
  │ Spine-5 — Proposal risk flags   │ ❌ Not started                                     │   
  ├─────────────────────────────────┼────────────────────────────────────────────────────┤ 
  │ Spine-6 — Client decision page  │ ❌ Not started                                     │
  │ /c/[slug]                       │                                                    │   
  └─────────────────────────────────┴────────────────────────────────────────────────────┘
                                                                                             
  Why Spine-3 Stalled                                                                      
                                     
  You stopped the session because the trust surface wasn't what you expected. Four open      
  design questions are documented in
  docs/handoffs/spine-3-shipped-trust-surface-regressions.md:                                
                                                                                           
  - Q1 — Is real-time agent narration ("researcher → writer → etc") actually a requirement   
  for this pipeline, or were you remembering the Python /generate flow? It was never built 
  for the JS worker chain.                                                                   
  - Q2 — Should approved findings be editable/removable, or stay read-only (Spine-1        
  decision)?                                                                                 
  - Q3 — Per-finding approve/reject visibility bug. The May 3 commits appear to have fixed 
  this.                                                                                      
  - Q4 — Chat dispatch dead zone: after "Boots is researching X" card, chat goes silent. This
   is a concrete ~1-PR fix (poll the run from the dispatch card).                 

  Also unclear: the 4 P0 bugs from the May 2 handoff (cancel button + withRunFailure wrapper, JSON repair, redirect fix, poll
  timeout guard) — none have an explicit matching commit. Worth a 5-minute grep to confirm whether they shipped or are still
  open.

  PRD Gaps

  Client portal login — No PRD exists. This is your highest-risk surface: public URL, no org auth, external users,
  signature/acceptance flow, potentially payment. It needs a full PRD (auth model, what buyer sees, signature, expiry, security
  model) before a single line of code.

  Upload notes (Notes to Proposal) — Only sketched at a high level in proposal-flow-unified.md. No spec for which worker job
  handles it, what schema changes are needed, or how it differs from the chat path.

  Proposal debrief — I don't know what you mean by this. Could be:
  1. The Deal Brief review (Spine-4) — partially spec'd in proposal-flow-unified.md
  2. A pre-send quality review of the draft
  3. A post-close retrospective on won/lost deals

  Each is a meaningfully different product. What did you have in mind?

  My Recommendation

  Yes, write PRDs before building these. Specifically:

  1. Client portal login needs a full PRD — security decisions made wrong here are hard to undo.
  2. Upload notes needs at least a spec section added to proposal-flow-unified.md.
  3. Proposal debrief needs definition before anything else.

  For Spine-3 specifically — it's not a PRD gap, it's four unanswered design questions. Answer Q1 and Q2 in this conversation and
   I can commit and PR the branch the same day.

  What does "proposal debrief" mean to you, and do you want to work through the Spine-3 Q1/Q2 decisions now?