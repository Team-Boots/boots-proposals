/**
 * Middleware Tests
 *
 * Tests the Next.js middleware routing logic:
 * - Public routes pass through for unauthenticated users
 * - Protected routes redirect unauthenticated users to /login
 * - Auth pages redirect authenticated users to /dashboard
 * - API routes return 401 for unauthenticated users
 * - Session validation via Supabase getUser() (not just cookie presence)
 * - Token refresh cookies are forwarded
 * - Onboarding gate for authenticated users
 */

import { describe, test, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

// Mock @supabase/ssr — controls whether getUser() returns a valid user or null
const mockGetUser = vi.fn();
// Controls what the profiles+organizations join in the onboarding gate returns.
// Default: no row → DB-fallback says "not complete" → gate redirects (matches the
// old cookie-only behavior so existing tests stay green).
const mockMaybeSingle = vi.fn().mockResolvedValue({ data: null, error: null });

vi.mock('@supabase/ssr', () => ({
  createServerClient: vi.fn(() => ({
    auth: {
      getUser: mockGetUser,
    },
    from: vi.fn(() => ({
      select: vi.fn(() => ({
        eq: vi.fn(() => ({
          maybeSingle: mockMaybeSingle,
        })),
      })),
    })),
  })),
}));

import { proxy as middleware } from '@/proxy';

function makeRequest(path: string, onboardingComplete = false): NextRequest {
  const req = new NextRequest(new URL(path, 'http://localhost:3000'));
  if (onboardingComplete) {
    req.cookies.set('x-onboarding-complete', 'true');
  }
  return req;
}

function mockAuthenticated() {
  mockGetUser.mockResolvedValue({
    data: { user: { id: 'user-123', email: 'test@example.com' } },
    error: null,
  });
}

function mockUnauthenticated() {
  mockGetUser.mockResolvedValue({
    data: { user: null },
    error: null,
  });
}

function mockAuthError() {
  mockGetUser.mockResolvedValue({
    data: { user: null },
    error: { message: 'Network error', status: 500 },
  });
}

describe('Middleware', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Reset DB mock to "no row" default after clearAllMocks wipes implementations
    mockMaybeSingle.mockResolvedValue({ data: null, error: null });
  });

  // --- Unauthenticated users ---

  test('unauthenticated user visiting /proposals gets redirected to /login', async () => {
    mockUnauthenticated();
    const res = await middleware(makeRequest('/proposals'));
    expect(res.status).toBe(307);
    expect(new URL(res.headers.get('location')!).pathname).toBe('/login');
  });

  test('unauthenticated redirect includes redirectTo param', async () => {
    mockUnauthenticated();
    const res = await middleware(makeRequest('/proposals'));
    const location = new URL(res.headers.get('location')!);
    expect(location.searchParams.get('redirectTo')).toBe('/proposals');
  });

  test('unauthenticated user visiting / is allowed through', async () => {
    mockUnauthenticated();
    const res = await middleware(makeRequest('/'));
    expect(res.headers.get('location')).toBeNull();
    expect(res.status).toBe(200);
  });

  test('unauthenticated user visiting /pricing is allowed through', async () => {
    const res = await middleware(makeRequest('/pricing'));
    // /pricing is a public path not in AUTH_REDIRECT_PATHS — skips validation entirely
    expect(res.headers.get('location')).toBeNull();
    expect(res.status).toBe(200);
  });

  test('unauthenticated user visiting /privacy is allowed through', async () => {
    const res = await middleware(makeRequest('/privacy'));
    expect(res.headers.get('location')).toBeNull();
    expect(res.status).toBe(200);
  });

  test('unauthenticated user visiting /terms is allowed through', async () => {
    const res = await middleware(makeRequest('/terms'));
    expect(res.headers.get('location')).toBeNull();
    expect(res.status).toBe(200);
  });

  test('unauthenticated user visiting /p/some-slug is allowed through', async () => {
    const res = await middleware(makeRequest('/p/some-slug'));
    expect(res.headers.get('location')).toBeNull();
    expect(res.status).toBe(200);
  });

  test('unauthenticated user visiting /api/auth/signup is allowed through (API passthrough)', async () => {
    const res = await middleware(makeRequest('/api/auth/signup'));
    expect(res.headers.get('location')).toBeNull();
    expect(res.status).toBe(200);
  });

  test('unauthenticated user visiting /api/webhooks/stripe is allowed through (API passthrough)', async () => {
    const res = await middleware(makeRequest('/api/webhooks/stripe'));
    expect(res.headers.get('location')).toBeNull();
    expect(res.status).toBe(200);
  });

  test('unauthenticated user visiting /api/generate-proposal gets 401 JSON', async () => {
    mockUnauthenticated();
    const res = await middleware(makeRequest('/api/generate-proposal'));
    expect(res.status).toBe(401);
    const body = res.headers.get('content-type');
    expect(body).toContain('application/json');
  });

  // --- Blog routes (public prefix) ---

  test('unauthenticated user visiting /blog is allowed through', async () => {
    const res = await middleware(makeRequest('/blog'));
    expect(res.headers.get('location')).toBeNull();
    expect(res.status).toBe(200);
  });

  test('unauthenticated user visiting /blog/some-post is allowed through', async () => {
    const res = await middleware(makeRequest('/blog/some-post'));
    expect(res.headers.get('location')).toBeNull();
    expect(res.status).toBe(200);
  });

  test('authenticated user visiting /blog is allowed through (no redirect)', async () => {
    mockAuthenticated();
    const res = await middleware(makeRequest('/blog'));
    expect(res.headers.get('location')).toBeNull();
    expect(res.status).toBe(200);
  });

  // --- Authenticated users ---

  test('authenticated user visiting /login gets redirected to /dashboard', async () => {
    mockAuthenticated();
    const res = await middleware(makeRequest('/login'));
    expect(res.status).toBe(307);
    expect(new URL(res.headers.get('location')!).pathname).toBe('/dashboard');
  });

  test('authenticated user visiting /signup gets redirected to /dashboard', async () => {
    mockAuthenticated();
    const res = await middleware(makeRequest('/signup'));
    expect(res.status).toBe(307);
    expect(new URL(res.headers.get('location')!).pathname).toBe('/dashboard');
  });

  test('authenticated user visiting /login?google=returning is allowed through', async () => {
    mockAuthenticated();
    const res = await middleware(makeRequest('/login?google=returning'));
    expect(res.headers.get('location')).toBeNull();
    expect(res.status).toBe(200);
  });

  test('authenticated user visiting /login?verified=true is allowed through', async () => {
    mockAuthenticated();
    const res = await middleware(makeRequest('/login?verified=true'));
    expect(res.headers.get('location')).toBeNull();
    expect(res.status).toBe(200);
  });

  test('authenticated user with onboarding complete visiting /proposals is allowed through', async () => {
    mockAuthenticated();
    const res = await middleware(makeRequest('/proposals', true));
    expect(res.headers.get('location')).toBeNull();
    expect(res.status).toBe(200);
  });

  // --- Onboarding gate ---

  test('authenticated user without onboarding gets redirected to /onboarding', async () => {
    mockAuthenticated();
    const res = await middleware(makeRequest('/proposals'));
    expect(res.status).toBe(307);
    expect(new URL(res.headers.get('location')!).pathname).toBe('/onboarding');
  });

  test('authenticated user without onboarding can access /onboarding', async () => {
    mockAuthenticated();
    const res = await middleware(makeRequest('/onboarding'));
    expect(res.headers.get('location')).toBeNull();
    expect(res.status).toBe(200);
  });

  test('authenticated user without onboarding can access /api/org', async () => {
    mockAuthenticated();
    const res = await middleware(makeRequest('/api/org'));
    expect(res.headers.get('location')).toBeNull();
    expect(res.status).toBe(200);
  });

  test('authenticated user without onboarding can access /api/chat', async () => {
    mockAuthenticated();
    const res = await middleware(makeRequest('/api/chat'));
    expect(res.headers.get('location')).toBeNull();
    expect(res.status).toBe(200);
  });

  test('authenticated user without onboarding — API routes pass through', async () => {
    mockAuthenticated();
    const res = await middleware(makeRequest('/api/proposals'));
    expect(res.headers.get('location')).toBeNull();
    expect(res.status).toBe(200);
  });

  // --- DB-fallback gate (server-authoritative) ---

  test('user with no cookie but DB completed_onboarding=true is allowed through', async () => {
    mockAuthenticated();
    mockMaybeSingle.mockResolvedValueOnce({
      data: { active_org_id: 'org-1', organizations: { completed_onboarding: true } },
      error: null,
    });
    const res = await middleware(makeRequest('/proposals'));
    expect(res.headers.get('location')).toBeNull();
    expect(res.status).toBe(200);
  });

  test('DB-true bypass warms the x-onboarding-complete cookie', async () => {
    mockAuthenticated();
    mockMaybeSingle.mockResolvedValueOnce({
      data: { active_org_id: 'org-1', organizations: { completed_onboarding: true } },
      error: null,
    });
    const res = await middleware(makeRequest('/proposals'));
    const setCookie = res.headers.get('set-cookie') || '';
    expect(setCookie).toContain('x-onboarding-complete=true');
  });

  test('user with cookie set still skips DB lookup (cookie fast-path)', async () => {
    mockAuthenticated();
    await middleware(makeRequest('/proposals', true));
    // cookie says complete → no DB query needed
    expect(mockMaybeSingle).not.toHaveBeenCalled();
  });

  test('user with no cookie AND DB completed_onboarding=false is redirected to /onboarding', async () => {
    mockAuthenticated();
    mockMaybeSingle.mockResolvedValueOnce({
      data: { active_org_id: 'org-1', organizations: { completed_onboarding: false } },
      error: null,
    });
    const res = await middleware(makeRequest('/proposals'));
    expect(res.status).toBe(307);
    expect(new URL(res.headers.get('location')!).pathname).toBe('/onboarding');
  });

  test('embedded organizations as array (Supabase variant) is also handled', async () => {
    mockAuthenticated();
    mockMaybeSingle.mockResolvedValueOnce({
      data: { active_org_id: 'org-1', organizations: [{ completed_onboarding: true }] },
      error: null,
    });
    const res = await middleware(makeRequest('/proposals'));
    expect(res.headers.get('location')).toBeNull();
    expect(res.status).toBe(200);
  });

  // --- Security: fake cookies rejected ---

  test('fake session cookie is rejected — getUser returns null', async () => {
    mockUnauthenticated();
    const res = await middleware(makeRequest('/dashboard'));
    expect(res.status).toBe(307);
    expect(new URL(res.headers.get('location')!).pathname).toBe('/login');
  });

  // --- Security: Supabase errors fail-closed ---

  test('Supabase auth error results in redirect (fail-closed)', async () => {
    mockAuthError();
    const res = await middleware(makeRequest('/dashboard'));
    expect(res.status).toBe(307);
    expect(new URL(res.headers.get('location')!).pathname).toBe('/login');
  });

  test('Supabase auth error on API route returns 401', async () => {
    mockAuthError();
    const res = await middleware(makeRequest('/api/proposals'));
    expect(res.status).toBe(401);
  });

  // --- Public prefix routes skip getUser entirely ---

  test('/auth/ prefix does not call getUser', async () => {
    await middleware(makeRequest('/auth/callback'));
    expect(mockGetUser).not.toHaveBeenCalled();
  });

  test('/api/public/ prefix does not call getUser', async () => {
    await middleware(makeRequest('/api/public/leads'));
    expect(mockGetUser).not.toHaveBeenCalled();
  });

  // --- Unknown routes ---

  test('unknown route for unauthenticated user redirects to /login', async () => {
    mockUnauthenticated();
    const res = await middleware(makeRequest('/xyz'));
    expect(res.status).toBe(307);
    expect(new URL(res.headers.get('location')!).pathname).toBe('/login');
  });
});
