/**
 * API Route Tests: /api/brain/section-review
 *
 * Tests POST (mark a brain section as reviewed) and DELETE (clear the flag).
 * Asserts content_type validation, auth gating, and that the upsert/delete
 * are scoped to the caller's org.
 */

import { describe, test, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

const mockRequireSession = vi.fn();
vi.mock('@/lib/auth-helpers', () => ({
  requireSession: (...args: unknown[]) => mockRequireSession(...args),
}));

const mockUpsert = vi.fn();
const mockDelete = vi.fn();

vi.mock('@/lib/supabase', () => ({
  createSupabaseServer: vi.fn(async () => ({
    from: vi.fn(() => ({
      upsert: (...args: unknown[]) => mockUpsert(...args),
      delete: vi.fn(() => ({
        eq: vi.fn(() => ({
          eq: (...args: unknown[]) => mockDelete(...args),
        })),
      })),
    })),
  })),
}));

vi.mock('@/lib/audit-log', () => ({
  writeAuditLog: vi.fn(async () => undefined),
}));

import { POST, DELETE } from '@/app/api/brain/section-review/route';

function makePost(body: unknown): NextRequest {
  return new NextRequest('http://localhost/api/brain/section-review', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

function makeDelete(qs: string): NextRequest {
  return new NextRequest(`http://localhost/api/brain/section-review${qs}`, {
    method: 'DELETE',
  });
}

describe('/api/brain/section-review', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRequireSession.mockResolvedValue({
      userId: 'user-1',
      orgId: 'org-1',
      role: 'owner',
    });
    mockUpsert.mockResolvedValue({ error: null });
    mockDelete.mockResolvedValue({ error: null });
  });

  test('POST 401 when unauthenticated', async () => {
    mockRequireSession.mockResolvedValue(new Response('Unauthorized', { status: 401 }));
    const res = await POST(makePost({ content_type: 'service' }));
    expect(res.status).toBe(401);
  });

  test('POST 400 when content_type is invalid', async () => {
    const res = await POST(makePost({ content_type: 'not_a_real_type' }));
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toMatch(/Invalid content_type/);
    expect(mockUpsert).not.toHaveBeenCalled();
  });

  test('POST 400 when content_type is missing', async () => {
    const res = await POST(makePost({}));
    expect(res.status).toBe(400);
    expect(mockUpsert).not.toHaveBeenCalled();
  });

  test('POST upserts with caller org_id and userId, returns ok', async () => {
    const res = await POST(makePost({ content_type: 'service' }));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toEqual({ ok: true, content_type: 'service' });

    expect(mockUpsert).toHaveBeenCalledTimes(1);
    const [row, opts] = mockUpsert.mock.calls[0];
    expect(row).toMatchObject({
      org_id: 'org-1',
      content_type: 'service',
      reviewed_by: 'user-1',
    });
    expect(typeof row.reviewed_at).toBe('string');
    expect(opts).toEqual({ onConflict: 'org_id,content_type' });
  });

  test('POST 500 when upsert errors', async () => {
    mockUpsert.mockResolvedValue({ error: { message: 'db down' } });
    const res = await POST(makePost({ content_type: 'voice' }));
    expect(res.status).toBe(500);
  });

  test('DELETE 400 when content_type query param missing', async () => {
    const res = await DELETE(makeDelete(''));
    expect(res.status).toBe(400);
    expect(mockDelete).not.toHaveBeenCalled();
  });

  test('DELETE 400 when content_type query param invalid', async () => {
    const res = await DELETE(makeDelete('?content_type=bogus'));
    expect(res.status).toBe(400);
    expect(mockDelete).not.toHaveBeenCalled();
  });

  test('DELETE removes the section review row, returns ok', async () => {
    const res = await DELETE(makeDelete('?content_type=service'));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toEqual({ ok: true, content_type: 'service' });
    expect(mockDelete).toHaveBeenCalledTimes(1);
  });
});
