---
name: Frame library swaps as "same behavior, different engine"
description: When recommending replacing one library with another, lead with what stays the same so it doesn't read as "you forgot the safety check." Damara called out this confusion explicitly.
type: feedback
originSessionId: 773b6a39-3752-48be-8e11-94174b5afe89
---
When proposing a library swap (e.g., replacing `isomorphic-dompurify` with `sanitize-html`), lead with **what stays the same**, then state what changes. Don't open with "remove X, add Y" — that reads as "you forgot to do the safety check this library was doing."

**Why:** During the May 2026 ESM-require outage planning, my first plan said "replace isomorphic-dompurify with sanitize-html" and Damara responded "im confused because this file you're recommending to change does use sanitized already." She read the swap as a deletion of sanitization, not a swap of sanitizer engine. The reframe ("same behavior, same XSS protection, same allowed tags — different engine under the hood, like swapping a battery brand") landed immediately.

**How to apply:**
- Open recommendations for library swaps with the invariant: "sanitization still happens, XSS protection unchanged, the sanitize call site still exists" — *then* introduce the swap.
- Use a concrete metaphor (battery swap, engine swap) when the library boundary is invisible to a reader of the call site.
- This applies broadly to refactors that look destructive at the call site but are behavior-preserving (e.g., swapping `lodash` for native methods, replacing `axios` with `fetch`, etc.).
