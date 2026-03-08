/**
 * API Route Tests: POST /api/brain/generate
 *
 * Creates a proposal with brain_status='queued' for the Python brain to process.
 * Returns { proposal_id, brain_status }.
 */

import { describe, test, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

// ── Mock auth ─────────────────────────────────────────────────────────
const mockRequireSession = vi.fn();
vi.mock('@/lib/auth-helpers', () => ({
  requireSession: (...args: unknown[]) => mockRequireSession(...args),
}));

// ── Mock Supabase ─────────────────────────────────────────────────────
const mockInsertSingle = vi.fn();

vi.mock('@/lib/supabase', () => ({
  createSupabaseServer: vi.fn(async () => ({
    from: vi.fn(() => ({
      insert: vi.fn(() => ({
        select: vi.fn(() => ({
          single: mockInsertSingle,
        })),
      })),
    })),
  })),
}));

import { POST } from '@/app/api/brain/generate/route';

describe('POST /api/brain/generate', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRequireSession.mockResolvedValue({
      userId: 'user-1',
      orgId: 'org-1',
      role: 'owner',
    });
  });

  test('creates proposal with brain_status queued and returns proposal_id', async () => {
    mockInsertSingle.mockResolvedValue({
      data: { id: 'proposal-123', brain_status: 'queued' },
      error: null,
    });

    const req = new NextRequest('http://localhost/api/brain/generate', {
      method: 'POST',
      body: JSON.stringify({
        client_name: 'TechFlow',
        requirements_context: 'React app, no Azure, done by May',
        project_name: 'TechFlow Portal',
      }),
    });

    const res = await POST(req);
    const body = await res.json();

    expect(res.status).toBe(201);
    expect(body.proposal_id).toBe('proposal-123');
    expect(body.brain_status).toBe('queued');
  });

  test('returns 400 when client_name is missing', async () => {
    const req = new NextRequest('http://localhost/api/brain/generate', {
      method: 'POST',
      body: JSON.stringify({ requirements_context: 'React app' }),
    });

    const res = await POST(req);
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toMatch(/client_name/i);
  });

  test('returns 401 when not authenticated', async () => {
    mockRequireSession.mockResolvedValue(new Response(null, { status: 401 }));

    const req = new NextRequest('http://localhost/api/brain/generate', {
      method: 'POST',
      body: JSON.stringify({ client_name: 'TechFlow' }),
    });

    const res = await POST(req);
    expect(res.status).toBe(401);
  });

  test('returns 500 when supabase insert fails', async () => {
    mockInsertSingle.mockResolvedValue({
      data: null,
      error: { message: 'DB error' },
    });

    const req = new NextRequest('http://localhost/api/brain/generate', {
      method: 'POST',
      body: JSON.stringify({ client_name: 'TechFlow' }),
    });

    const res = await POST(req);
    expect(res.status).toBe(500);
  });
});
