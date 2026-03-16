/**
 * CRITICAL-2: Draft Documents Not Accessible — Public Report Page
 *
 * Verifies that /r/[slug] queries Supabase with .eq('status', 'published')
 * so that draft reports are never exposed to the public.
 */

import { describe, test, expect, vi, beforeEach } from 'vitest';

// ── Track query chain calls ──────────────────────────────────────────
const eqCalls: Array<[string, unknown]> = [];

const mockSingle = vi.fn();

function resetChainTracking() {
  eqCalls.length = 0;
}

const chainObj = {
  select: vi.fn(() => chainObj),
  eq: vi.fn((col: string, val: unknown) => {
    eqCalls.push([col, val]);
    return chainObj;
  }),
  single: vi.fn(() => mockSingle()),
};

vi.mock('@/lib/supabase', () => ({
  createBrowserClient: vi.fn(() => ({
    from: vi.fn(() => chainObj),
  })),
  supabaseAdmin: vi.fn(() => ({
    from: vi.fn(() => chainObj),
  })),
}));

// Mock Next.js navigation
vi.mock('next/navigation', () => ({
  notFound: vi.fn(() => { throw new Error('NOT_FOUND'); }),
}));

// Mock components used by the page
vi.mock('@/components/ReportRenderer', () => ({
  default: () => null,
}));
vi.mock('@/components/ProposalToolbar', () => ({
  default: () => null,
}));
vi.mock('@/components/ViewTracker', () => ({
  default: () => null,
}));

// Mock types
vi.mock('@/lib/types', () => ({
  recordToReport: vi.fn((r: unknown) => r),
}));

import { generateMetadata } from '@/app/r/[slug]/page';

describe('Public Report Page — status filter', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetChainTracking();
  });

  test('generateMetadata queries with status = published', async () => {
    mockSingle.mockResolvedValue({ data: { title: 'Q1 Report', client_name: 'Acme' }, error: null });

    await generateMetadata({ params: Promise.resolve({ slug: 'report-slug' }) });

    expect(eqCalls).toEqual(
      expect.arrayContaining([
        ['slug', 'report-slug'],
        ['status', 'published'],
      ])
    );
  });

  test('generateMetadata never queries for draft status', async () => {
    mockSingle.mockResolvedValue({ data: { title: 'Test', client_name: 'Client' }, error: null });

    await generateMetadata({ params: Promise.resolve({ slug: 'any-slug' }) });

    const statusCalls = eqCalls.filter(([col]) => col === 'status');
    for (const [, val] of statusCalls) {
      expect(val).not.toBe('draft');
    }
  });

  test('generateMetadata returns "Report Not Found" when no data', async () => {
    mockSingle.mockResolvedValue({ data: null, error: null });

    const metadata = await generateMetadata({ params: Promise.resolve({ slug: 'nonexistent' }) });
    expect(metadata.title).toBe('Report Not Found');
  });
});
