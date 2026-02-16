/**
 * Unit Tests: lib/rate-limit.ts
 *
 * Tests the in-memory sliding window rate limiter.
 * Critical security module — protects AI generation and auth routes from abuse.
 */

import { describe, test, expect, beforeEach, vi } from 'vitest';

// The module uses a top-level setInterval for cleanup. We need to
// isolate each test's store by re-importing the module fresh.
// But since vitest caches modules, we'll test the exported function directly
// and rely on different IP/route keys to avoid cross-test contamination.

import { checkRateLimit, RATE_LIMITS } from '@/lib/rate-limit';

describe('checkRateLimit', () => {
  // Use unique route keys per test to avoid cross-test contamination
  let testRoute: string;
  let testCounter = 0;

  beforeEach(() => {
    testCounter++;
    testRoute = `test-route-${testCounter}-${Date.now()}`;
  });

  test('first request is always allowed', () => {
    const result = checkRateLimit('1.2.3.4', testRoute, { max: 5, windowSeconds: 60 });
    expect(result.allowed).toBe(true);
    expect(result.remaining).toBe(4);
  });

  test('tracks remaining count correctly', () => {
    const config = { max: 3, windowSeconds: 60 };
    const ip = '10.0.0.1';

    const r1 = checkRateLimit(ip, testRoute, config);
    expect(r1.remaining).toBe(2);

    const r2 = checkRateLimit(ip, testRoute, config);
    expect(r2.remaining).toBe(1);

    const r3 = checkRateLimit(ip, testRoute, config);
    expect(r3.remaining).toBe(0);
    expect(r3.allowed).toBe(true); // Last allowed request
  });

  test('blocks requests after max is reached', () => {
    const config = { max: 2, windowSeconds: 60 };
    const ip = '10.0.0.2';

    checkRateLimit(ip, testRoute, config); // 1
    checkRateLimit(ip, testRoute, config); // 2 — last allowed

    const blocked = checkRateLimit(ip, testRoute, config); // 3 — blocked
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
  });

  test('returns resetAt timestamp in the future', () => {
    const before = Date.now();
    const result = checkRateLimit('10.0.0.3', testRoute, { max: 5, windowSeconds: 60 });
    const after = Date.now();

    expect(result.resetAt).toBeGreaterThanOrEqual(before + 60000);
    expect(result.resetAt).toBeLessThanOrEqual(after + 60000);
  });

  test('blocked response includes correct resetAt', () => {
    const config = { max: 1, windowSeconds: 30 };
    const ip = '10.0.0.4';

    const first = checkRateLimit(ip, testRoute, config);
    const blocked = checkRateLimit(ip, testRoute, config);

    expect(blocked.allowed).toBe(false);
    expect(blocked.resetAt).toBe(first.resetAt); // Same window
  });

  test('different IPs are tracked independently', () => {
    const config = { max: 1, windowSeconds: 60 };

    checkRateLimit('ip-a', testRoute, config); // ip-a used its 1 request
    const ipABlocked = checkRateLimit('ip-a', testRoute, config);
    expect(ipABlocked.allowed).toBe(false);

    const ipBFirst = checkRateLimit('ip-b', testRoute, config);
    expect(ipBFirst.allowed).toBe(true); // ip-b is independent
  });

  test('different routes are tracked independently', () => {
    const config = { max: 1, windowSeconds: 60 };
    const ip = '10.0.0.5';

    checkRateLimit(ip, `${testRoute}-route-a`, config);
    const routeABlocked = checkRateLimit(ip, `${testRoute}-route-a`, config);
    expect(routeABlocked.allowed).toBe(false);

    const routeBFirst = checkRateLimit(ip, `${testRoute}-route-b`, config);
    expect(routeBFirst.allowed).toBe(true);
  });

  test('window resets after expiration (using fake timers)', () => {
    vi.useFakeTimers();

    const config = { max: 1, windowSeconds: 10 };
    const ip = '10.0.0.6';
    const route = `${testRoute}-timer`;

    checkRateLimit(ip, route, config); // Use the 1 request
    const blocked = checkRateLimit(ip, route, config);
    expect(blocked.allowed).toBe(false);

    // Advance time past the window
    vi.advanceTimersByTime(11000);

    const afterReset = checkRateLimit(ip, route, config);
    expect(afterReset.allowed).toBe(true);
    expect(afterReset.remaining).toBe(0); // max=1, used 1

    vi.useRealTimers();
  });

  test('max:1 allows exactly one request then blocks', () => {
    const config = { max: 1, windowSeconds: 60 };
    const ip = '10.0.0.7';

    const first = checkRateLimit(ip, testRoute, config);
    expect(first.allowed).toBe(true);
    expect(first.remaining).toBe(0);

    const second = checkRateLimit(ip, testRoute, config);
    expect(second.allowed).toBe(false);
  });
});

describe('RATE_LIMITS presets', () => {
  test('aiGeneration allows 10 per 60 seconds', () => {
    expect(RATE_LIMITS.aiGeneration).toEqual({ max: 10, windowSeconds: 60 });
  });

  test('auth allows 10 per 60 seconds', () => {
    expect(RATE_LIMITS.auth).toEqual({ max: 10, windowSeconds: 60 });
  });

  test('standard allows 60 per 60 seconds', () => {
    expect(RATE_LIMITS.standard).toEqual({ max: 60, windowSeconds: 60 });
  });
});
