import * as Sentry from '@sentry/node';

export function initSentry() {
  const dsn = process.env.SENTRY_DSN;
  if (!dsn) {
    console.warn('[sentry] SENTRY_DSN not set, error reporting disabled');
    return;
  }

  Sentry.init({
    dsn,
    environment: process.env.FLY_APP_NAME ? 'production' : 'development',

    // Free tier: errors only, no performance tracing
    tracesSampleRate: 0,
  });
}

export { Sentry };
