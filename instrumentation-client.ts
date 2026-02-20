// Client-side Sentry instrumentation hooks for Next.js App Router.
// Sentry.init() is handled by sentry.client.config.ts (loaded automatically by Next.js).

export { captureRouterTransitionStart as onRouterTransitionStart } from '@sentry/nextjs';
