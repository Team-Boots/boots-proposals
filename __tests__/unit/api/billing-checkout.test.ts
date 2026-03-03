/**
 * API Tests: /api/billing/checkout
 *
 * Tests checkout session URL configuration.
 * Mocks requireSession, createSupabaseServer, and stripe.
 */

import { describe, test, expect, vi, beforeEach } from 'vitest';

// ── Mocks ──────────────────────────────────────────────────────────────
const mockRequireSession = vi.fn();
vi.mock('@/lib/auth-helpers', () => ({
  requireSession: () => mockRequireSession(),
}));

function createChain(finalValue: unknown) {
  const chain: Record<string, ReturnType<typeof vi.fn>> = {};
  chain.select = vi.fn().mockReturnValue(chain);
  chain.eq = vi.fn().mockReturnValue(chain);
  chain.single = vi.fn().mockResolvedValue(finalValue);
  return chain;
}

vi.mock('@/lib/supabase', () => ({
  createSupabaseServer: vi.fn(async () => ({
    from: vi.fn(() => createChain({
      data: { id: 'org-1', name: 'Test Org', plan: 'free', stripe_customer_id: null, stripe_subscription_id: null },
    })),
  })),
}));

const mockCheckoutCreate = vi.fn();
vi.mock('@/lib/stripe', () => ({
  stripe: () => ({
    checkout: {
      sessions: {
        create: mockCheckoutCreate,
      },
    },
  }),
  getStripePriceId: vi.fn(() => 'price_starter'),
  createOrGetStripeCustomer: vi.fn(async () => 'cus_test123'),
}));

import type { NextRequest } from 'next/server';
import { POST } from '@/app/api/billing/checkout/route';

describe('POST /api/billing/checkout', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.NEXT_PUBLIC_APP_URL = 'https://portal.bootsagentai.com';
    mockRequireSession.mockResolvedValue({ userId: 'u-1', orgId: 'org-1' });
    mockCheckoutCreate.mockResolvedValue({ url: 'https://checkout.stripe.com/session_123' });
  });

  test('success_url points to /settings/billing', async () => {
    const request = new Request('http://localhost:3000/api/billing/checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ plan: 'starter' }),
    });

    await POST(request as unknown as NextRequest);

    const createCall = mockCheckoutCreate.mock.calls[0][0];
    expect(createCall.success_url).toContain('/settings/billing');
  });

  test('cancel_url points to /settings/billing', async () => {
    const request = new Request('http://localhost:3000/api/billing/checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ plan: 'starter' }),
    });

    await POST(request as unknown as NextRequest);

    const createCall = mockCheckoutCreate.mock.calls[0][0];
    expect(createCall.cancel_url).toContain('/settings/billing');
  });

  test('free plan user can initiate checkout and gets URL back', async () => {
    const request = new Request('http://localhost:3000/api/billing/checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ plan: 'starter' }),
    });

    const res = await POST(request as unknown as NextRequest);
    expect(res.status).toBe(200);

    const json = await res.json();
    expect(json.url).toBe('https://checkout.stripe.com/session_123');
  });
});
