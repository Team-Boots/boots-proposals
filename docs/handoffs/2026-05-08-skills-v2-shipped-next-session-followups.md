# Skills v2 shipped — follow-ups for next session

**Date:** 2026-05-08
**Branch shipped:** `feat/proposal-skills`
**Status:** v1 (chip strip + routing) and v2 (AI prompt injection) merged together as one PR.

---

## What's live after this PR

- `user_skills` table with both v1 (routing) and v2 (intelligence) columns + RLS.
- `/proposals/new` Skills row with chips, `+ New skill`, starter suggestions for empty orgs.
- 4-tab creator dialog: **Basics / Instructions / Template / Voice**.
- Active skill state flows through sessionStorage to all 4 path pages (chat, notes, upload, template) and renders a "Powered by skill" chip on each.
- Skill `instructions` + `voice_notes` are injected into `/api/chat` and `/api/proposals/draft-section` system prompts.
- Skill `template_skeleton` is included in `/api/chat` system prompt **only in template-builder mode**; omitted in builder/proposal-chat to keep the cache small (the brain pipeline is the right consumer for skeletons).
- Skill data is plumbed into `/api/generate-proposal` job payload (`skill_id`, `skill_name`, `skill_instructions`, `skill_voice_notes`, `skill_template_skeleton`).
- Tier limits: Free 3 skills, Starter 10, Pro/Enterprise unlimited.

---

## Open follow-ups (priority order)

### 1. Edit a skill (P0 — UX gap Damara flagged at end of session)

- The right-click menu on a skill chip currently has Pin / Delete only.
- Need an **Edit** option that re-opens `SkillCreatorDialog` pre-filled with the existing skill's fields and routes the save to `PATCH /api/skills/[id]` instead of `POST /api/skills`.
- The PATCH handler already accepts every v2 field correctly (`app/api/skills/[id]/route.ts`); the dialog just needs an `editing?: Skill` mode that swaps the submit verb and method.
- Lift the existing prefill prop into a fuller `editing: Skill` mode rather than the lightweight `prefill?: { name, target, seed_prompt, emoji }` it has today.
- Acceptance: open existing skill → edit any tab field → save → DB row reflects change → chip re-renders new emoji/name without page reload.

### 2. Brain pipeline consumes the skill payload (P0 — skill currently NO-OP for full proposal generation)

- The `/api/generate-proposal` route writes `skill_id`, `skill_instructions`, `skill_voice_notes`, `skill_template_skeleton` into the job payload (file: `app/api/generate-proposal/route.ts`).
- The Python brain service at `boots-brain.fly.dev` has not been updated to read these keys yet. So when the user goes Notes → Generate Proposal → /new, the rendered output is **not** shaped by the skill — it falls back to org_brain only.
- Update path:
  - In `boots-brain/src/...` (Python service, separate repo or subdir), wherever the proposal-generation prompt is assembled, read the new payload keys and prepend an "Active Skill" section to the prompt — same shape as `lib/skills/prompt-injection.ts` `buildSkillSystemFragment()`.
  - When `skill_template_skeleton` is set, instruct the model to render into that exact structure rather than the generic Boots default.
  - Acceptance: generate a proposal with a skill that has a custom skeleton — output sections match the skeleton's headers.

### 3. Skill bug found at QA (FIXED in this PR — verification step for next session)

- During QA Damara observed her dev DB row showed every v2 column (`instructions`, `template_skeleton`, `voice_notes`, `scope_industry`, `scope_service_id`) as NULL despite filling all tabs in the dialog.
- Root cause: `app/api/skills/route.ts` POST handler was the v1 version — the zod schema accepted v2 fields but the `.insert({...})` call dropped them silently. Same drift in PATCH.
- Fixed in this PR by adding the 5 v2 fields to both the POST insert payload and the PATCH update mapping.
- **Verification step for next session:** ask Damara to (a) delete her existing "Smart Proposals" skill (which has NULLs), (b) recreate it, (c) inspect the row in Supabase to confirm `instructions`/`template_skeleton`/`voice_notes` columns are now populated.

### 4. Auto-suggest skills by scope (P2 — schema is in, UI isn't)

- The migration adds `scope_industry` + `scope_service_id` columns and indexes for these.
- Today they're saved on the skill but not consumed anywhere.
- Use case: when the user starts a chat about a client whose `industry` matches a skill's `scope_industry`, auto-bubble that skill as a "Try this skill?" suggestion in the chat panel.
- Implementation: extend `/api/skills/suggest` (currently returns starter suggestions for empty orgs) with a query mode that takes `industry` / `service_id` and returns matching skills. Then surface in `BootsChatPanel` when the conversation context includes a known client.

### 5. Skill template_skeleton → sections_config parser (P2 — deferred from v2)

- When the user invokes a `target=template` skill with a skeleton, the chat-driven template builder currently asks Boots to extract sections from the skeleton at runtime — works, but burns a chat round-trip.
- A deterministic markdown-header parser (H2/H3 → `sections_config[]`) would let the template builder pre-populate the section list at mount, no AI call needed.
- Pure utility — no external dependency. ~30 lines + tests. Skipped in this PR to keep blast radius small.

### 6. Audit log review (P3 — verify event quality)

- New audit events emitted: `skill.created`, `skill.updated`, `skill.deleted`, `skill.invoked_in_chat`, plus `generate_proposal.requested` now includes `skill_id`/`skill_name`.
- Spot-check after a few real uses: are these the events Damara actually wants in the log, or is `skill.invoked_in_chat` too chatty (fires on every message, not every skill activation)?

---

## Files of interest for the next session

| Concern | File |
|---|---|
| Skill type + zod | `lib/skills/types.ts` |
| Server prompt injection | `lib/skills/prompt-injection.ts` |
| Client active-skill helpers | `lib/skills/launch-handler.ts` |
| Creator dialog | `components/skills/SkillCreatorDialog.tsx` |
| Chip strip | `components/skills/SkillsRow.tsx` |
| Chat injection | `app/api/chat/route.ts` (search `skill_id`) |
| Brain payload plumbing | `app/api/generate-proposal/route.ts` (search `skill_id`) |
| Section-draft injection | `app/api/proposals/draft-section/route.ts` (search `skill_id`) |
| Migrations | `supabase/migrations/20260513000000_add_user_skills.sql`, `20260513120000_add_user_skills_intelligence.sql` |
| Schema doc (canonical) | `docs/architecture/supabase-schema-playbook.md` (search `user_skills`) |

---

## Don't redo

- Don't add a markdown editor library (monaco / codemirror). The plain monospace textarea in v2 is intentional — keeps the bundle small. Revisit only if real users complain about editing 12k-char skeletons.
- Don't make skills per-user. We chose org-shared with the same RLS shape as `templates`/`clients` — divergence here would be the only such pattern in the codebase.
- Don't add a "Test this skill" sandbox button to the creator. The "Powered by skill" chip + chatting in builder mode is already the iteration loop.
