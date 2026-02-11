export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    // Server-side Sentry init — runs once on cold start
    import('./sentry.server.config');
  }
}

export const onRequestError = async (
  ..._args: unknown[]
) => {
  // @sentry/nextjs automatically captures request errors
  // when withSentryConfig wraps next.config.ts
};
