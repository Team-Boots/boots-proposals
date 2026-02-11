import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs";

const nextConfig: NextConfig = {
  /* config options here */
};

export default withSentryConfig(nextConfig, {
  // Silent build output for Sentry (less noise)
  silent: true,

  // Free tier: skip source map upload (requires auth token)
  sourcemaps: {
    disable: true,
  },

  // Disable Sentry telemetry
  telemetry: false,
});
