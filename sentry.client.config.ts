import * as Sentry from '@sentry/nextjs';

Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  environment: process.env.NEXT_PUBLIC_VERCEL_ENV || 'development',

  // Free tier: errors only, no performance tracing or replays
  tracesSampleRate: 0,
  replaysSessionSampleRate: 0,
  replaysOnErrorSampleRate: 0,

  // Filter out known Sentry SDK internal errors
  beforeSend(event) {
    const msg = event.exception?.values?.[0]?.value ?? '';
    if (msg.includes('updateFrom')) return null;
    return event;
  },
});
