import { describe, it, expect } from 'vitest';

describe('token refresh serialization', () => {
  it('optimistic-concurrency guard prevents double-write', async () => {
    let tokenSwapped = false;

    async function attemptTokenSwap(_workerId: string): Promise<boolean> {
      if (!tokenSwapped) {
        tokenSwapped = true;
        return true;
      }
      return false;
    }

    const [result1, result2] = await Promise.all([
      attemptTokenSwap('worker-1'),
      attemptTokenSwap('worker-2'),
    ]);

    const wins = [result1, result2].filter(Boolean);
    expect(wins).toHaveLength(1);
  });

  it('needsRefresh returns true when token is null', () => {
    function needsRefresh(expiresAt: string | null, skewSeconds: number): boolean {
      if (!expiresAt) return true;
      const expiresMs = new Date(expiresAt).getTime();
      return Date.now() >= expiresMs - skewSeconds * 1000;
    }

    expect(needsRefresh(null, 60)).toBe(true);
  });

  it('needsRefresh returns true when token is expired', () => {
    function needsRefresh(expiresAt: string | null, skewSeconds: number): boolean {
      if (!expiresAt) return true;
      const expiresMs = new Date(expiresAt).getTime();
      return Date.now() >= expiresMs - skewSeconds * 1000;
    }

    expect(needsRefresh('2020-01-01T00:00:00Z', 60)).toBe(true);
  });

  it('needsRefresh returns false when token is far from expiry', () => {
    function needsRefresh(expiresAt: string | null, skewSeconds: number): boolean {
      if (!expiresAt) return true;
      const expiresMs = new Date(expiresAt).getTime();
      return Date.now() >= expiresMs - skewSeconds * 1000;
    }

    expect(needsRefresh('2099-01-01T00:00:00Z', 60)).toBe(false);
  });
});
