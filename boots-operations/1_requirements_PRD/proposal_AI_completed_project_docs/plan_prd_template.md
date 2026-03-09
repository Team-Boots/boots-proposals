# [Project Name] — Phase [X] PRD

**Status**: AUTHORITATIVE
**Goal**: [One sentence goal for this phase]

---

## What Exists Today

### Working
- [List working features]

### Not Working / Missing
- [List gaps this phase addresses]

### Database / Infrastructure Foundation
- [List what's already in place that this phase builds on]

---

## Testing Infrastructure

> **IMPORTANT**: Fill this section BEFORE writing any phase details.
> Claude Code reads this first and knows tests are required from the start.

### Framework & Tools
- **Unit/Integration**: [vitest / jest]
- **E2E** (if applicable): [playwright / cypress]
- **Test location**: `__tests__/` mirroring source structure
- **Run command**: `npm test`
- **Verbose run**: `npm test -- --reporter=verbose`
- **Single file run**: `npm test -- __tests__/[path].test.ts`

### Test Rules (Claude Code Must Follow These)
1. Every new source file with logic gets a corresponding test file
2. Tests are written IN THE SAME STEP as the feature, not after
3. Every test file must include: happy path, error case, edge case (minimum)
4. Tests must pass before moving to the next task
5. No `.skip()` or `.todo()` without a written justification in a comment
6. After writing tests, run them and show the output

### Test File Naming Convention
```
Source: app/api/billing/checkout/route.ts
Test:   __tests__/api/billing/checkout.test.ts

Source: lib/usage.ts
Test:   __tests__/lib/usage.test.ts

Source: components/UpgradePrompt.tsx
Test:   __tests__/components/UpgradePrompt.test.tsx
```

---

## Phase [X.1] — [Name] (Week [N])

**Goal**: [One sentence]

### Features

#### [Feature 1 Name]
- [Requirement]
- [Requirement]
- [Requirement]

**Tests required** (`__tests__/[path].test.ts`):
| # | Test Case | Type |
|---|---|---|
| 1 | [Happy path description] | unit |
| 2 | [Error case description] | unit |
| 3 | [Edge case description] | unit |
| 4 | [Integration scenario] | integration |

#### [Feature 2 Name]
- [Requirement]
- [Requirement]

**Tests required** (`__tests__/[path].test.ts`):
| # | Test Case | Type |
|---|---|---|
| 1 | [Happy path description] | unit |
| 2 | [Error case description] | unit |
| 3 | [Auth failure case] | integration |

### Phase [X.1] Exit Criteria
- [ ] [Functional criterion 1]
- [ ] [Functional criterion 2]

### Phase [X.1] Test Deliverables
- [ ] `__tests__/[file1].test.ts` — [N] tests, all passing
- [ ] `__tests__/[file2].test.ts` — [N] tests, all passing
- [ ] Full suite passes: `npm test` returns 0 exit code
- [ ] No regressions in existing tests

### Phase [X.1] Claude Code Prompts

**Step 1 prompt:**
```
BUILD: [Feature 1]

Requirements:
- [Req 1]
- [Req 2]

Test requirements in `__tests__/[path].test.ts`:
1. [Test case 1]
2. [Test case 2]
3. [Test case 3]

After building, run `npm test -- __tests__/[path].test.ts --reporter=verbose`
Show me results. Do not proceed until all tests pass.
```

**Step 2 prompt:**
```
BUILD: [Feature 2]

Requirements:
- [Req 1]

Test requirements in `__tests__/[path].test.ts`:
1. [Test case 1]
2. [Test case 2]

After building, run `npm test -- __tests__/[path].test.ts --reporter=verbose`
Show me results. Do not proceed until all tests pass.
```

**Phase checkpoint prompt:**
```
Phase [X.1] is complete. Run the full test suite:
npm test -- --reporter=verbose

Show me:
1. Total tests, passed, failed
2. Any failures with file paths
3. List of all test files and how many tests each has

Do not start Phase [X.2] until everything passes.
```

---

## Phase [X.2] — [Name] (Week [N])

> **Copy the same structure from Phase X.1 above:**
> Features -> Tests required per feature -> Exit criteria -> Test deliverables -> Claude Code prompts

---

## Phase [X.3] — [Name] (Week [N])

> Same structure

---

## Phase [X.4] — [Name] (Week [N])

> Same structure.
> This is typically the polish/onboarding phase.
> Add E2E tests here for full user journeys.

### E2E Test Deliverables (Phase X.4 only)
- [ ] E2E: New user signup -> onboarding -> first action
- [ ] E2E: Free user hits limit -> sees upgrade -> upgrades (if billing exists)
- [ ] E2E: [Other critical user journey]
- [ ] E2E test location: `e2e/[journey-name].spec.ts`

---

## Out of Scope
- [Feature 1] (Phase Y)
- [Feature 2] (Phase Y)

---

## Technical Decisions

### [Decision 1]
**Decision**: [Choice]. [Why].

### [Decision 2]
**Decision**: [Choice]. [Why].

---

## Risk & Mitigation

### Risk: [Description]
**Mitigation**: [Plan]
**Test coverage**: [Which tests catch this if it happens]

### Risk: Breaking existing functionality during build
**Mitigation**: Full test suite runs between phases. Every step includes tests. No phase is complete until all tests pass.

---

## Success Metrics
1. [Metric 1]
2. [Metric 2]
3. **Test health**: [N]+ automated tests, all passing, covering every API route and critical flow

---

## Final Checklist (Before Marking Phase Complete)

```
[ ] All features from all sub-phases are built
[ ] All test deliverables from all sub-phases exist
[ ] `npm test` passes with 0 failures
[ ] `npm run typecheck` passes
[ ] `npm run lint` passes
[ ] No `.skip()` or `.todo()` tests without justification
[ ] E2E tests pass (if applicable)
[ ] Test audit completed (review what's tested vs. what's missing)
```
