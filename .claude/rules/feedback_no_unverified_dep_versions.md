---
name: Verify dep versions on npm before recommending an install
description: Don't make up package version numbers when proposing a dep add — run `npm view <pkg> version` first; security pings + failed installs cost Damara time and trust
type: feedback
originSessionId: df43a2ee-de19-435e-a9fc-2c8319fc0e85
---
Never include a specific version number in an install command (`pkg@^X.Y.Z`) without verifying it on npm first. Run `npm view <pkg> version` (latest) or `npm view <pkg> versions --json` (full list) before surfacing the install command to Damara.

**Why:** In the Phase 4b session I asked Damara to run `npm install @dnd-kit/core@^6.3.1 @dnd-kit/sortable@^10.0.0 @dnd-kit/utilities@^3.2.2`. `@dnd-kit/sortable@10` does not exist (latest is 8.x). This (a) fails the install, (b) wastes her time, (c) on top of the same session's broader pattern of pushing untested work, contributed to her stopping the session and calling the work slop. She's running on zero income; every hit to her time budget is real.

**How to apply:** Whenever proposing `npm install <pkg>@<version>`, the version comes from `npm view`, not from memory or guess. If you don't know the latest, run the lookup before the install command leaves your message. Same rule for the worker package list and any future Python deps for boots-brain. Don't pin to "^latest" either — verify the actual semver number and use that.
