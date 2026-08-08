# Handoff — GitHub High Security Vulnerabilities Remediation (2026-08-08)

## Context

Damara is reviving the repo for a potential Upwork lead and asked to clear the
GitHub high security vulnerabilities so the app is functional for a new signup.
Starting state: `npm audit` reported **23 vulnerabilities in root (10 high)**
and **11 in worker (5 high)**. Zero critical in either workspace.

## What shipped

All updates are minor/patch bumps — no majors, no API changes, no code changes.

### Root (`package.json` + lockfile)

| Package | From | To | Why |
|---|---|---|---|
| `next` | 16.2.6 | 16.3.0 | High: fixes in Next itself + pulls patched `postcss` and `sharp` (npm view verified 2026-08-08) |
| `@sentry/nextjs` | 10.50.0 | 10.69.0 | Moderate: OpenTelemetry unbounded memory allocation chain |
| `resend` | 6.12.2 | 6.18.1 | Moderate: `uuid`/`svix` chain |
| `sanitize-html` | 2.17.4 | 2.17.6 | Moderate: same sanitizer, patched engine — XSS protection unchanged, call sites untouched |
| (lockfile only) | — | — | `npm audit fix`: brace-expansion, fast-uri, js-yaml, nanoid, undici, vite, ws |

### Worker (`worker/package.json` + lockfile)

| Package | From | To | Why |
|---|---|---|---|
| `tsx` (dev) | ^4.19.0 | 4.23.11 | Its `esbuild ~0.27.0` pin blocked the patched esbuild 0.28.1 |
| (lockfile only) | — | — | `npm audit fix`: brace-expansion, nanoid, postcss, vite, ws, @sentry/node → 10.69.0 |

Also pinned every remaining `^`-ranged entry in `worker/package.json` to the
version already resolved in the lockfile (behavior-preserving), per the
botg-dep-pinning guardrail: `@sentry/node@10.69.0`, `dotenv@17.4.2`,
`mammoth@1.12.0`, `unpdf@1.6.0`, `zod@3.25.76`, `@types/node@20.19.33`,
`typescript@5.9.3`, `vitest@4.1.5`.

## End state

- Root: `npm audit` → **0 vulnerabilities**
- Worker: `npm audit` → **0 vulnerabilities**
- Zero unpinned (`^`/`~`) entries in either `package.json`

## Gates

- `npm run lint` ✓
- `npm run typecheck` ✓
- `npm test` ✓ (131 files, 1046 passed / 5 skipped)
- `npm run build` ✓
- `worker: tsc` ✓, `worker: npm test` ✓ (29 files, 206 passed)

## Known follow-ups (not in this PR)

- CLAUDE.md approved worker package list says `zod@3.24.0`; the lockfile had
  already drifted to 3.25.76 (pulled by `@anthropic-ai/sdk`), so the pin now
  reflects reality. Update the approved list when convenient.
- `eslint-config-next` is at 16.2.4 while `next` is 16.3.0 — lint passes; align
  on the next chore branch if desired.
- Fly.io worker and Vercel will pick these up on next deploy; no config change
  needed.
