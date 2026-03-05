/**
 * In-memory rate limiter — defense-in-depth layer behind Cloudflare edge rate limiting.
 *
 * LIMITATION: On Vercel serverless, each function instance has its own in-memory store.
 * The counter resets on cold starts and is not shared across instances.
 * Primary rate limiting is handled by Cloudflare (see docs/cloudflare-security-setup.md).
 *
 * For enterprise-grade distributed rate limiting, replace with @vercel/kv or Upstash Redis.
 */

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

const store = new Map<string, RateLimitEntry>();

// Clean up expired entries every 5 minutes
setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of store) {
    if (now > entry.resetAt) store.delete(key);
  }
}, 5 * 60 * 1000);

interface RateLimitConfig {
  /** Max requests allowed in the window */
  max: number;
  /** Window duration in seconds */
  windowSeconds: number;
}

interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: number;
}

export function checkRateLimit(
  ip: string,
  route: string,
  config: RateLimitConfig,
): RateLimitResult {
  const key = `${ip}:${route}`;
  const now = Date.now();
  const entry = store.get(key);

  // No entry or expired window — allow and start fresh
  if (!entry || now > entry.resetAt) {
    const resetAt = now + config.windowSeconds * 1000;
    store.set(key, { count: 1, resetAt });
    return { allowed: true, remaining: config.max - 1, resetAt };
  }

  // Within window — check count
  if (entry.count >= config.max) {
    return { allowed: false, remaining: 0, resetAt: entry.resetAt };
  }

  // Within window, under limit — increment
  entry.count++;
  return { allowed: true, remaining: config.max - entry.count, resetAt: entry.resetAt };
}

/**
 * Pre-configured rate limits for different route types.
 * AI generation routes are strict (costs real money).
 * Standard CRUD routes are more generous.
 */
export const RATE_LIMITS = {
  /** AI generation: 10 requests per minute per IP */
  aiGeneration: { max: 10, windowSeconds: 60 },
  /** Auth routes: 10 requests per minute per IP */
  auth: { max: 10, windowSeconds: 60 },
  /** Standard API: 60 requests per minute per IP */
  standard: { max: 60, windowSeconds: 60 },
  /** Boots chat: 30 requests per minute per IP */
  chat: { max: 30, windowSeconds: 60 },
  /** OTP send: 3 per 5 minutes per IP (SMS costs money) */
  otpSend: { max: 3, windowSeconds: 300 },
} as const;
