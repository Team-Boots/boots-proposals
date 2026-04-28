/**
 * Tests for /api/client-quotes/[id]/asset-url
 *
 * Returns a short-lived signed URL for the photo or signature on a quote
 * owned by the caller's org. This is the only path the browser can use to
 * read assets from the private client-assets bucket.
 */

import { test, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

const mockRequireSession = vi.fn();
vi.mock('@/lib/auth-helpers', () => ({
  requireSession: (...args: unknown[]) => mockRequireSession(...args),
}));

const mockMaybeSingle = vi.fn();
const mockFrom = vi.fn(() => ({
  select: vi.fn().mockReturnThis(),
  eq: vi.fn().mockReturnThis(),
  maybeSingle: mockMaybeSingle,
}));

const mockCreateSignedUrl = vi.fn();
const mockStorageFrom = vi.fn(() => ({ createSignedUrl: mockCreateSignedUrl }));

vi.mock('@/lib/supabase', () => ({
  createSupabaseServer: vi.fn(async () => ({
    from: mockFrom,
    storage: { from: mockStorageFrom },
  })),
}));

import { GET } from '@/app/api/client-quotes/[id]/asset-url/route';

const session = { userId: 'u1', orgId: 'org-A', role: 'member' };

function req(url: string): NextRequest {
  return new NextRequest(url);
}

function makeParams(id: string) {
  return { params: Promise.resolve({ id }) };
}

beforeEach(() => {
  vi.clearAllMocks();
});

test('401 when unauthenticated', async () => {
  mockRequireSession.mockResolvedValue(
    Response.json({ error: 'Unauthorized' }, { status: 401 })
  );
  const res = await GET(req('http://localhost/api/client-quotes/q1/asset-url?kind=photo'), makeParams('q1'));
  expect(res.status).toBe(401);
});

test('400 when kind invalid', async () => {
  mockRequireSession.mockResolvedValue(session);
  const res = await GET(req('http://localhost/api/client-quotes/q1/asset-url?kind=evil'), makeParams('q1'));
  expect(res.status).toBe(400);
});

test('404 when quote not in caller org', async () => {
  mockRequireSession.mockResolvedValue(session);
  mockMaybeSingle.mockResolvedValue({ data: null, error: null });

  const res = await GET(req('http://localhost/api/client-quotes/q1/asset-url?kind=photo'), makeParams('q1'));
  expect(res.status).toBe(404);
});

test('404 when asset not present on quote', async () => {
  mockRequireSession.mockResolvedValue(session);
  mockMaybeSingle.mockResolvedValue({
    data: { photo_path: null, signature_path: null },
    error: null,
  });

  const res = await GET(req('http://localhost/api/client-quotes/q1/asset-url?kind=photo'), makeParams('q1'));
  expect(res.status).toBe(404);
});

test('200 returns signed URL and TTL', async () => {
  mockRequireSession.mockResolvedValue(session);
  mockMaybeSingle.mockResolvedValue({
    data: { photo_path: 'org-A/c1/photo.jpg', signature_path: null },
    error: null,
  });
  mockCreateSignedUrl.mockResolvedValue({
    data: { signedUrl: 'https://signed.example/url?token=abc' },
    error: null,
  });

  const res = await GET(req('http://localhost/api/client-quotes/q1/asset-url?kind=photo'), makeParams('q1'));
  expect(res.status).toBe(200);
  const body = await res.json();
  expect(body.url).toMatch(/token=abc/);
  expect(body.expires_in).toBe(3600);
  expect(mockStorageFrom).toHaveBeenCalledWith('client-assets');
  expect(mockCreateSignedUrl).toHaveBeenCalledWith('org-A/c1/photo.jpg', 3600);
});
