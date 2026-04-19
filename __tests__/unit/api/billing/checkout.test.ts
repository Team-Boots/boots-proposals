/**
 * Stripe Checkout API Tests
 *
 * Tests POST /api/billing/checkout with mocked Stripe SDK and Supabase.
 */

import { describe, test, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

// Hoist mocks
const {
  mockRequireSession,
  mockGetStripePriceId,
  mockCreateOrGetStripeCustomer,
  mockCheckoutSessionsCreate,
  mockOrgData,
} = vi.hoisted(() => ({
  mockRequireSession: vi.fn(),
  mockGetStripePriceId: vi.fn(),
  mockCreateOrGetStripeCustomer: vi.fn(),
  mockCheckoutSessionsCreate: vi.fn(),
  mockOrgData: vi.fn(),
}));

// Mock auth
vi.mock('@/lib/auth-helpers', () => ({
  requireSession: (...args: unknown[]) => mockRequireSession(...args),
}));

// Mock Stripe helpers
vi.mock('@/lib/stripe', () => ({
  getStripePriceId: (...args: unknown[]) => mockGetStripePriceId(...args),
  createOrGetStripeCustomer: (...args: unknown[]) => mockCreateOrGetStripeCustomer(...args),
  stripe: () => ({
    checkout: { sessions: { create: mockCheckoutSessionsCreate } },
  }),
}));

// Mock Supabase
vi.mock('@/lib/supabase', () => ({
  createSupabaseServer: vi.fn(async () => ({
    from: vi.fn(() => ({
      select: vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({
          single: vi.fn().mockResolvedValue(mockOrgData()),
        }),
      }),
    })),
  })),
}));

process.env.NEXT_PUBLIC_APP_URL = 'https://portal.bootsagentai.com';

import { POST } from '@/app/api/billing/checkout/route';

function makeRequest(body: Record<string, unknown>) {
  return new NextRequest('http://localhost/api/billing/checkout', {
    method: 'POST',
    body: JSON.stringify(body),
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('POST /api/billing/checkout', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRequireSession.mockResolvedValue({ userId: 'user-1', orgId: 'org-1', role: 'owner' });
    mockOrgData.mockReturnValue({
      data: { id: 'org-1', name: 'Test Org', plan: 'free', stripe_customer_id: null, stripe_subscription_id: null },
      error: null,
    });
    mockGetStripePriceId.mockReturnValue('price_starter_123');
    mockCreateOrGetStripeCustomer.mockResolvedValue('cus_test_123');
    mockCheckoutSessionsCreate.mockResolvedValue({ url: 'https://checkout.stripe.com/session_abc' });
  });

  test('valid plan creates checkout session and returns redirect URL', async () => {
    const res = await POST(makeRequest({ plan: 'starter' }));
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.url).toBe('https://checkout.stripe.com/session_abc');
    expect(mockCheckoutSessionsCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        customer: 'cus_test_123',
        mode: 'subscription',
        metadata: { org_id: 'org-1', plan: 'starter' },
        subscription_data: {
          description: 'Boots Proposals — Starter Plan',
          metadata: { org_id: 'org-1', plan: 'starter' },
        },
      }),
    );
  });

  test('invalid plan name returns 400', async () => {
    mockGetStripePriceId.mockImplementation(() => {
      throw new Error('No Stripe price for plan: garbage');
    });

    const res = await POST(makeRequest({ plan: 'garbage' }));
    const json = await res.json();

    expect(res.status).toBe(400);
    expect(json.error).toContain('Invalid plan');
  });

  test('unauthenticated request returns 401', async () => {
    mockRequireSession.mockResolvedValue(Response.json({ error: 'Unauthorized' }, { status: 401 }));

    const res = await POST(makeRequest({ plan: 'starter' }));

    expect(res.status).toBe(401);
  });

  test('already-subscribed org returns 409', async () => {
    mockOrgData.mockReturnValue({
      data: {
        id: 'org-1', name: 'Test Org', plan: 'starter',
        stripe_customer_id: 'cus_existing', stripe_subscription_id: 'sub_existing',
      },
      error: null,
    });

    const res = await POST(makeRequest({ plan: 'professional' }));
    const json = await res.json();

    expect(res.status).toBe(409);
    expect(json.error).toContain('already has an active subscription');
  });
});
