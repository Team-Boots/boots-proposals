#!/bin/bash
set -euo pipefail

# SessionStart hook for boots-proposals.
# Installs npm dependencies so the four CLAUDE.md gates
# (lint, typecheck, test, build) and the worker test suite
# can run in a Claude Code on the web sandbox.
#
# Only runs in the remote sandbox; a no-op locally so Damara's
# normal workflow is unaffected.

if [ "${CLAUDE_CODE_REMOTE:-}" != "true" ]; then
  exit 0
fi

cd "$CLAUDE_PROJECT_DIR"

echo "[session-start] installing root npm dependencies..."
npm install --no-audit --no-fund --prefer-offline

if [ -f "worker/package.json" ]; then
  echo "[session-start] installing worker npm dependencies..."
  (cd worker && npm install --no-audit --no-fund --prefer-offline)
fi

echo "[session-start] done."
