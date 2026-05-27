---
name: Don't scaffold large surfaces before running gates
description: Build incrementally with gate checks every few files; never write 1000+ lines and ask Damara to install/dogfood code that hasn't compiled
type: feedback
originSessionId: df43a2ee-de19-435e-a9fc-2c8319fc0e85
---
When building anything larger than a few files, run `npm run typecheck` after the first file or two — not after the 13th. Catching a type error in file 1 saves you from copy-pasting the same mistake into files 2-12.

The same rule applies to dep additions: never ask Damara to install a package as a precondition for typecheck. The order is: pick exact verified version → install yourself if pre-approved (via the AskUserQuestion route) → typecheck → keep building. Asking her to install BEFORE you know the code compiles puts her on the critical path for your own debugging.

**Why:** In the Phase 4b session I scaffolded ProposalEditorV2 + 10 section sub-forms + ProposalRendererV2 + a switch wrapper + page changes + API change + font setup all before running a single gate. Then I asked Damara to install three `@dnd-kit` packages with version numbers I'd made up. She had nothing to dogfood — just a promise that "once you install I'll see what breaks." That made me a bottleneck on her time instead of the other way around. She was already exhausted; this was the move that broke trust for the session.

**How to apply:** Default cadence is build 1–3 files → `npm run typecheck` → fix → continue. For UI changes that depend on a not-yet-installed dep, install first (with verified version, per `feedback_no_unverified_dep_versions.md`), then build incrementally. The "ship 1500 lines and pray" pattern is forbidden even when the user says "work without stopping" — that directive is about clarifying questions, not about skipping gates.
