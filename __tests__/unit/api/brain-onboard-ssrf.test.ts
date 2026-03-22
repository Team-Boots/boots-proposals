/**
 * @vitest-environment node
 */
vi.hoisted(() => {
  process.env.BOOTS_BRAIN_URL = 'https://boots-brain.fly.dev';
  process.env.BRAIN_API_SECRET = 'test-secret';
});

import { POST } from '@/app/api/brain/onboard/route';
import { NextRequest } from 'next/server';
import { vi, describe, it, expect, beforeEach } from 'vitest';

vi.mock('@/lib/auth-helpers', () => ({
  requireSession: vi.fn().mockResolvedValue({ userId: 'u1', orgId: 'org1', role: 'owner' }),
}));
vi.mock('@/lib/rate-limit', () => ({
  checkRateLimit: vi.fn().mockReturnValue({ allowed: true }),
  RATE_LIMITS: { aiGeneration: { max: 5, windowSeconds: 60 } },
}));

// Mock DNS resolution
const { mockResolve4 } = vi.hoisted(() => ({
  mockResolve4: vi.fn().mockResolvedValue(['93.184.216.34']),
}));
vi.mock('node:dns/promises', () => ({
  resolve4: mockResolve4,
}));

function makeRequest(body: Record<string, unknown>) {
  return new NextRequest('http://localhost/api/brain/onboard', {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

describe('brain/onboard SSRF protection', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockResolve4.mockResolvedValue(['93.184.216.34']);
  });

  it('blocks IPv6 loopback ::1', async () => {
    const res = await POST(makeRequest({ url: 'http://[::1]/secret' }));
    expect(res.status).toBe(400);
  });

  it('blocks IPv6 link-local fe80::', async () => {
    const res = await POST(makeRequest({ url: 'http://[fe80::1]/secret' }));
    expect(res.status).toBe(400);
  });

  it('blocks IPv4-mapped IPv6', async () => {
    const res = await POST(makeRequest({ url: 'http://[::ffff:10.0.0.1]/secret' }));
    expect(res.status).toBe(400);
  });

  it('blocks octal IP notation', async () => {
    const res = await POST(makeRequest({ url: 'http://0177.0.0.1/secret' }));
    expect(res.status).toBe(400);
  });

  it('blocks hex IP notation', async () => {
    const res = await POST(makeRequest({ url: 'http://0x7f.0.0.1/secret' }));
    expect(res.status).toBe(400);
  });

  it('blocks DNS rebinding to private IP', async () => {
    mockResolve4.mockResolvedValue(['10.0.0.1']);
    const res = await POST(makeRequest({ url: 'https://evil-rebind.example.com' }));
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toMatch(/private IP/i);
  });

  it('allows legitimate public URLs', async () => {
    // This will fail at the fetch to brain service, but should pass SSRF checks
    const res = await POST(makeRequest({ url: 'https://example.com' }));
    // Should be 502 (brain not reachable) not 400 (blocked)
    expect(res.status).not.toBe(400);
  });
});
