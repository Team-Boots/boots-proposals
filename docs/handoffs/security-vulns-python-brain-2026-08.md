# Handoff — boots-brain Python Dependency Security Fixes (2026-08-08)

## Context

Follow-up to PR #387 (npm-side remediation, merged). Damara asked why GitHub
still showed 63 open alerts. Two causes: (1) Dependabot counts one alert per
advisory per manifest and re-scans the default branch with a lag after a merge
— most of the 63 corresponds to the pre-#387 state and auto-resolves to
"Fixed" once Dependabot re-scans; (2) `boots-brain/requirements.txt` is a
third manifest that `npm audit` never covered.

`pip-audit` found 2 real vulnerabilities there. This PR fixes both.

## What shipped

| Package | From | To | Why |
|---|---|---|---|
| `pydantic-settings` | 2.14.0 | 2.14.2 | GHSA-4xgf-cpjx-pc3j (patch fix, pip-audit verified 2026-08-08) |
| `pytest` | 8.4.2 | 9.0.3 | PYSEC-2026-1845 (test-only dep, not in the Docker image) |
| `pytest-asyncio` | 0.26.0 | 1.4.0 | Required for pytest 9 — 0.26.0 pins `pytest<9`; 1.4.0 allows `pytest<10,>=8.4` (PyPI verified 2026-08-08) |

## Verification

Fresh venv, `pip install -r requirements.txt`, full `pytest tests/` run:

- New pins: **82 passed, 1 failed**
- Old pins (control run): the **same single test fails identically**
  (`tests/test_agents.py::test_strip_json_fences_writer_uses_it`,
  "Writer returned invalid JSON ... Raw output:" — empty accumulated text
  from the mocked Anthropic stream)

So the failure is pre-existing on `main` and unrelated to these bumps — zero
regressions introduced. `pip-audit -r requirements.txt --no-deps` now reports
0 known vulnerabilities.

## Follow-up (separate branch)

- ~~Fix `test_strip_json_fences_writer_uses_it`~~ — DONE in the follow-up PR:
  the writer had been refactored to `client.messages.stream()` (context
  manager + `text_stream` + `get_final_message()`) but the test still mocked
  the old `messages.create` call, so the mocked stream yielded no text. The
  test now mocks the streaming interface; the writer code needed no change.
  All 83 boots-brain tests pass.
- After Dependabot's next re-scan of `main`, the open-alert count should
  drop to ~0. If any alerts remain open after a few hours, check the
  Security tab → Dependabot → filter by manifest to see what's left.
