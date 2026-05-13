# Handoff — Phase 4b V2 proposal editor SHIPPED

**Status:** PR open. V2 editor and renderer behind `NEXT_PUBLIC_PROPOSAL_EDITOR_V2` flag (default off in prod). Local dogfood passed 2026-05-13.

**Predecessor handoff:** `pr-4b-v2-editor-incomplete-stop-and-verify.md` (included in this PR for the full two-session story).

---

## What shipped

V2 proposal editor + renderer that read from `proposals.sections` (the jsonb array dual-written by Phase 3 / 4a / 4a-prime) instead of the 9 hardcoded section columns.

**Editor features:**
- Two-column layout: outline left, form right
- Pinned non-draggable Cover at index 0 (Option B — Cover stays as row metadata, never appears in the `sections` array)
- Drag-reorder via `@dnd-kit` with `PointerSensor` + `KeyboardSensor` + accessible drag handles
- Add / Remove section with confirm dialog
- All 10 `SectionType` variants dispatched
- Inline `SectionAIToolbar` (reused, not reinvented) in every section form that supports AI assist
- `useAutoSave` writes typed save payload; API dual-writes legacy columns via `sectionsToColumns()`
- `SafeHtml` on every user-content render path
- Instrument Serif display font (`--font-display-serif`) for cover + section headers

**What stays the same:**
- Legacy `ProposalEditor` and `ProposalRenderer` untouched
- Flag OFF (default in prod) → legacy code paths run byte-for-byte
- API contract is additive: `body.sections` triggers V2 dual-write; absence falls through to the existing Phase 3 derive block
- No DB migration this PR — `proposals.sections` already exists from Phase 3

---

## Vercel env strategy

Production stays on legacy until PR 4c. To enable V2 anywhere besides local dev, add `NEXT_PUBLIC_PROPOSAL_EDITOR_V2=true` to the relevant Vercel environment:

- **Preview only** — stakeholder previews see V2 in PR deploys; prod unaffected
- **Production** — every user sees V2 (don't flip this until PR 4c)

`NEXT_PUBLIC_*` vars are baked at build time. Flipping requires a redeploy, not just a runtime config change.

---

## Notable decisions

- **`useAutoSave<T = unknown>` parameterized.** Fixed the V2 cast at the type-definition end rather than the call site. Legacy callers (`ProposalEditor`, `ContractEditor`) unaffected — TypeScript infers `T = Record<string,unknown>` at their call sites. Their now-unnecessary `as unknown as Record<string,unknown>` casts are safe cleanup for a future chore PR.
- **`ProposalRendererSwitch` wrapper kept.** The predecessor handoff suggested deleting it as premature abstraction. Audit found it contains non-trivial `recordToSections()` fallback for legacy rows that lack a `sections` array. Inlining would duplicate the fallback at three call sites (`/preview/[id]`, `/proposals/[id]`, `/p/[slug]`).
- **Renderer duplication accepted.** ~140-160 lines of JSX overlap between legacy `ProposalRenderer` and `ProposalRendererV2`. Acceptable interim cost for a flag-gated rollout. PR 4d collapses them.
- **Gray-text readability fix.** Bumped 8 `text-gray-400` instances to `text-gray-600` in the V2 surface. `gray-400` on white fails WCAG AA (~2.8:1 contrast); `gray-600` passes (~4.7:1). Drag handle bumped from `gray-300` to `gray-400` for default visibility. Placeholder text and decorative dividers kept intentionally light per UI affordance hierarchy.
- **Three casts removed.** `as unknown as SectionSourceRow` in `ProposalEditorV2.tsx:96`, `as unknown as Record<string,unknown>` in `ProposalEditorV2.tsx:134`, and `as unknown as SectionSourceRow` in `ProposalRendererSwitch.tsx:45`. The third was a pre-gate-reviewer catch.
- **React 19 `react-hooks/purity` fix.** `SaveBadge` was calling `Date.now()` directly in render. Moved to `useState(() => Date.now())` + `useEffect` with 30s `setInterval` cleanup. Legacy editors have the same pattern; lint didn't flag them (heuristic difference between function declarations vs arrow expressions).

---

## Two-session story

Phase 4b took two sessions:

**Session 1** (predecessor handoff): scaffolded the 13 new files + 7 modifications in one swing, then halted before any gate ran. Damara stopped the session because the previous agent (a) used unverified @dnd-kit version numbers, (b) wrote ~1500 lines before running a single gate, (c) pushed a separate prep PR (#339) that triggered GitHub's security re-scan, (d) asked Damara to install + dogfood code that wasn't compiling.

**Session 2** (this PR): re-audited the disk state via two parallel Explore agents (most of the previous work turned out to be structurally sound — the handoff overstated the damage), verified @dnd-kit versions live on npm (the predecessor's claim that `sortable@10` doesn't exist was wrong — it does), removed 3 `as unknown as` casts, parameterized `useAutoSave<T>`, fixed the React 19 purity violation, installed exact-pinned deps, ran the full gate sequence, ran `boots-pre-gate-reviewer` agent, handed Damara a bundled dogfood script, applied gray-darkening based on her feedback, bundled this PR.

---

## What's next

- **PR 4c (planned)**: flip the read path globally — `NEXT_PUBLIC_PROPOSAL_EDITOR_V2=true` becomes prod default; legacy `ProposalEditor` deprecated for new edits
- **PR 4d (planned)**: delete `ProposalEditor.tsx`, `ProposalRenderer.tsx`, `ProposalRendererSwitch.tsx`, `recordToProposal` (mostly); collapse to a single editor + renderer reading directly from `sections`
- **Cleanup chore (any time)**: remove `data as unknown as Record<string,unknown>` from `ProposalEditor.tsx:132` and `ContractEditor.tsx:95` — they're now unnecessary thanks to the generic `useAutoSave<T>`. Single-file changes, low risk.

---

## Files touched

**New:**
- `components/ProposalEditorV2.tsx` (host)
- `components/ProposalRendererV2.tsx` (sections-array renderer)
- `components/ProposalRendererSwitch.tsx` (flag-aware wrapper + legacy-row fallback)
- `components/sections/shared.ts` (form helper types, default data factory, css class constants)
- `components/sections/{Summary,Problem,Features,Architecture,TechStack,Timeline,Pricing,About,NextSteps,Comparison}Form.tsx` (10 section sub-forms)

**Modified:**
- `app/api/proposals/[id]/route.ts` — `'sections'` added to `MUTABLE_FIELDS`; dual-write via `sectionsToColumns()` when `body.sections` present; legacy derive block untouched when absent
- `app/edit/[id]/page.tsx` — flag-branches between legacy and V2 editor
- `app/proposals/[id]/page.tsx`, `app/preview/[id]/page.tsx`, `app/p/[slug]/page.tsx` — render through `ProposalRendererSwitch`
- `app/layout.tsx` — Instrument Serif from `next/font/google`, exposed as `--font-display-serif`
- `app/globals.css` — `.font-display-serif` utility class
- `lib/types.ts` — added optional `sections?: SectionsArray` to `ProposalRecord`
- `lib/hooks/useAutoSave.ts` — generic `<T = unknown>` parameter
- `package.json` + `package-lock.json` — `@dnd-kit/core@6.3.1`, `@dnd-kit/sortable@10.0.0`, `@dnd-kit/utilities@3.2.2` (exact-pinned)

---

## Verification (dogfooded 2026-05-13)

- **Gates:** lint ✓ typecheck ✓ test (1039 passed, 5 skipped) ✓ build ✓
- **Pre-gate review:** PASS after one cleanup (3rd `as unknown as` cast removed)
- **Dogfood:** V2 editor renders two-column layout with pinned Cover at index 0; drag and keyboard reorder both work; save badge transitions `idle → saving → saved Xs ago`; `/p/<slug>` renders V2 output matching editor order; flag-off reverts to legacy editor with no save-path regression
- **Damara approved** the gray-darkening readability fix

---

## Feedback memories surfaced this session

- `feedback_protected_files_no_bash_workaround.md` — hook blocked `.env.local` flag edit; surfaced one-liner for Damara to apply, no bash workaround
- `feedback_no_unverified_dep_versions.md` — re-verified all three @dnd-kit versions on npm before installing; predecessor's claim about `sortable@10` not existing was wrong
- `feedback_handoff_no_separate_ci.md` — this handoff rides with the PR commit, not a follow-up
- `feedback_five_rituals.md` — three-file batch ceiling override declared upfront in the plan (flag rollout needs N cooperating files); pre-gate-reviewer ran before any ask of Damara; one push for the branch
