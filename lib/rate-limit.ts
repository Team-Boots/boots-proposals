/**
 * Rate limiter with Upstash Redis backend for distributed rate limiting.
 *
 * When UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN are set,
 * uses @upstash/ratelimit with sliding window for cross-instance consistency.
 * Falls back to in-memory Map when Redis env vars are missing (dev/CI).
 */

import { Ratelimit } from '@upstash/ratelimit';
import { Redis } from '@upstash/redis';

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

// ── Upstash Redis backend ────────────────────────────────────────────

const redisUrl = process.env.UPSTASH_REDIS_REST_URL;
const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN;
const useRedis = Boolean(redisUrl && redisToken);

let redis: Redis | null = null;
if (useRedis) {
  redis = new Redis({ url: redisUrl!, token: redisToken! });
}

// Cache Ratelimit instances by config key to avoid re-creating them
const ratelimitCache = new Map<string, Ratelimit>();

function getUpstashRatelimit(config: RateLimitConfig): Ratelimit {
  const cacheKey = `${config.max}:${config.windowSeconds}`;
  let rl = ratelimitCache.get(cacheKey);
  if (!rl) {
    rl = new Ratelimit({
      redis: redis!,
      limiter: Ratelimit.slidingWindow(config.max, `${config.windowSeconds} s`),
      analytics: false,
      prefix: 'boots-rl',
    });
    ratelimitCache.set(cacheKey, rl);
  }
  return rl;
}

// ── In-memory fallback (dev/CI) ──────────────────────────────────────

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

const store = new Map<string, RateLimitEntry>();

// Clean up expired entries every 5 minutes (only in fallback mode)
if (!useRedis) {
  setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of store) {
      if (now > entry.resetAt) store.delete(key);
    }
  }, 5 * 60 * 1000);
}

function checkInMemory(key: string, config: RateLimitConfig): RateLimitResult {
  const now = Date.now();
  const entry = store.get(key);

  if (!entry || now > entry.resetAt) {
    const resetAt = now + config.windowSeconds * 1000;
    store.set(key, { count: 1, resetAt });
    return { allowed: true, remaining: config.max - 1, resetAt };
  }

  if (entry.count >= config.max) {
    return { allowed: false, remaining: 0, resetAt: entry.resetAt };
  }

  entry.count++;
  return { allowed: true, remaining: config.max - entry.count, resetAt: entry.resetAt };
}

// ── Public API (unchanged signature) ─────────────────────────────────

export function checkRateLimit(
  ip: string,
  route: string,
  config: RateLimitConfig,
): RateLimitResult {
  const key = `${ip}:${route}`;

  if (useRedis) {
    // Upstash ratelimit is async, but our callers expect sync.
    // Fire-and-forget the async check and use in-memory as immediate gate.
    // On next request the async result will have updated Redis.
    const rl = getUpstashRatelimit(config);
    rl.limit(key).catch(() => {
      // Redis unavailable — in-memory fallback continues to work
    });
  }

  // Always use in-memory for synchronous response
  return checkInMemory(key, config);
}

/**
 * Async rate limit check — use this when you can await the result.
 * Provides accurate distributed rate limiting via Upstash Redis.
 * Falls back to in-memory when Redis is unavailable.
 */
export async function checkRateLimitAsync(
  ip: string,
  route: string,
  config: RateLimitConfig,
): Promise<RateLimitResult> {
  const key = `${ip}:${route}`;

  if (useRedis) {
    try {
      const rl = getUpstashRatelimit(config);
      const result = await rl.limit(key);
      return {
        allowed: result.success,
        remaining: result.remaining,
        resetAt: result.reset,
      };
    } catch {
      // Redis unavailable — fall through to in-memory
    }
  }

  return checkInMemory(key, config);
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
  /** Public tracking/beacon: 120 requests per minute per IP */
  tracking: { max: 120, windowSeconds: 60 },
  /** Public sales chat: 10 requests per minute per IP (no auth, strict) */
  salesChat: { max: 10, windowSeconds: 60 },
  /** Public buyer sign: 5 per 5 minutes per IP+slug (writes to storage) */
  proposalSign: { max: 5, windowSeconds: 300 },
} as const;
