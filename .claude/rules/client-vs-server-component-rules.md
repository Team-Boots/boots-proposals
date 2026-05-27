# Server vs Client Component Rules (Critical — Lessons Learned)

This is the rule that cost agentboots.ai the most time. Writing it down:

### Default: Every component is a Server Component.

### A component may be marked `"use client"` ONLY if it does one of these:

1. Uses `useState`, `useReducer`, `useEffect`, `useRef`, or any React hook.
2. Uses browser-only APIs (`window`, `document`, `localStorage`, `IntersectionObserver`).
3. Attaches event handlers (`onClick`, `onChange`, `onSubmit`) directly in JSX.
4. Uses a third-party library that requires the client (e.g., a canvas/charting lib).

### If none of the above → it stays a Server Component. No exceptions.

### Patterns we will use:

- **Compose, don't mark.** If a page has one small interactive piece, isolate that piece into its own client component and keep the parent a server component.
- **Pass server data down as props.** Never fetch in a client component if a server component can fetch and pass.
- **Metadata exports are server-only.** Any page with `export const metadata` is a server component by definition.

### Forbidden patterns:

- ❌ Marking an entire page `"use client"` just to use one interactive widget.
- ❌ Importing server-only modules (`fs`, `process.env` secrets, server SDKs) from a client component.
- ❌ Using `useEffect` to fetch data that could be fetched server-side.


