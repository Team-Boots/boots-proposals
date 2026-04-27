/**
 * API Route Tests: POST /api/auth/signup
 *
 * Tests validation, Supabase auth integration, and error mapping.
 * Invite code gating was removed for the public Product Hunt launch.
 */

import { describe, test, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

const mockSignUp = vi.fn();

vi.mock('@/lib/supabase', () => ({
  createSupabaseServer: vi.fn(async () => ({
    auth: { signUp: mockSignUp },
  })),
}));

import { POST } from '@/app/api/auth/signup/route';

function makeRequest(body: Record<string, unknown>): NextRequest {
  return new NextRequest('http://localhost:3000/api/auth/signup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

describe('POST /api/auth/signup', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test('valid signup returns 200 and creates user', async () => {
    mockSignUp.mockResolvedValue({
      data: { user: { id: 'user-1', email: 'test@example.com' } },
      error: null,
    });
    const res = await POST(
      makeRequest({
        email: 'test@example.com',
        password: 'securepass123',
        fullName: 'Test User',
        orgName: 'Test Co',
      }),
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.user.email).toBe('test@example.com');
    expect(mockSignUp).toHaveBeenCalledOnce();
  });

  test('missing email returns 422', async () => {
    const res = await POST(
      makeRequest({ password: 'securepass123', fullName: 'Test' }),
    );
    expect(res.status).toBe(422);
    const body = await res.json();
    expect(body.error).toMatch(/[Ee]mail/);
  });

  test('weak password (< 8 chars) returns 422', async () => {
    const res = await POST(
      makeRequest({ email: 'test@example.com', password: 'short' }),
    );
    expect(res.status).toBe(422);
    const body = await res.json();
    expect(body.error).toMatch(/8 characters/);
  });

  test('existing email returns 409', async () => {
    mockSignUp.mockResolvedValue({
      data: { user: null },
      error: { message: 'User already registered' },
    });
    const res = await POST(
      makeRequest({
        email: 'existing@example.com',
        password: 'securepass123',
        fullName: 'Test',
      }),
    );
    expect(res.status).toBe(409);
    const body = await res.json();
    expect(body.error).toMatch(/already exists/i);
  });

  test('empty body returns 400 instead of crashing', async () => {
    const req = new NextRequest('http://localhost:3000/api/auth/signup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    });
    const res = await POST(req);
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toMatch(/invalid request body/i);
    expect(mockSignUp).not.toHaveBeenCalled();
  });

  test('malformed JSON body returns 400 instead of crashing', async () => {
    const req = new NextRequest('http://localhost:3000/api/auth/signup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{not json',
    });
    const res = await POST(req);
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toMatch(/invalid request body/i);
    expect(mockSignUp).not.toHaveBeenCalled();
  });

  test('plan query param passes correct plan to user_metadata', async () => {
    mockSignUp.mockResolvedValue({
      data: { user: { id: 'user-2', email: 'plan@example.com' } },
      error: null,
    });
    await POST(
      makeRequest({
        email: 'plan@example.com',
        password: 'securepass123',
        fullName: 'Plan User',
        orgName: 'Plan Co',
        plan: 'starter',
      }),
    );
    expect(mockSignUp).toHaveBeenCalledWith(
      expect.objectContaining({
        options: expect.objectContaining({
          data: expect.objectContaining({ plan: 'starter' }),
        }),
      }),
    );
  });
});
