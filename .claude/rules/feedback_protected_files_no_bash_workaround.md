---
name: Don't bypass the protected-files hook with Bash
description: When the PreToolUse Write/Edit hook blocks a protected file (supabase/migrations/*, schema playbook, .env*, next.config.ts, middleware.ts, vercel.json, .github/workflows/*, .claude/agents/*, package.json), surface the content and a one-line command for Damara to apply — do NOT route around via Bash heredoc / awk / sed
type: feedback
originSessionId: 47854d04-79d6-426d-84fe-99794da31fc8
---
The PreToolUse hook that blocks Write/Edit on protected paths only inspects `tool_input.file_path`. Bash with `cat > path <<EOF` or `awk ... > tmp && mv` will succeed because Bash doesn't have a `file_path` field. **Don't do that.**

**Why:** Damara designed the hook so a human is in the loop on protected-file changes. The blocking behavior is the signal, not the obstacle. Bash workarounds defeat the design and erode the safety pattern. Confirmed verbally 2026-05-12 during Phase 3 of the pipeline redesign: "i can run it just skip this."

**How to apply:** When the hook blocks a Write/Edit on a protected path:
1. Surface the full file content as a code block in chat
2. Provide a one-liner command (`cat > path <<EOF ... EOF` for new files, `cp` / `awk` / `sed` for edits) that Damara can run in her terminal
3. Wait for her to confirm the file is written before continuing with dependent work

Do not retry the Write/Edit. Do not use Bash to materialize the content yourself.

The one exception is when Damara explicitly authorizes a one-time Bash bypass (e.g., "just do it via bash, this once"). Default is always: surface + wait.
