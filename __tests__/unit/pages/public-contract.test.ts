/**
 * CRITICAL-2: Draft Documents Not Accessible — Public Contract Page
 *
 * Verifies that /c/[slug] queries Supabase with .eq('status', 'sent')
 * so that draft contracts are never exposed to the public.
 */

import { describe, test, expect, vi, beforeEach } from 'vitest';

// ── Track query chain calls ──────────────────────────────────────────
const eqCalls: Array<[string, unknown]> = [];
const selectCalls: string[] = [];

const mockSingle = vi.fn();

function resetChainTracking() {
  eqCalls.length = 0;
  selectCalls.length = 0;
}

const chainObj = {
  select: vi.fn((cols: string) => {
    selectCalls.push(cols);
    return chainObj;
  }),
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

// Mock config
vi.mock('@/config/brand', () => ({
  BRAND: { meta: { contractSuffix: 'Boots' } },
}));

// Mock components used by the page
vi.mock('@/components/ContractRenderer', () => ({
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
  recordToContract: vi.fn((r: unknown) => r),
}));

import { generateMetadata } from '@/app/c/[slug]/page';

describe('Public Contract Page — status filter', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetChainTracking();
  });

  test('generateMetadata queries with status = sent', async () => {
    mockSingle.mockResolvedValue({ data: { title: 'Test', client_name: 'Client' }, error: null });

    await generateMetadata({ params: Promise.resolve({ slug: 'test-slug' }) });

    // Verify .eq('status', 'sent') was called
    expect(eqCalls).toEqual(
      expect.arrayContaining([
        ['slug', 'test-slug'],
        ['status', 'sent'],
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

  test('generateMetadata returns "Contract Not Found" when no data', async () => {
    mockSingle.mockResolvedValue({ data: null, error: null });

    const metadata = await generateMetadata({ params: Promise.resolve({ slug: 'nonexistent' }) });
    expect(metadata.title).toBe('Contract Not Found');
  });
});
