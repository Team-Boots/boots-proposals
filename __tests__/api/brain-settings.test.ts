/**
 * API Route Tests: /api/settings/brain
 *
 * Tests GET (list), POST (create), and DELETE for org_brain entries.
 */

import { describe, test, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

// ── Mock auth ─────────────────────────────────────────────────────────
const mockRequireSession = vi.fn();
vi.mock('@/lib/auth-helpers', () => ({
  requireSession: (...args: unknown[]) => mockRequireSession(...args),
}));

// ── Mock Supabase ─────────────────────────────────────────────────────
const mockSelect = vi.fn();
const mockInsertSingle = vi.fn();
const mockDelete = vi.fn();

vi.mock('@/lib/supabase', () => ({
  createSupabaseServer: vi.fn(async () => ({
    from: vi.fn(() => ({
      select: vi.fn(() => ({
        eq: vi.fn(() => ({
          order: vi.fn(() => ({
            order: vi.fn(() => mockSelect()),
          })),
        })),
      })),
      insert: vi.fn(() => ({
        select: vi.fn(() => ({
          single: mockInsertSingle,
        })),
      })),
      delete: vi.fn(() => ({
        eq: vi.fn(() => ({
          eq: mockDelete,
        })),
      })),
    })),
  })),
}));

import { GET, POST } from '@/app/api/settings/brain/route';
import { DELETE } from '@/app/api/settings/brain/[id]/route';

describe('/api/settings/brain', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRequireSession.mockResolvedValue({
      userId: 'user-1',
      orgId: 'org-1',
      role: 'owner',
    });
  });

  // ── GET ──────────────────────────────────────────────────────────────

  test('GET returns org-scoped entries', async () => {
    const entries = [
      { id: '1', org_id: 'org-1', content_type: 'service', content_text: 'We do AI things', created_at: '2026-01-01' },
      { id: '2', org_id: 'org-1', content_type: 'pricing', content_text: '$5000 per project', created_at: '2026-01-02' },
    ];
    mockSelect.mockReturnValue({ data: entries, error: null });

    const res = await GET();
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.entries).toHaveLength(2);
    expect(body.entries[0].content_type).toBe('service');
  });

  test('GET returns empty array when no entries', async () => {
    mockSelect.mockReturnValue({ data: [], error: null });

    const res = await GET();
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.entries).toEqual([]);
  });

  // ── POST ─────────────────────────────────────────────────────────────

  test('POST creates a valid entry', async () => {
    const entry = { id: '3', org_id: 'org-1', content_type: 'voice', content_text: 'Be professional and direct', created_at: '2026-01-03' };
    mockInsertSingle.mockResolvedValue({ data: entry, error: null });

    const req = new NextRequest('http://localhost/api/settings/brain', {
      method: 'POST',
      body: JSON.stringify({ content_type: 'voice', content_text: 'Be professional and direct' }),
    });

    const res = await POST(req);
    const body = await res.json();

    expect(res.status).toBe(201);
    expect(body.entry.content_type).toBe('voice');
  });

  test('POST rejects unknown content_type with 400', async () => {
    const req = new NextRequest('http://localhost/api/settings/brain', {
      method: 'POST',
      body: JSON.stringify({ content_type: 'unknown_type', content_text: 'Some long enough text here' }),
    });

    const res = await POST(req);
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toMatch(/content_type/i);
  });

  test('POST rejects short content_text with 400', async () => {
    const req = new NextRequest('http://localhost/api/settings/brain', {
      method: 'POST',
      body: JSON.stringify({ content_type: 'service', content_text: 'short' }),
    });

    const res = await POST(req);
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toMatch(/10 characters/i);
  });

  // ── DELETE ───────────────────────────────────────────────────────────

  test('DELETE removes own entry', async () => {
    mockDelete.mockResolvedValue({ error: null });

    const req = new NextRequest('http://localhost/api/settings/brain/entry-1', {
      method: 'DELETE',
    });

    const res = await DELETE(req, { params: Promise.resolve({ id: 'entry-1' }) });
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.success).toBe(true);
  });

  test('DELETE returns 401 when not authenticated', async () => {
    mockRequireSession.mockResolvedValue(new Response(null, { status: 401 }));

    const req = new NextRequest('http://localhost/api/settings/brain/entry-1', {
      method: 'DELETE',
    });

    const res = await DELETE(req, { params: Promise.resolve({ id: 'entry-1' }) });
    expect(res.status).toBe(401);
  });
});
