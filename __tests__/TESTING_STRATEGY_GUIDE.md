# Testing Strategy Guide for Claude Code Projects

**Purpose**: Stop testing from being an afterthought. This guide gives you exact steps and prompts to make Claude Code write tests alongside features — not after the fact when everything is broken.

---

## The Core Problem

Your PRDs define **what** to build and **exit criteria** to verify it works. But exit criteria are manual checklists ("can a user sign up?"). They don't produce automated tests. Claude Code reads your PRD, builds the feature, and moves on. Nobody told it to write tests because the PRD didn't require them.

**The fix**: Testing becomes a deliverable in every phase of your PRD, with specific test types and counts defined upfront.

---

## The Three Rules

### Rule 1: Every Feature Gets a Test Requirement in the PRD

Not "run npm test before deploy." Specific test deliverables per feature.

**Bad (what your Phase 3 PRD does now):**
```
### Exit Criteria
- [ ] Unauthenticated user can visit `/`, understand the product, sign up
- [ ] Protected routes redirect to `/login`
```

**Good (what it should say):**
```
### Exit Criteria
- [ ] Unauthenticated user can visit `/`, understand the product, sign up
- [ ] Protected routes redirect to `/login`

### Test Deliverables
- [ ] Unit tests: middleware route matching (8-10 test cases covering public routes, protected routes, authenticated redirects)
- [ ] Integration test: signup API -> profile + org creation -> redirect
- [ ] Integration test: login -> session -> protected route access
- [ ] Test file locations: `__tests__/middleware.test.ts`, `__tests__/auth-flow.test.ts`
```

### Rule 2: Tests Are Built BEFORE or WITH the Feature, Never After

When you direct Claude Code step by step, the prompt for each step must include the test requirement. Not as a separate step later.

**Bad workflow:**
```
Step 1: "Build the middleware"
Step 2: "Build the signup page"
Step 3: "Build the login page"
Step 4: "Now write tests for everything"   <-- Claude has moved on mentally, tests are shallow
```

**Good workflow:**
```
Step 1: "Build the middleware AND its unit tests. The tests go in __tests__/middleware.test.ts. Test these cases: [list them]"
Step 2: "Build the signup page AND its integration test. Test the full flow: form submit -> API call -> profile created -> redirect"
```

### Rule 3: Claude Code Must Run the Tests and Confirm They Pass Before Moving On

Don't just tell Claude to write tests. Tell it to run them and show you the results.

**Add this to every build prompt:**
```
After writing the code and tests, run `npm test -- --reporter=verbose` and show me the results. Do not move to the next task until all tests pass.
```

---

## How to Prompt Claude Code at Each Phase

These are copy-paste prompts you modify for your specific project. Use them when you're directing Claude step by step.

### Prompt Template: Feature + Tests Together

```
BUILD: [Feature name]

Requirements:
- [Requirement 1]
- [Requirement 2]

Test requirements:
- Unit tests in `__tests__/[feature].test.ts`
- Test cases:
  1. [Happy path]
  2. [Edge case]
  3. [Error case]
  4. [Boundary case]

After building, run `npm test -- [test file path] --reporter=verbose` and show me results.
Do not proceed until all tests pass.
```

### Prompt Template: API Route

```
BUILD: [API route path]

Functionality:
- [What it does]
- [Auth requirements]
- [Input validation]
- [Response format]

Test requirements in `__tests__/api/[route-name].test.ts`:
1. Returns correct response with valid input
2. Returns 401 for unauthenticated requests
3. Returns 400/422 for invalid input (test each validation rule)
4. Returns 403 when user hits tier limit (if applicable)
5. Handles database errors gracefully

Run tests after building. All must pass before moving on.
```

### Prompt Template: UI Page/Component

```
BUILD: [Page/Component name]

Requirements:
- [Layout/content requirements]
- [User interactions]
- [API calls it makes]
- [Error states]

Test requirements in `__tests__/components/[name].test.tsx`:
1. Renders without crashing
2. Displays correct content/data
3. [Specific interaction] triggers [expected behavior]
4. Shows error state when API fails
5. Shows loading state during API call

Run tests after building. All must pass before moving on.
```

---

## When to Use Parallel Agents vs. 1:1

### Use 1:1 (Your Current Workflow) When:
- Building a new feature from scratch
- The feature has complex business logic (like tier enforcement, billing webhooks)
- You need to understand what's being built as it happens
- The feature touches auth, payments, or data integrity

**This is your bread and butter. Keep doing it. Just add test requirements to each prompt.**

### Use Parallel Agents When:
- You have a STABLE feature that needs test coverage added after the fact
- You need to run a test suite while continuing to build
- You want one agent writing integration tests while you work on the next feature with another

**How to set up parallel testing with Claude Code:**

You can use Claude Code's background tasks or run multiple terminal sessions.

**Agent 1 (your main session):** Building the next feature with tests.
**Agent 2 (separate session or Task tool):** Running the full test suite, reporting failures.

**Practical example:**
```
Terminal 1 (you + Claude Code): Building Phase 3.2 tier enforcement + tests
Terminal 2 (Claude Code task): "Run the full test suite for Phase 3.1 work. Report any failures with file paths and line numbers. Do not fix anything — just report."
```

### Use Parallel Agents for Test Review:
After completing a phase, spin up a second agent specifically to AUDIT the tests:
```
"Review all test files in __tests__/. For each test file:
1. List what's tested
2. List what's NOT tested but should be (missing edge cases, error paths)
3. Rate coverage as: thorough / adequate / gaps
Report findings. Do not write any code."
```

---

## Test Types Cheat Sheet

Use this to decide what test types each feature needs. Not every feature needs all types.

### Unit Tests (fastest, most tests here)
- Pure functions (formatCurrency, calculateUsage, validateEmail)
- Middleware route matching logic
- Utility/helper functions
- Data transformation logic
- **Tool**: vitest
- **Speed**: Milliseconds per test
- **When to write**: WITH the feature, same prompt

### Integration Tests (medium speed, critical paths)
- API routes (request -> database -> response)
- Auth flows (signup -> session -> access)
- Webhook handlers (Stripe event -> database update)
- Form submission -> API -> UI update
- **Tool**: vitest + test utilities (supertest or similar for API routes)
- **Speed**: Seconds per test
- **When to write**: WITH the feature, same prompt

### End-to-End Tests (slowest, fewest, highest confidence)
- Full user journeys: "stranger signs up, creates proposal, hits free limit, sees upgrade prompt"
- Payment flows: "user upgrades via Stripe, plan changes, limits update"
- **Tool**: Playwright or Cypress
- **Speed**: 10-30 seconds per test
- **When to write**: AFTER a phase is complete, as a verification pass
- **Note**: Don't start here. Get unit + integration right first.

### What Gets Which Type

| Feature Type | Unit | Integration | E2E |
|---|---|---|---|
| Utility function | YES | no | no |
| API route | maybe | YES | no |
| Middleware | YES | YES | no |
| UI component | YES | maybe | no |
| Full user flow | no | no | YES |
| Webhook handler | maybe | YES | no |
| Database query | no | YES | no |
| Auth flow | no | YES | YES |
| Payment flow | no | YES | YES |

---

## The "Test Contract" You Add to Every PRD

Copy this section into every PRD you write, then fill in the specifics per phase.

```markdown
## Testing Requirements

### Test Infrastructure
- Framework: [vitest / jest / playwright / etc.]
- Test location: `__tests__/` mirroring `app/` structure
- Run command: `npm test`
- CI: Tests must pass before merge/deploy

### Per-Phase Test Deliverables
Each phase must deliver:
1. Unit tests for all new utility functions and logic
2. Integration tests for all new API routes
3. Updated tests for any modified existing code
4. All tests passing before phase is marked complete

### Test Counts (minimums)
- Phase X.1: [N] unit tests, [N] integration tests
- Phase X.2: [N] unit tests, [N] integration tests
- Phase X.3: [N] unit tests, [N] integration tests
- Phase X.4: [N] integration tests, [N] E2E tests

### Definition of Done (applies to every phase)
- [ ] All new code has corresponding tests
- [ ] All tests pass locally (`npm test`)
- [ ] No skipped tests (`.skip` or `.todo` without justification)
- [ ] Test file exists for every new source file with logic
```

---

## Quick Reference: Your Step-by-Step Workflow

Here's exactly what you do for every project going forward:

### Planning Phase
1. Write your PRD as you normally do
2. Add the "Testing Requirements" section (use template above)
3. For each phase, define specific test deliverables alongside exit criteria
4. Include test file paths so Claude Code knows where to put them

### Build Phase (each step with Claude Code)
1. Give Claude the feature requirement AND test requirement in the same prompt
2. End every prompt with: "Run the tests and show me results. Don't move on until they pass."
3. After Claude says tests pass, do a quick sanity check: "How many test cases did you write? List them."

### Phase Completion
1. Run full test suite: `npm test -- --reporter=verbose`
2. Ask Claude: "Review the test coverage for this phase. What's tested, what's missing?"
3. Fill any gaps Claude identifies
4. THEN mark the phase complete

### Between Phases
1. Run full suite again to make sure new work didn't break old work
2. If anything fails, fix it before starting the next phase

---

## Common Pitfalls and How to Avoid Them

### Pitfall: Claude writes "happy path only" tests
**Fix**: Always include at least one error case and one edge case in your test requirements. Be specific:
```
Test cases must include:
- Happy path: valid input returns expected result
- Auth failure: no token returns 401
- Validation failure: missing required field returns 422
- Limit reached: user at max returns 403 with upgrade prompt
```

### Pitfall: Claude writes tests that test the framework, not your code
Example: Testing that `res.status(200)` returns 200 when you hardcoded 200.
**Fix**: Specify what business logic the test must verify:
```
Test must verify:
- The correct org_id is used (not hardcoded)
- The count query actually hits the database
- The limit comparison uses the right tier values
```

### Pitfall: Tests pass but don't catch real bugs
**Fix**: After Claude writes tests, ask: "If I deleted the [specific logic], which test would fail?" If the answer is "none," the tests aren't testing the right thing.

### Pitfall: "I'll add tests later" becomes never
**Fix**: The PRD says tests are delivered WITH the feature. There is no later. If the feature doesn't have tests, the phase isn't done.

---

## Exact Phrases That Work With Claude Code

These are proven prompts. Copy and modify them.

**Starting a feature:**
> "Build [feature]. Here are the requirements: [list]. Write tests alongside the code. Put tests in `__tests__/[path].test.ts`. Include happy path, error cases, and edge cases. Run the tests when done and show me the output."

**When Claude skips tests:**
> "You built the feature but I don't see test files. Go back and write tests for [feature] before we move on. Test cases: [list specific cases]."

**When tests are too shallow:**
> "These tests only cover the happy path. Add tests for: [specific error case], [specific edge case], [specific boundary]. Run them and show results."

**Phase checkpoint:**
> "Before we start Phase X.Y, run the full test suite and show me results. If anything fails, fix it first."

**Test audit (parallel agent or end of phase):**
> "Don't write any code. Just review all test files in `__tests__/`. For each file, list: (1) what's tested, (2) what's missing, (3) coverage rating. Give me the report."
