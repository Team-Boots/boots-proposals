# Handoff — Phase 3 shipped, Phases 4 + 5 next

**Branch this handoff ships on:** `feat/proposals-sections-array`
**Phase 3 commit:** `1f3787b` (`feat: section registry scaffolding + dual-write (Phase 3)`)
**Plan file (read first):** `~/.claude/plans/for-the-proposal-pipeline-mighty-valley.md`

---

## TL;DR

The proposal-pipeline redesign has shipped Phases 1–3 of a 5-phase plan:

- **Phase 1** (PR #334, merged) — pipeline page groups by attention bucket
- **Phase 2** (PR #335, merged) — proposal detail dynamic TOC + live activity feed
- **Phase 3** (this PR) — `sections jsonb` column + section registry + dual-write on PUT

You're picking up Phases 4 and 5. Phase 4 finishes the escape from the 9-hardcoded-JSONB-columns model (backfill, flip read path, schema-driven editor). Phase 5 drops the legacy columns once the new path soaks.

**Don't redesign anything.** The plan is approved. Your job is to execute Phase 4, then Phase 5, each as its own PR (or small PR chain — see "Slicing" below).

---

## Pre-flight reading (in order)

1. `~/.claude/plans/for-the-proposal-pipeline-mighty-valley.md` — the plan you're executing. Read all five phases.
2. `lib/sections/types.ts` and `lib/sections/registry.ts` — the section model. The "Cover is NOT a section type in Phase 3" caveat at the top of `types.ts` matters for your decisions in Phase 4.
3. `app/api/proposals/[id]/route.ts` — see how dual-write is wired into PUT (lines around the `sectionColumns` allowlist + `recordToSections` call). You'll be adding similar dual-write to the worker and possibly other paths.
4. `docs/architecture/supabase-schema-playbook.md` — `proposals` table starts at line 799. The `sections` column is documented after `signed_pdf_storage_key`. You'll update this file again in Phase 5 when columns are dropped.
5. `components/ProposalEditor.tsx` (600+ lines) and `components/ProposalRenderer.tsx` — what the new editor + renderer will replace.
6. `worker/src/handlers/generate-proposal.ts` — the AI generation path that currently writes legacy columns but NOT `sections`. Phase 4 covers this gap.
7. Memory file `feedback_protected_files_no_bash_workaround.md` — the rule for handling protected files (no Bash bypass).
8. Memory file `feedback_apply_migration_before_qa.md` — the migration workflow contract.

---

## Phase 4 — Backfill, worker coverage, new editor, flip read path

Phase 4 is the largest of the remaining work. Split it into a chain of PRs rather than one mega-PR. Suggested slicing:

### PR 4a — Backfill historical rows + worker dual-write coverage

**Goal:** Every row in `public.proposals` has a non-null `sections` array, regardless of how the row was created.

**Steps:**

1. **One-shot backfill of the 69 existing rows.** The cleanest approach is a TypeScript script that reads rows where `sections IS NULL`, calls `recordToSections(row)` from `lib/sections/registry.ts` (single source of truth — reuse, don't reimplement in SQL), and writes the array back. Put it at `scripts/backfill-proposal-sections.ts` following the existing scripts pattern. Run it locally against the remote DB (Damara's `npm run dev` already points at remote).

   Verification SQL:
   ```sql
   SELECT count(*) AS total,
          count(*) FILTER (WHERE sections IS NOT NULL) AS with_sections
   FROM proposals;
   -- both numbers must match after backfill
   ```

2. **Worker dual-write.** `worker/src/handlers/generate-proposal.ts` writes new proposals after AI generation. Add a `sections` field to the insert payload, derived the same way (`recordToSections(payload)`). Keep the worker's existing per-column writes — dual-write contract is "both, not either."

   Watch out for the Fly worker scale-to-0-during-dev rule from memory `project_upload_docs_pr2.md`: if you're testing the worker locally, scale the prod worker to 0 first or it'll steal your dev jobs.

3. **Audit other save paths.** Run `grep -rln "from('proposals')" app/api/ worker/src/` and verify every `.update()` and `.insert()` that touches section columns also writes `sections`. Candidates to check: `app/api/proposals/[id]/duplicate/route.ts`, anything in `app/api/brain/`, the convert-to-contract path.

**Test plan:**
- Backfill: re-run the script; idempotent (already-populated rows skipped). Spot-check 3 rows for shape correctness against legacy columns.
- Worker: generate a new proposal via the chat flow. Confirm `sections` is populated immediately, not lagging.
- Lint, typecheck, test, build. No new migrations in this PR — just code.

**Held back from this PR:** No UI changes, no read-path changes. Still pure scaffold-hardening.

### PR 4b — New editor behind feature flag

**Goal:** A schema-driven editor that reads from `sections` array (not legacy columns), supports drag-reorder, add-section, remove-section. Behind a feature flag for dogfood.

**Steps:**

1. **Feature flag.** Use whatever flag mechanism the repo already has — search `lib/` for an existing flag helper or env-var convention. If none, a `process.env.NEXT_PUBLIC_SECTION_REGISTRY_EDITOR === 'true'` gate in the page component is enough.

2. **New editor component.** Put it next to the old one (`components/ProposalEditor.tsx` stays). Suggested name `components/ProposalEditorV2.tsx`. It:
   - Reads `proposal.sections` (array) instead of the 9 legacy columns.
   - Renders a draggable outline on the left (use `@dnd-kit` if available — check `package.json` first, don't add without Damara's approval since deps are protected).
   - Renders a schema-driven form in the center based on `SECTION_REGISTRY[section.type]`. Each section type may need its own sub-form component initially — that's fine, the win is the registry, not generic JSON Schema rendering.
   - Has Add Section (dropdown of types from `CANONICAL_SECTION_ORDER`) and Remove Section actions.

3. **Stable section IDs.** Phase 3 regenerates UUIDs on every derive. The new editor must PRESERVE incoming IDs so drag-reorder doesn't break React's `key` prop tracking. When the editor saves, it sends the full array (with preserved IDs) as `body.sections`. Update PUT to accept `sections` from the body when the V2 editor is active (gate by feature flag OR by checking if the request includes `sections`).

4. **Read path flip — gated.** When the flag is ON, the proposal detail page (`app/proposals/[id]/page.tsx`) and renderer (`components/ProposalRenderer.tsx`) read from `proposal.sections` instead of legacy columns. When OFF, they still use legacy. This is the "behind feature flag" part.

**Watch the design-direction open questions** from the plan that become relevant here:

- **Display serif.** The plan suggests Instrument Serif or Fraunces for screen titles. Don't pick yet without Damara's call.
- **AI co-pilot inline annotation vs. existing `SectionAIToolbar` button.** Phase 4 is where this decision lands. Surface both options with mockups before implementing.

**Test plan:**
- With flag OFF: existing editor + renderer work exactly as before. Regression baseline.
- With flag ON: load a proposal, see the schema-driven editor. Drag-reorder a section, save, reload — order persists. Add a section, save, see it in the renderer. Remove a section, save, gone from the renderer.
- Test on a proposal with `template_labels` (renamed sections) and a proposal with `sections_included` filter — both should be honored by the V2 path.

**Held back:** Phase 5 cleanup. Legacy columns stay.

### PR 4c — Flip read path off the feature flag

**Goal:** Make the V2 editor the default for all users. Old editor still exists, unreachable.

**Steps:**

1. Remove the feature-flag gate. V2 editor is the default at `/edit/[id]`.
2. The legacy editor (`components/ProposalEditor.tsx`) becomes unreferenced. **Don't delete it yet** — Phase 5 will.
3. Dogfood for a release. Soak duration is a judgment call — at least a couple of days with active use.

---

## Phase 5 — Drop legacy section columns

**Pre-conditions before starting:**
- PR 4c has soaked. No bug reports tracing to the new read path.
- Every row in `proposals` has a non-null, well-formed `sections` array.
- No code in `app/`, `components/`, `lib/`, `worker/`, `boots-brain/` reads from the 9 legacy columns. Verify with `grep -rln "executive_summary\|problem_section\|about_section" app/ components/ lib/ worker/ boots-brain/ | grep -v test | grep -v 'sections/registry'`. The only acceptable hits should be in `lib/sections/registry.ts` (the registry knows the legacy mapping by design, until Phase 5 strips it).

**Steps:**

1. **Migration.** New file `supabase/migrations/<timestamp>_drop_proposals_legacy_section_columns.sql`:
   ```sql
   ALTER TABLE public.proposals
     DROP COLUMN IF EXISTS executive_summary,
     DROP COLUMN IF EXISTS problem_section,
     DROP COLUMN IF EXISTS features,
     DROP COLUMN IF EXISTS architecture,
     DROP COLUMN IF EXISTS tech_stack,
     DROP COLUMN IF EXISTS timeline,
     DROP COLUMN IF EXISTS pricing,
     DROP COLUMN IF EXISTS about_section,
     DROP COLUMN IF EXISTS next_steps,
     DROP COLUMN IF EXISTS comparison;
   ```

   **This is destructive.** Coordinate with Damara before applying. She runs it in the Supabase editor per the migration workflow. **Take a snapshot of the proposals table first** — Supabase supports point-in-time recovery, but a manual `SELECT * FROM proposals INTO TEMP TABLE proposals_pre_phase5_backup;` (or a CSV export) is cheap insurance.

2. **Schema playbook update** — remove the 10 legacy column rows from the proposals table. Add a note in the `sections` column row that legacy columns were dropped in this migration.

3. **Type cleanup.** `lib/types.ts` — remove the 10 legacy fields from `ProposalData` and `ProposalRecord`. The compiler will surface every call site that still references them.

4. **Registry cleanup.** `lib/sections/registry.ts` — the `legacyColumn` and `legacyName` fields in `SECTION_REGISTRY` become historical. Decide: keep them as documentation (with a comment) or remove. `recordToSections` and `sectionsToColumns` lose their reason to exist — but they're still useful as the array's canonical shape definition. Lean toward keeping the registry, dropping just the legacy-column references.

5. **PUT handler cleanup.** Remove the dual-write block from `app/api/proposals/[id]/route.ts`. The PUT body now writes `sections` directly. `MUTABLE_FIELDS` shrinks accordingly.

6. **Renderer cleanup.** `components/ProposalRenderer.tsx` — already reads from `sections` after Phase 4c, but it may still have legacy fallbacks. Remove them.

7. **Backfill script** at `scripts/backfill-proposal-sections.ts` becomes obsolete. Delete it, or leave with a note.

**Test plan:**
- Migration applied: `SELECT column_name FROM information_schema.columns WHERE table_name = 'proposals' AND column_name IN ('executive_summary', ...);` returns zero rows.
- Build + typecheck — should surface any remaining legacy references. Fix until clean.
- Full e2e: create a new proposal, edit it, share it, sign it, deposit, onboard. Every touchpoint should work without any legacy column references.

---

## Workflow contracts (rules a fresh session won't infer from code)

These are durable rules from CLAUDE.md and memory. Internalize them BEFORE acting.

### Migration workflow

1. Agent writes migration SQL to `supabase/migrations/<timestamp>_<name>.sql`.
2. Agent surfaces the SQL + the file path in chat and **STOPS**.
3. Damara runs the SQL in the Supabase editor against the remote dev DB.
4. Damara reports success.
5. Agent resumes with dependent code.

**The remote DB is shared with dev.** `NEXT_PUBLIC_SUPABASE_URL` in `.env.local` points at `gqqzaphchpedaczatonq.supabase.co`, not a local stack. A migration on disk is invisible to `npm run dev` until SQL has been executed against that remote DB.

### Protected files

CLAUDE.md lists these as protected:
- `supabase/migrations/*`
- `docs/architecture/supabase-schema-playbook.md`
- `.env*`
- `next.config.ts`
- `middleware.ts`
- `vercel.json`
- `.github/workflows/*`
- `.claude/agents/*`
- `package.json`

A PreToolUse hook hard-blocks Write/Edit on these paths. **Do not use Bash heredoc / `awk` / `sed` to route around the hook** — that defeats the design. Surface the content + a one-line command Damara can run in her terminal, then wait.

### Every migration PR updates the schema playbook in the same PR

CLAUDE.md is explicit. Don't ship a migration without the matching playbook update; reviewers will reject.

### Test locally before PR

After local gates pass on a UI-touching change, hold the push. Let Damara verify in `npm run dev` first, then push. Memory: `feedback_test_before_pr.md`.

### Agent runs gate checks

Run `npm run lint && npm run typecheck && npm test && npm run build` yourself before commit. Damara doesn't gate-check — she dogfoods in dev. Memory: `feedback_agent_runs_gate_checks.md`.

### Stage by name, never `git add -A`

There are usually pre-existing untracked files (runbooks, etc.) in the working tree that aren't yours. Always `git add <specific paths>` to keep commits scoped to the change. Memory: implicit in CLAUDE.md.

### Handoffs ride with the PR

This handoff doc is in the Phase 3 commit, not a separate PR. Memory: `feedback_handoff_no_separate_ci.md`. Do the same for any Phase 4 / 5 handoff you write.

---

## Risks and gotchas

### ID stability across saves

Phase 3 regenerates UUIDs every time `recordToSections` runs. Once Phase 4 introduces drag-reorder, you MUST preserve incoming section IDs on save. Pattern: if `body.sections` is set, trust the IDs in it; only fall back to `recordToSections` (which generates fresh IDs) when the body doesn't include the array. Mismatch on this will make React's `key` prop unstable and break drag-reorder UX.

### Worker dual-write gap

`worker/src/handlers/generate-proposal.ts` does NOT dual-write in Phase 3. New AI-generated proposals will have `sections = null` until PR 4a's backfill script catches them OR until you also update the worker (which is the right move in PR 4a). Don't let Phase 4 ship without closing this gap.

### Cover-as-section decision

`SECTION_REGISTRY` deliberately omits a `cover` type — Cover data lives on top-level row columns. The target mockup shows Cover as a draggable outline entry. Phase 4 must decide:

- **Option A:** Promote Cover to a section type. Add `CoverSectionData` to `lib/sections/types.ts` (project_name, client_name, subtitle, ...). `recordToSections` prepends a Cover section. `sectionsToColumns` writes Cover data back to the row columns. The editor sees Cover as draggable.
- **Option B:** Keep Cover as row metadata. The editor renders a special-case Cover entry at index 0, not draggable. The `sections` array stays body-only.

Surface both to Damara with her preference's tradeoffs before coding. Option A is cleaner architecturally but is more refactoring; Option B preserves the Phase 3 boundary and matches the existing renderer's data flow.

### Schema playbook freshness

Every PR in the chain that touches a migration MUST update the playbook in the same PR. CLAUDE.md mandate. Don't let a migration land without its doc-side counterpart.

### React 19 hooks-purity rule

If you write a new hook in Phase 4 (likely for the editor — useSections, useDraggableOutline, etc.), the `react-hooks/purity` rule will catch `Date.now()`, `Math.random()`, `crypto.randomUUID()` calls during render. Capture impure values in effects + state, then derive from stable props/state during render. Phase 2's `ActivityFeed.tsx` fetched-at pattern is the canonical example to copy.

### Supabase MCP `apply_migration` is gated

Don't try to apply migrations via the MCP `apply_migration` tool — it requires explicit auth that Damara hasn't granted broadly. Stick to the workflow (write SQL, surface, she runs).

---

## Verification recipes

### Confirm Phase 3 is functioning correctly (run before starting Phase 4)

```sql
-- All rows that have been edited since Phase 3 deployed should have sections populated.
SELECT count(*) AS total,
       count(*) FILTER (WHERE sections IS NOT NULL) AS with_sections,
       count(*) FILTER (WHERE sections IS NULL) AS without_sections
FROM proposals;
```

```sql
-- Spot-check a freshly-edited proposal — sections should be 9-10 entries, canonical order.
SELECT id, project_name,
       jsonb_array_length(sections) AS section_count,
       sections->0->>'type' AS first_type,
       sections->0->>'label' AS first_label
FROM proposals
WHERE updated_at > now() - interval '1 day'
  AND sections IS NOT NULL
LIMIT 5;
```

### After PR 4a (backfill)

```sql
SELECT count(*) AS total,
       count(*) FILTER (WHERE sections IS NOT NULL) AS with_sections
FROM proposals;
-- Both numbers must match. If not, the backfill missed rows — investigate.
```

### After PR 4b (V2 editor behind flag)

Toggle `NEXT_PUBLIC_SECTION_REGISTRY_EDITOR=true` in `.env.local`, restart dev, load `/edit/<id>`. Drag a section, save, reload, confirm order persists in both the DB array and the rendered output.

### After PR 5 (drop legacy columns)

```sql
SELECT column_name FROM information_schema.columns
WHERE table_name = 'proposals'
  AND table_schema = 'public'
  AND column_name IN (
    'executive_summary', 'problem_section', 'features', 'architecture',
    'tech_stack', 'timeline', 'pricing', 'about_section', 'next_steps',
    'comparison'
  );
-- Must return zero rows.
```

---

## Definition of "Phase 4 done"

- Every proposal row (existing + newly created) has a populated `sections` array.
- The new editor at `/edit/[id]` is the default, reading from `sections`, supporting drag-reorder + add/remove section.
- The renderer at `/p/[slug]` reads from `sections`.
- Existing tests pass; new tests cover the editor's reorder + add/remove flows.
- Damara has dogfooded the new editor for at least a couple of days without bug reports.

## Definition of "Phase 5 done"

- The 10 legacy section columns are dropped from `public.proposals`.
- `lib/types.ts` no longer references them.
- `lib/sections/registry.ts` no longer references them.
- The dual-write block in PUT is removed.
- Schema playbook updated.
- Build is clean; tests pass.
- One full proposal lifecycle (create → edit → share → sign → deposit → onboard) verified working end-to-end with the new path only.

When Phase 5 is done, the mighty-valley plan is complete. The "brutal wizard" is gone — adding a new section type costs one entry in `SECTION_REGISTRY` and one component in the editor, not five layers across five files.
