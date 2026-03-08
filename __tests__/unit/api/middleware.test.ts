/**
 * Middleware Tests
 *
 * Tests the Next.js middleware routing logic:
 * - Public routes pass through for unauthenticated users
 * - Protected routes redirect unauthenticated users to /login
 * - Auth pages redirect authenticated users to /proposals
 * - API routes always pass through (handle their own auth)
 */

import { describe, test, expect } from 'vitest';
import { NextRequest } from 'next/server';
import { middleware } from '@/middleware';

function makeRequest(path: string, hasAuth = false, onboardingComplete = false): NextRequest {
  const req = new NextRequest(new URL(path, 'http://localhost:3000'));
  if (hasAuth) {
    req.cookies.set('sb-test-auth-token', 'fake-session-value');
  }
  if (onboardingComplete) {
    req.cookies.set('x-onboarding-complete', 'true');
  }
  return req;
}

describe('Middleware', () => {
  // --- Unauthenticated users ---

  test('unauthenticated user visiting /proposals gets redirected to /login', () => {
    const res = middleware(makeRequest('/proposals'));
    expect(res.status).toBe(307);
    expect(new URL(res.headers.get('location')!).pathname).toBe('/login');
  });

  test('unauthenticated user visiting / is allowed through', () => {
    const res = middleware(makeRequest('/'));
    expect(res.headers.get('location')).toBeNull();
    expect(res.status).toBe(200);
  });

  test('unauthenticated user visiting /pricing is allowed through', () => {
    const res = middleware(makeRequest('/pricing'));
    expect(res.headers.get('location')).toBeNull();
    expect(res.status).toBe(200);
  });

  test('unauthenticated user visiting /privacy is allowed through', () => {
    const res = middleware(makeRequest('/privacy'));
    expect(res.headers.get('location')).toBeNull();
    expect(res.status).toBe(200);
  });

  test('unauthenticated user visiting /terms is allowed through', () => {
    const res = middleware(makeRequest('/terms'));
    expect(res.headers.get('location')).toBeNull();
    expect(res.status).toBe(200);
  });

  test('unauthenticated user visiting /p/some-slug is allowed through', () => {
    const res = middleware(makeRequest('/p/some-slug'));
    expect(res.headers.get('location')).toBeNull();
    expect(res.status).toBe(200);
  });

  test('unauthenticated user visiting /api/auth/signup is allowed through (API passthrough)', () => {
    const res = middleware(makeRequest('/api/auth/signup'));
    expect(res.headers.get('location')).toBeNull();
    expect(res.status).toBe(200);
  });

  test('unauthenticated user visiting /api/webhooks/stripe is allowed through (API passthrough)', () => {
    const res = middleware(makeRequest('/api/webhooks/stripe'));
    expect(res.headers.get('location')).toBeNull();
    expect(res.status).toBe(200);
  });

  test('unauthenticated user visiting /api/generate-proposal passes through (API handles own auth)', () => {
    const res = middleware(makeRequest('/api/generate-proposal'));
    // API routes that aren't in PUBLIC_PREFIXES but start with /api/ get JSON 401
    expect(res.status).toBe(401);
    const body = res.headers.get('content-type');
    expect(body).toContain('application/json');
  });

  // --- Blog routes (public prefix) ---

  test('unauthenticated user visiting /blog is allowed through', () => {
    const res = middleware(makeRequest('/blog'));
    expect(res.headers.get('location')).toBeNull();
    expect(res.status).toBe(200);
  });

  test('unauthenticated user visiting /blog/some-post is allowed through', () => {
    const res = middleware(makeRequest('/blog/some-post'));
    expect(res.headers.get('location')).toBeNull();
    expect(res.status).toBe(200);
  });

  test('authenticated user visiting /blog is allowed through (no redirect)', () => {
    const res = middleware(makeRequest('/blog', true));
    expect(res.headers.get('location')).toBeNull();
    expect(res.status).toBe(200);
  });

  // --- Authenticated users ---

  test('authenticated user visiting /login gets redirected to /dashboard', () => {
    const res = middleware(makeRequest('/login', true));
    expect(res.status).toBe(307);
    expect(new URL(res.headers.get('location')!).pathname).toBe('/dashboard');
  });

  test('authenticated user visiting /signup gets redirected to /dashboard', () => {
    const res = middleware(makeRequest('/signup', true));
    expect(res.status).toBe(307);
    expect(new URL(res.headers.get('location')!).pathname).toBe('/dashboard');
  });

  test('authenticated user visiting /login?google=returning is allowed through', () => {
    const res = middleware(makeRequest('/login?google=returning', true));
    expect(res.headers.get('location')).toBeNull();
    expect(res.status).toBe(200);
  });

  test('authenticated user with onboarding complete visiting /proposals is allowed through', () => {
    const res = middleware(makeRequest('/proposals', true, true));
    expect(res.headers.get('location')).toBeNull();
    expect(res.status).toBe(200);
  });

  // --- Onboarding gate ---

  test('authenticated user without onboarding gets redirected to /onboarding', () => {
    const res = middleware(makeRequest('/proposals', true));
    expect(res.status).toBe(307);
    expect(new URL(res.headers.get('location')!).pathname).toBe('/onboarding');
  });

  test('authenticated user without onboarding can access /onboarding', () => {
    const res = middleware(makeRequest('/onboarding', true));
    expect(res.headers.get('location')).toBeNull();
    expect(res.status).toBe(200);
  });

  test('authenticated user without onboarding can access /api/org', () => {
    const res = middleware(makeRequest('/api/org', true));
    expect(res.headers.get('location')).toBeNull();
    expect(res.status).toBe(200);
  });

  test('authenticated user without onboarding can access /api/chat', () => {
    const res = middleware(makeRequest('/api/chat', true));
    expect(res.headers.get('location')).toBeNull();
    expect(res.status).toBe(200);
  });

  test('authenticated user without onboarding — API routes pass through', () => {
    const res = middleware(makeRequest('/api/proposals', true));
    expect(res.headers.get('location')).toBeNull();
    expect(res.status).toBe(200);
  });

  // --- Unknown routes ---

  test('unknown route for unauthenticated user redirects to /login', () => {
    const res = middleware(makeRequest('/xyz'));
    expect(res.status).toBe(307);
    expect(new URL(res.headers.get('location')!).pathname).toBe('/login');
  });
});
