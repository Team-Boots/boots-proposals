import { PUT } from '@/app/api/proposals/[id]/route';
import { NextRequest } from 'next/server';
import { vi, describe, it, expect, beforeEach } from 'vitest';

// Mock auth
vi.mock('@/lib/auth-helpers', () => ({
  requireSession: vi.fn().mockResolvedValue({
    userId: 'user-1',
    orgId: 'org-1',
    role: 'owner',
  }),
}));

// Capture update calls
const updateMock = vi.fn();
const mockChain = {
  update: (...args: unknown[]) => {
    updateMock(...args);
    return mockChain;
  },
  eq: () => mockChain,
  select: () => mockChain,
  single: () => Promise.resolve({ data: { id: 'p1' }, error: null }),
};

vi.mock('@/lib/supabase', () => ({
  createSupabaseServer: vi.fn().mockResolvedValue({
    from: () => mockChain,
  }),
}));

function mockRequest(body: Record<string, unknown>) {
  return new NextRequest('http://localhost/api/proposals/p1', {
    method: 'PUT',
    body: JSON.stringify(body),
  });
}

describe('Proposals PUT — field allowlist', () => {
  beforeEach(() => {
    updateMock.mockClear();
  });

  it('passes through allowed fields', async () => {
    await PUT(mockRequest({ project_name: 'Test', client_name: 'Client' }), {
      params: Promise.resolve({ id: 'p1' }),
    });
    expect(updateMock).toHaveBeenCalledWith(
      expect.objectContaining({ project_name: 'Test', client_name: 'Client' }),
    );
  });

  it('rejects attempts to set brain_status via PUT', async () => {
    await PUT(
      mockRequest({ brain_status: 'completed', project_name: 'Test' }),
      { params: Promise.resolve({ id: 'p1' }) },
    );
    expect(updateMock).toHaveBeenCalledWith(
      expect.not.objectContaining({ brain_status: expect.anything() }),
    );
  });

  it('rejects attempts to set org_id via PUT', async () => {
    await PUT(
      mockRequest({ org_id: 'evil-org', project_name: 'Test' }),
      { params: Promise.resolve({ id: 'p1' }) },
    );
    expect(updateMock).toHaveBeenCalledWith(
      expect.not.objectContaining({ org_id: expect.anything() }),
    );
  });

  it('rejects attempts to set generated_by_brain via PUT', async () => {
    await PUT(
      mockRequest({ generated_by_brain: true, project_name: 'Test' }),
      { params: Promise.resolve({ id: 'p1' }) },
    );
    expect(updateMock).toHaveBeenCalledWith(
      expect.not.objectContaining({ generated_by_brain: expect.anything() }),
    );
  });
});
